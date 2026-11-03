package com.peachfive.peachtalk.subscription.service;

import com.peachfive.peachtalk.subscription.entity.AutoRenewalEndType;
import com.peachfive.peachtalk.subscription.entity.AutoRenewalStatus;
import com.peachfive.peachtalk.subscription.repository.AutoRenewalRepository;
import com.peachfive.peachtalk.subscription.repository.PaymentCustomerRepository;
import java.time.Clock;
import java.time.OffsetDateTime;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

// 회원 탈퇴 때 구독·결제 정리 (S15P31C109-231)
// 회원 탈퇴(MemberService.withdraw)가 호출한다. user 패키지가 subscription 저장소를 직접 만지지 않도록 여기에 모은다
// - 탈퇴 트랜잭션 안: 살아 있는 자동 갱신 계약을 끝낸다 (endContractOnWithdrawal)
// - 탈퇴 커밋 후: 저장 카드(빌링키)를 지운다 (다음 단계에서 추가)
// 이미 결제한 이용 기간(subscriptions)은 손대지 않는다. 탈퇴 회원은 로그인할 수 없어 쓸 일이 없다
@Service
public class SubscriptionWithdrawalService {

    private static final Logger log = LoggerFactory.getLogger(SubscriptionWithdrawalService.class);

    private final PaymentCustomerRepository paymentCustomerRepository;
    private final AutoRenewalRepository autoRenewalRepository;
    private final Clock clock;

    public SubscriptionWithdrawalService(PaymentCustomerRepository paymentCustomerRepository,
                                         AutoRenewalRepository autoRenewalRepository,
                                         Clock clock) {
        this.paymentCustomerRepository = paymentCustomerRepository;
        this.autoRenewalRepository = autoRenewalRepository;
        this.clock = clock;
    }

    // 살아 있는 계약(ACTIVE·CANCEL_SCHEDULED)을 ENDED(WITHDRAWN)로 끝낸다 → 자동 갱신 대상에서 빠진다
    // 탈퇴 트랜잭션에 함께 묶여야 하므로 MANDATORY: 트랜잭션 없이 부르면 바로 오류가 난다
    // 회원 행(payment_customers)을 잠그고 처리한다 (구독 시작·해지·카드 삭제와 같은 잠금)
    // → 탈퇴와 구독 시작·해지가 동시에 와도 하나씩 처리된다
    // 결제한 적 없는 회원(구매자 키 없음)이나 계약이 없는 회원은 아무것도 하지 않는다
    @Transactional(propagation = Propagation.MANDATORY)
    public void endContractOnWithdrawal(Long memberId) {
        if (paymentCustomerRepository.findByIdForUpdate(memberId).isEmpty()) {
            return;
        }

        autoRenewalRepository.findLiveByMemberId(memberId).ifPresent(contract -> {
            AutoRenewalStatus before = contract.getStatus();
            contract.end(AutoRenewalEndType.WITHDRAWN, OffsetDateTime.now(clock));
            log.info("탈퇴로 자동 갱신 계약 종료 memberId={} contractId={} 이전상태={} 기간끝={}",
                    memberId, contract.getId(), before, contract.getCurrentPeriodEnd());
        });
    }
}
