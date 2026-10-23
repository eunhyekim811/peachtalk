package com.peachfive.peachtalk.subscription.repository;

import com.peachfive.peachtalk.subscription.entity.Plan;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlanRepository extends JpaRepository<Plan, String> {

    // 구독 화면용: 사용 중인 플랜을 가격 오름차순으로
    List<Plan> findAllByActiveTrueOrderByMonthlyPriceAsc();
}
