package com.peachfive.peachtalk.subscription.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;

/**
 * payments 테이블 (V2__create_subscription_tables.sql).
 * 주문 생성(READY) → PG 승인 확인(APPROVED/FAILED) 순서로 진행한다.
 * 주문번호(order_id)와 PG 거래 키는 UNIQUE라 같은 결제가 두 번 반영되지 않는다.
 */
@Entity
@Table(name = "payments")
public class Payment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "member_id", nullable = false)
    private Long memberId;

    @Column(name = "order_id", nullable = false, length = 64)
    private String orderId;

    @Column(name = "provider", nullable = false, length = 20)
    private String provider;   // TOSS 등 결제 채널. 채널이 늘어날 수 있어 문자열로 둔다

    @Column(name = "provider_payment_key", length = 200)
    private String providerPaymentKey;

    @Column(name = "plan_code", nullable = false, length = 20)
    private String planCode;

    @Column(name = "amount", nullable = false)
    private int amount;   // 주문 시점 가격 (승인 시 금액 검증 기준)

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private PaymentStatus status;

    @Column(name = "failure_code", length = 100)
    private String failureCode;

    @Column(name = "failure_message", length = 500)
    private String failureMessage;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    @Column(name = "approved_at")
    private OffsetDateTime approvedAt;

    protected Payment() {
        // JPA가 사용하는 기본 생성자
    }

    // 주문 생성. 승인·실패 처리 메서드는 결제 기능에서 추가한다
    public Payment(Long memberId, String orderId, String provider, String planCode, int amount) {
        this.memberId = memberId;
        this.orderId = orderId;
        this.provider = provider;
        this.planCode = planCode;
        this.amount = amount;
        this.status = PaymentStatus.READY;
        this.createdAt = OffsetDateTime.now();
    }

    public Long getId() { return id; }
    public Long getMemberId() { return memberId; }
    public String getOrderId() { return orderId; }
    public String getProvider() { return provider; }
    public String getProviderPaymentKey() { return providerPaymentKey; }
    public String getPlanCode() { return planCode; }
    public int getAmount() { return amount; }
    public PaymentStatus getStatus() { return status; }
    public String getFailureCode() { return failureCode; }
    public String getFailureMessage() { return failureMessage; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getApprovedAt() { return approvedAt; }
}
