package com.peachfive.peachtalk.subscription.service;

import com.peachfive.peachtalk.common.security.MemberAccessChecker;
import com.peachfive.peachtalk.subscription.entity.AutoRenewal;
import com.peachfive.peachtalk.subscription.entity.AutoRenewalEndType;
import com.peachfive.peachtalk.subscription.entity.AutoRenewalStatus;
import com.peachfive.peachtalk.subscription.entity.Payment;
import com.peachfive.peachtalk.subscription.entity.PaymentStatus;
import com.peachfive.peachtalk.subscription.entity.Plan;
import com.peachfive.peachtalk.subscription.repository.AutoRenewalRepository;
import com.peachfive.peachtalk.subscription.repository.PaymentCustomerRepository;
import com.peachfive.peachtalk.subscription.repository.PaymentRepository;
import com.peachfive.peachtalk.subscription.repository.PlanRepository;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

// 정기결제 자동 갱신 (S15P31C109-226). SubscriptionRenewalScheduler가 주기마다 부르고, 테스트는 직접 부른다
// 기간이 끝난 살아 있는 계약을 찾아 한 건씩 처리한다
// - 해지 예약·이용 제한 회원·판매 중지 플랜: 결제 없이 종료(EXPIRED)
// - 그 밖의 ACTIVE: 갱신 결제 후 기간 연장, 거절이면 종료(PAYMENT_FAILED)
//
// 같은 회원의 구독 시작·해지·카드 삭제·탈퇴와 같은 잠금(payment_customers 행)을 잡고 처리한다
// → 해지·탈퇴와 동시에 와도 하나씩 처리되고, 잠근 뒤 계약을 다시 읽으므로 앞선 처리 결과를 보고 판단한다
@Service
public class SubscriptionRenewalService {

    private static final Logger log = LoggerFactory.getLogger(SubscriptionRenewalService.class);

    // 계약 한 건을 처리한 결과 (실행 로그의 건수 집계용)
    public enum Outcome {
        RENEWED,          // 갱신 결제 승인 → 기간 연장
        EXPIRED,          // 결제 없이 종료 (해지 예약 만료·이용 제한 회원·판매 중지 플랜)
        PAYMENT_FAILED,   // 갱신 결제 거절 → 종료
        PENDING,          // 결제 결과를 아직 모름 (통신 실패·처리 중). 다음 실행 때 다시 확인
        SKIPPED           // 처리할 것 없음 (그 사이 다른 처리가 끝냈거나 기간이 아직 남음)
    }

    private final AutoRenewalRepository autoRenewalRepository;
    private final PaymentCustomerRepository paymentCustomerRepository;
    private final PaymentRepository paymentRepository;
    private final PlanRepository planRepository;
    private final MemberAccessChecker memberAccessChecker;
    private final Clock clock;
    // 계약마다 각자의 트랜잭션. 스케줄러 스레드에는 트랜잭션이 없지만, 누가 불러도 따로 커밋되도록 항상 새로 연다
    private final TransactionTemplate newTransaction;

