package com.peachfive.peachtalk.subscription.repository;

import com.peachfive.peachtalk.subscription.entity.Payment;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

    // 승인 확인 시 서버가 만든 주문번호로 결제를 찾는다
    Optional<Payment> findByOrderId(String orderId);

    // 계약·회차의 진행 중(READY)이거나 성공한(APPROVED) 결제. 많아야 하나 (DB 부분 UNIQUE)
    // 자동 갱신: 없으면 새로 결제, READY면 토스 결제 조회로 결과 확인, APPROVED면 이미 결제됨
    @Query("""
            SELECT p FROM Payment p
            WHERE p.autoRenewalId = :autoRenewalId
              AND p.periodNo = :periodNo
              AND p.status IN (com.peachfive.peachtalk.subscription.entity.PaymentStatus.READY,
                               com.peachfive.peachtalk.subscription.entity.PaymentStatus.APPROVED)
            """)
    Optional<Payment> findActiveForPeriod(@Param("autoRenewalId") Long autoRenewalId,
                                          @Param("periodNo") int periodNo);
}
