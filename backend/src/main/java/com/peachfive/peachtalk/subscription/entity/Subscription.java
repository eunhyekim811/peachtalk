package com.peachfive.peachtalk.subscription.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;

/**
 * subscriptions 테이블 (V2__create_subscription_tables.sql).
 * 한 행 = 한 이용 기간. Free는 결제·만료일이 없고 회원당 하나만 있다.
 * 현재 플랜은 조회 시 판단: 만료 전 유료 구독이 있으면 그 플랜, 없으면 FREE.
 */
@Entity
@Table(name = "subscriptions")
public class Subscription {

    // DB 제약 ck_subscriptions_kind가 이 값을 기준으로 Free를 구분한다
    public static final String FREE_PLAN_CODE = "FREE";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "member_id", nullable = false)
    private Long memberId;

    @Column(name = "plan_code", nullable = false, length = 20)
    private String planCode;

    @Column(name = "payment_id")
    private Long paymentId;

    @Column(name = "started_at", nullable = false)
    private OffsetDateTime startedAt;

    @Column(name = "expires_at")
    private OffsetDateTime expiresAt;

    protected Subscription() {
        // JPA가 사용하는 기본 생성자
    }

    private Subscription(Long memberId, String planCode, Long paymentId,
                         OffsetDateTime startedAt, OffsetDateTime expiresAt) {
        this.memberId = memberId;
        this.planCode = planCode;
        this.paymentId = paymentId;
        this.startedAt = startedAt;
        this.expiresAt = expiresAt;
    }

    // 회원가입 시 부여하는 Free 구독 (만료 없음)
    public static Subscription free(Long memberId) {
        return new Subscription(memberId, FREE_PLAN_CODE, null, OffsetDateTime.now(), null);
    }

    // 결제 승인 후 만드는 유료 구독 (결제 1건 = 이용 기간 1개)
    public static Subscription paid(Long memberId, String planCode, Long paymentId,
                                    OffsetDateTime startedAt, OffsetDateTime expiresAt) {
        return new Subscription(memberId, planCode, paymentId, startedAt, expiresAt);
    }

    public boolean isFree() {
        return FREE_PLAN_CODE.equals(planCode);
    }

    public Long getId() { return id; }
    public Long getMemberId() { return memberId; }
    public String getPlanCode() { return planCode; }
    public Long getPaymentId() { return paymentId; }
    public OffsetDateTime getStartedAt() { return startedAt; }
    public OffsetDateTime getExpiresAt() { return expiresAt; }
}
