package com.peachfive.peachtalk.admin.dto;

import com.peachfive.peachtalk.subscription.entity.Payment;
import com.peachfive.peachtalk.user.entity.Member;
import java.time.OffsetDateTime;

// 관리자가 보는 결제 한 건 (GET /api/admin/payments, S15P31C109-342)
// periodNo: 1이면 첫 결제, 2 이상이면 자동 갱신 결제
// failureCode·failureMessage: 실패·취소 이유 (승인·결제 전이면 null)
// PG 거래 키(providerPaymentKey)와 카드 정보(카드사·가린 번호)는 내보내지 않는다
public record AdminPaymentResponse(
        Long id,
        Long memberId,
        String memberEmail,
        String memberNickname,
        String orderId,
        String provider,
        String planCode,
        int amount,
        String status,
        int periodNo,
        String failureCode,
        String failureMessage,
        OffsetDateTime createdAt,
        OffsetDateTime approvedAt) {

    public static AdminPaymentResponse of(Payment payment, Member member) {
        return new AdminPaymentResponse(
                payment.getId(),
                payment.getMemberId(),
                member == null ? null : AdminEmailMask.mask(member.getEmail()),
                member == null ? null : member.getNickname(),
                payment.getOrderId(),
                payment.getProvider(),
                payment.getPlanCode(),
                payment.getAmount(),
                payment.getStatus().name(),
                payment.getPeriodNo(),
                payment.getFailureCode(),
                payment.getFailureMessage(),
                payment.getCreatedAt(),
                payment.getApprovedAt());
    }
}
