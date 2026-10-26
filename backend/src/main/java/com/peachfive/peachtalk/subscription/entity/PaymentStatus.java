package com.peachfive.peachtalk.subscription.entity;

/** 결제 상태. DB의 payments.status 값과 이름이 같다 */
public enum PaymentStatus {
    READY,      // 주문 생성, 결제 전
    APPROVED,   // 결제 승인 완료
    FAILED,     // 결제 실패
    CANCELED    // 결제 취소
}
