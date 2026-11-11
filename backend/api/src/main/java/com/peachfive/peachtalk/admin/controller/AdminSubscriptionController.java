package com.peachfive.peachtalk.admin.controller;

import com.peachfive.peachtalk.admin.dto.AdminPageResponse;
import com.peachfive.peachtalk.admin.dto.AdminPaymentResponse;
import com.peachfive.peachtalk.admin.dto.AdminSubscriptionResponse;
import com.peachfive.peachtalk.admin.service.AdminSubscriptionService;
import com.peachfive.peachtalk.subscription.entity.AutoRenewalStatus;
import com.peachfive.peachtalk.subscription.entity.PaymentStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * 관리자 구독·결제 현황 (S15P31C109-342). 읽기 전용이라 GET만 있다. 환불·해지·플랜 변경 API는 만들지 않는다.
 * /admin/ 으로 시작하는 경로라 자동으로 관리자 전용이다 (SecurityConfig.ADMIN_PATH_PATTERN, 329).
 * 회원 본인이 쓰는 구독·결제 API는 SubscriptionController·PaymentController에 그대로 있다.
 */
@RestController
@RequestMapping("/admin")
public class AdminSubscriptionController {

    private final AdminSubscriptionService adminSubscriptionService;

    public AdminSubscriptionController(AdminSubscriptionService adminSubscriptionService) {
        this.adminSubscriptionService = adminSubscriptionService;
    }

    // status: ACTIVE·CANCEL_SCHEDULED·ENDED (선택). 없으면 이용 중인 계약만 (ACTIVE + CANCEL_SCHEDULED)
    @GetMapping("/subscriptions")
    public AdminPageResponse<AdminSubscriptionResponse> getSubscriptions(
            @RequestParam(required = false) AutoRenewalStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return adminSubscriptionService.getSubscriptions(status, page, size);
    }

    // status: READY·APPROVED·FAILED·CANCELED (선택). 없으면 모든 상태
    @GetMapping("/payments")
    public AdminPageResponse<AdminPaymentResponse> getPayments(
            @RequestParam(required = false) PaymentStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return adminSubscriptionService.getPayments(status, page, size);
    }
}
