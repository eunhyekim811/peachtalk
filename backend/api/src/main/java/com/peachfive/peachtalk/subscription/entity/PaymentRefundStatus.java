package com.peachfive.peachtalk.subscription.entity;

/**
 * 환불 상태 (payment_refunds.status, V21). 앱 결제 내역의 refundStatus·SUB-6 응답에도 같은 이름으로 나간다.
 */
public enum PaymentRefundStatus {
    REQUESTED,   // 토스에 부분 취소를 요청했거나 요청하려는 중. 결과를 모르면 복구 스케줄러가 같은 멱등키로 다시 요청한다
    DONE,        // 토스 부분 취소 완료
    FAILED       // 토스가 거절함. 다시 해도 같으므로 관리자가 직접 처리한다
}
