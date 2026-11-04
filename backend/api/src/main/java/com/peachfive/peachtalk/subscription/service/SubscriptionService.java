package com.peachfive.peachtalk.subscription.service;

import com.peachfive.peachtalk.common.config.ClockConfig;
import com.peachfive.peachtalk.subscription.dto.MySubscriptionResponse;
import com.peachfive.peachtalk.subscription.entity.AutoRenewal;
import com.peachfive.peachtalk.subscription.entity.AutoRenewalStatus;
import com.peachfive.peachtalk.subscription.entity.Subscription;
import com.peachfive.peachtalk.subscription.repository.AutoRenewalRepository;
import com.peachfive.peachtalk.subscription.repository.BillingKeyRepository;
import com.peachfive.peachtalk.subscription.repository.SubscriptionRepository;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

// 구독 조회의 입구. 회원 쪽(user)도 여기로 구독 정보를 얻는다 (user → subscription 한 방향)
@Service
@Transactional(readOnly = true)
public class SubscriptionService {

    private final SubscriptionRepository subscriptionRepository;
    private final AutoRenewalRepository autoRenewalRepository;
    private final BillingKeyRepository billingKeyRepository;
    private final Clock clock;

    public SubscriptionService(SubscriptionRepository subscriptionRepository,
                               AutoRenewalRepository autoRenewalRepository,
                               BillingKeyRepository billingKeyRepository,
                               Clock clock) {
        this.subscriptionRepository = subscriptionRepository;
        this.autoRenewalRepository = autoRenewalRepository;
        this.billingKeyRepository = billingKeyRepository;
        this.clock = clock;
    }

    // 만료 전 유료 구독이 있으면 그 플랜, 없으면 FREE
    // 조회할 때 판단하므로 만료일이 지나면 배치 없이 바로 FREE가 된다
    public String getCurrentPlanCode(Long memberId) {
        return findCurrentPaidPeriod(memberId)
                .map(Subscription::getPlanCode)
                .orElse(Subscription.FREE_PLAN_CODE);
    }

    // 만료 전 유료 구독이 있는지 (회원 탈퇴 전 구독 확인용)
    public boolean hasActivePaidSubscription(Long memberId) {
        return findCurrentPaidPeriod(memberId).isPresent();
    }

    // SUB-2 내 구독 조회
    // 이용 기간(planCode·startedAt·expiresAt)과 자동 갱신 계약(status·autoRenew·nextBillingAt·card)을 따로 읽어 합친다
    public MySubscriptionResponse getMySubscription(Long memberId) {
        Optional<Subscription> period = findCurrentPaidPeriod(memberId);
        Optional<AutoRenewal> contract = autoRenewalRepository.findLiveByMemberId(memberId);

        String planCode = period.map(Subscription::getPlanCode).orElse(Subscription.FREE_PLAN_CODE);
        OffsetDateTime startedAt = period.map(Subscription::getStartedAt).orElse(null);
        OffsetDateTime expiresAt = period.map(Subscription::getExpiresAt).orElse(null);

        boolean autoRenew = contract.map(c -> c.getStatus() == AutoRenewalStatus.ACTIVE).orElse(false);
        String status = contract.map(c -> c.getStatus().name()).orElse(null);
        // 해지 예약이면 다음 결제가 없다
        OffsetDateTime nextBillingAt = autoRenew ? contract.get().getCurrentPeriodEnd() : null;
        MySubscriptionResponse.Card card = contract
                .map(AutoRenewal::getBillingKeyId)
                .flatMap(billingKeyRepository::findById)
                .map(key -> new MySubscriptionResponse.Card(key.getId(), key.getCardCompany(), key.getCardMaskedNumber()))
                .orElse(null);

        return new MySubscriptionResponse(planCode, status, kst(startedAt), kst(expiresAt), autoRenew,
                kst(nextBillingAt), card);
    }

    // 앱에 내보내는 시각은 한국 시간(+09:00)으로 맞춘다 (회원 API와 같음). DB에서 읽은 값은 UTC로 올 수 있다
    private static OffsetDateTime kst(OffsetDateTime time) {
        return time == null ? null : time.atZoneSameInstant(ClockConfig.KST).toOffsetDateTime();
    }

    // 회원가입 시 Free 구독 부여. 가입 트랜잭션 안에서 호출되므로 실패하면 가입 전체가 롤백된다
    // 회원당 Free는 하나 (DB 제약 ux_subscriptions_free_per_member)
    @Transactional
    public void grantFreePlan(Long memberId) {
        subscriptionRepository.save(Subscription.free(memberId));
    }

    // 지금 쓰고 있는 유료 이용 기간 (만료 전, 가장 늦게 끝나는 것)
    private Optional<Subscription> findCurrentPaidPeriod(Long memberId) {
        return subscriptionRepository.findFirstByMemberIdAndPlanCodeNotAndExpiresAtAfterOrderByExpiresAtDesc(
                memberId, Subscription.FREE_PLAN_CODE, OffsetDateTime.now(clock));
    }
}
