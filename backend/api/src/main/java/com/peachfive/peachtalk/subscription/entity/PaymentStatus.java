package com.peachfive.peachtalk.subscription.entity;

/** 결제 상태. DB의 payments.status 값과 이름이 같다 */
public enum PaymentStatus {
    READY,      // 주문 생성, 결제 전
    APPROVED,   // 결제 승인 완료
    FAILED,     // 결제 실패
    CANCELED    // 결제 취소. 첫 결제 복구에서 늦게 확인한 승인 결제를 시스템이 취소한 경우만 (환불 기능 없음, S15P31C109-233)
}
