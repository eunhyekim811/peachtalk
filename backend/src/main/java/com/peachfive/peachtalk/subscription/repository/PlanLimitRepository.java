package com.peachfive.peachtalk.subscription.repository;

import com.peachfive.peachtalk.subscription.entity.PlanLimit;
import com.peachfive.peachtalk.subscription.entity.PlanLimitId;
import org.springframework.data.jpa.repository.JpaRepository;

// 한도 조회는 findById(new PlanLimitId(planCode, limitType))로 한다. 없으면 기능 미제공
public interface PlanLimitRepository extends JpaRepository<PlanLimit, PlanLimitId> {
}
