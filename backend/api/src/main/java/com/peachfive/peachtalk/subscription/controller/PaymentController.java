package com.peachfive.peachtalk.subscription.controller;

import com.peachfive.peachtalk.common.security.LoginMember;
import com.peachfive.peachtalk.common.security.MemberAccessChecker;
import com.peachfive.peachtalk.subscription.dto.CreateOrderRequest;
import com.peachfive.peachtalk.subscription.dto.CreateOrderResponse;
import com.peachfive.peachtalk.subscription.service.PaymentOrderService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

// /api/payments/* (context-path /api). 모두 로그인 필요 (SecurityConfig 공개 주소에 없음)
@RestController
@RequestMapping("/payments")
public class PaymentController {

    private final PaymentOrderService paymentOrderService;
    private final MemberAccessChecker memberAccessChecker;

    public PaymentController(PaymentOrderService paymentOrderService, MemberAccessChecker memberAccessChecker) {
        this.paymentOrderService = paymentOrderService;
        this.memberAccessChecker = memberAccessChecker;
    }

    // PAY-1 결제 주문 생성. 탈퇴 회원은 401, 이용 제한 회원은 403
    @PostMapping("/orders")
    public ResponseEntity<CreateOrderResponse> createOrder(@AuthenticationPrincipal LoginMember loginMember,
                                                           @Valid @RequestBody CreateOrderRequest request) {
        memberAccessChecker.checkUsable(loginMember.memberId());
        return ResponseEntity.ok(paymentOrderService.createOrder(loginMember.memberId(), request.planCode()));
    }
}
