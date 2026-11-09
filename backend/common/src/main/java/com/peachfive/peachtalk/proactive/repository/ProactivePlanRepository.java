package com.peachfive.peachtalk.proactive.repository;

import com.peachfive.peachtalk.proactive.entity.ProactivePlan;
import org.springframework.data.jpa.repository.JpaRepository;

/** 스캔 잡은 saveAll로 저장만 한다. 조회 메서드는 발송 잡(279)·관리자 API에서 필요할 때 추가 */
public interface ProactivePlanRepository extends JpaRepository<ProactivePlan, Long> {
}
