package com.peachfive.peachtalk.subscription.repository;

import com.peachfive.peachtalk.subscription.entity.Payment;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

    // 승인 확인 시 서버가 만든 주문번호로 결제를 찾는다
    Optional<Payment> findByOrderId(String orderId);
}
