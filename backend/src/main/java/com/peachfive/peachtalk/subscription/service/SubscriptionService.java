package com.peachfive.peachtalk.subscription.service;

import com.peachfive.peachtalk.subscription.entity.Subscription;
import com.peachfive.peachtalk.subscription.repository.SubscriptionRepository;
import java.time.OffsetDateTime;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

// 회원 쪽(user)이 구독 정보를 얻는 입구. user → subscription 한 방향으로만 부른다
@Service
@Transactional(readOnly = true)
public class SubscriptionService {

    private final SubscriptionRepository subscriptionRepository;

    public SubscriptionService(SubscriptionRepository subscriptionRepository) {
        this.subscriptionRepository = subscriptionRepository;
    }

    // 만료 전 유료 구독이 있으면 그 플랜, 없으면 FREE
    public String getCurrentPlanCode(Long memberId) {
        return subscriptionRepository
                .findFirstByMemberIdAndPlanCodeNotAndExpiresAtAfterOrderByExpiresAtDesc(
                        memberId, Subscription.FREE_PLAN_CODE, OffsetDateTime.now())
                .map(Subscription::getPlanCode)
                .orElse(Subscription.FREE_PLAN_CODE);
    }

    // 만료 전 유료 구독이 있는지 (회원 탈퇴 전 구독 확인용)
    public boolean hasActivePaidSubscription(Long memberId) {
        return !Subscription.FREE_PLAN_CODE.equals(getCurrentPlanCode(memberId));
    }

    // 회원가입 시 Free 구독 부여. 가입 트랜잭션 안에서 호출되므로 실패하면 가입 전체가 롤백된다
    // 회원당 Free는 하나 (DB 제약 ux_subscriptions_free_per_member)
    @Transactional
    public void grantFreePlan(Long memberId) {
        subscriptionRepository.save(Subscription.free(memberId));
    }
}
