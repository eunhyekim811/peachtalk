package com.peachfive.peachtalk.subscription.controller;

import com.peachfive.peachtalk.common.security.LoginMember;
import com.peachfive.peachtalk.common.security.MemberAccessChecker;
import com.peachfive.peachtalk.subscription.dto.MySubscriptionResponse;
import com.peachfive.peachtalk.subscription.service.SubscriptionService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

// /api/subscriptions/* (context-path /api). 모두 로그인 필요 (SecurityConfig 공개 주소에 없음)
@RestController
@RequestMapping("/subscriptions")
public class SubscriptionController {

    private final SubscriptionService subscriptionService;
    private final MemberAccessChecker memberAccessChecker;

    public SubscriptionController(SubscriptionService subscriptionService, MemberAccessChecker memberAccessChecker) {
        this.subscriptionService = subscriptionService;
        this.memberAccessChecker = memberAccessChecker;
    }

    // SUB-2 내 구독 조회. 탈퇴 회원은 401, 이용 제한 회원은 403
    @GetMapping("/me")
    public ResponseEntity<MySubscriptionResponse> getMySubscription(@AuthenticationPrincipal LoginMember loginMember) {
        memberAccessChecker.checkUsable(loginMember.memberId());
        return ResponseEntity.ok(subscriptionService.getMySubscription(loginMember.memberId()));
    }
}