    public SubscriptionRenewalService(AutoRenewalRepository autoRenewalRepository,
                                      PaymentCustomerRepository paymentCustomerRepository,
                                      PaymentRepository paymentRepository,
                                      PlanRepository planRepository,
                                      MemberAccessChecker memberAccessChecker,
                                      Clock clock,
                                      PlatformTransactionManager transactionManager) {
        this.autoRenewalRepository = autoRenewalRepository;
        this.paymentCustomerRepository = paymentCustomerRepository;
        this.paymentRepository = paymentRepository;
        this.planRepository = planRepository;
        this.memberAccessChecker = memberAccessChecker;
        this.clock = clock;
        this.newTransaction = new TransactionTemplate(transactionManager);
        this.newTransaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    // 기간이 끝난 계약을 모두 처리하고 결과별 건수를 돌려준다
    // 계약마다 각자의 트랜잭션으로 처리하므로 여기에는 트랜잭션을 걸지 않는다
    // 한 건이 예상 못 한 오류로 실패해도 로그만 남기고 다음 건을 처리한다 (실패한 건은 다음 실행 때 다시 대상이 된다)
    public Map<Outcome, Integer> renewDueContracts() {
        List<Long> dueIds = autoRenewalRepository.findDueIds(OffsetDateTime.now(clock));
        Map<Outcome, Integer> counts = new EnumMap<>(Outcome.class);
        if (dueIds.isEmpty()) {
            return counts;
        }

        int errors = 0;
        for (Long contractId : dueIds) {
            try {
                counts.merge(process(contractId), 1, Integer::sum);
            } catch (RuntimeException e) {
                errors++;
                log.warn("자동 갱신 처리 실패 contractId={}", contractId, e);
            }
        }
        log.info("자동 갱신 실행 대상={} 결과={} 오류={}", dueIds.size(), counts, errors);
        return counts;
    }

    // 계약 한 건 처리
    // 잠글 회원 ID를 먼저 알아야 하므로 계약을 한 번 읽고, 잠근 뒤 새 트랜잭션에서 다시 읽어 판단한다
    Outcome process(Long contractId) {
        Optional<Long> memberId = autoRenewalRepository.findById(contractId).map(AutoRenewal::getMemberId);
        if (memberId.isEmpty()) {
            return Outcome.SKIPPED;
        }
        return newTransaction.execute(status -> prepare(contractId, memberId.get()));
    }

    // 준비 단계 (트랜잭션 안, 회원 잠금). 결제 없이 끝낼 계약은 여기서 끝낸다
    // 판단 순서:
    //  1. 다음 회차 결제가 READY로 남아 있음 → 결과 확인 (돈이 나갔을 수 있으므로 종료 판단보다 먼저)
    //  2. 해지 예약 → EXPIRED
    //  3. 이용 제한·탈퇴 회원 → EXPIRED (탈퇴 회원 계약은 탈퇴 때 이미 끝나므로 여기 오지 않는 게 정상)
    //  4. 판매 중지 플랜 → EXPIRED
    //  5. ACTIVE → 갱신 결제
    private Outcome prepare(Long contractId, Long memberId) {
        // 계약이 있으면 구매자 키도 있다 (구독 시작 때 만든다). 없으면 데이터가 잘못된 것
        paymentCustomerRepository.findByIdForUpdate(memberId)
                .orElseThrow(() -> new IllegalStateException("계약은 있는데 구매자 키가 없습니다. memberId=" + memberId));

        OffsetDateTime now = OffsetDateTime.now(clock);
        AutoRenewal contract = autoRenewalRepository.findById(contractId).orElse(null);
        // 잠금을 기다리는 사이 탈퇴·다른 실행이 끝냈거나, 이미 연장됨
        if (contract == null || !contract.isLive() || contract.getCurrentPeriodEnd().isAfter(now)) {
            return Outcome.SKIPPED;
        }

        int nextPeriodNo = contract.getCurrentPeriodNo() + 1;
        Optional<Payment> nextPayment = paymentRepository.findActiveForPeriod(contract.getId(), nextPeriodNo);
        if (nextPayment.isPresent()) {
            if (nextPayment.get().getStatus() == PaymentStatus.APPROVED) {
                // 승인 반영과 기간 연장은 한 트랜잭션이라, 승인됐는데 연장 안 된 계약은 생기지 않아야 한다
                log.error("갱신 결제는 승인됐는데 기간이 연장되지 않음 contractId={} periodNo={}",
                        contract.getId(), nextPeriodNo);
                return Outcome.SKIPPED;
            }
            // READY: 결과 확인 (7단계에서 채운다)
            return Outcome.PENDING;
        }

        if (contract.getStatus() == AutoRenewalStatus.CANCEL_SCHEDULED) {
            return endWithoutPayment(contract, now, "해지 예약 만료");
        }
        if (!memberAccessChecker.isUsable(memberId)) {
            return endWithoutPayment(contract, now, "이용 제한 회원");
        }
        if (!isPlanOnSale(contract.getPlanCode())) {
            return endWithoutPayment(contract, now, "판매 중지 플랜");
        }

        // ACTIVE → 갱신 결제 (6단계에서 채운다)
        return Outcome.SKIPPED;
    }

    // 결제 없이 계약을 끝낸다. 이미 결제한 이용 기간은 그대로라, 기간이 끝났으니 바로 FREE로 보인다
    private Outcome endWithoutPayment(AutoRenewal contract, OffsetDateTime now, String reason) {
        contract.end(AutoRenewalEndType.EXPIRED, now);
        log.info("자동 갱신 없이 계약 종료 memberId={} contractId={} 사유={} 기간끝={}",
                contract.getMemberId(), contract.getId(), reason, contract.getCurrentPeriodEnd());
        return Outcome.EXPIRED;
    }

    // 판매 중인 플랜인지. 플랜 행이 없으면(데이터 오류) 판매 중지로 보고 결제하지 않는다
    private boolean isPlanOnSale(String planCode) {
        return planRepository.findById(planCode).map(Plan::isActive).orElse(false);
    }
}
