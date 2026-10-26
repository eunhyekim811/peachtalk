package com.peachfive.peachtalk.subscription.repository;

import com.peachfive.peachtalk.subscription.entity.DailyUsage;
import com.peachfive.peachtalk.subscription.entity.DailyUsageId;
import org.springframework.data.jpa.repository.JpaRepository;

// 오늘 사용량 조회는 findById(new DailyUsageId(memberId, 오늘(KST), usageType))로 한다
public interface DailyUsageRepository extends JpaRepository<DailyUsage, DailyUsageId> {
}
