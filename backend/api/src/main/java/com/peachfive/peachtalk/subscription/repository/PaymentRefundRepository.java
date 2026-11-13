package com.peachfive.peachtalk.subscription.repository;

import com.peachfive.peachtalk.subscription.entity.PaymentRefund;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

// payment_refunds (S15P31C109-385). 복구 스케줄러용 조회는 386에서 추가한다
public interface PaymentRefundRepository extends JpaRepository<PaymentRefund, Long> {

    // 결제 하나의 환불 (결제당 하나, DB UNIQUE)
    Optional<PaymentRefund> findByPaymentId(Long paymentId);

    // 결제 내역(PAY-2) 한 쪽의 결제들에 붙은 환불을 한 번에 읽는다
    List<PaymentRefund> findByPaymentIdIn(Collection<Long> paymentIds);
}
