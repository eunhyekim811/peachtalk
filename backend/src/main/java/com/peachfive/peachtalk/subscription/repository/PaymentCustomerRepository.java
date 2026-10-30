package com.peachfive.peachtalk.subscription.repository;

import com.peachfive.peachtalk.subscription.entity.PaymentCustomer;
import org.springframework.data.jpa.repository.JpaRepository;

// ID = 회원 ID. findById(memberId)로 회원의 구매자 키를 찾는다
public interface PaymentCustomerRepository extends JpaRepository<PaymentCustomer, Long> {
}
