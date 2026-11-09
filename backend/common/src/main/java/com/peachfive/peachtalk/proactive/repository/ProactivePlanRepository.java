package com.peachfive.peachtalk.proactive.repository;

import com.peachfive.peachtalk.proactive.entity.ProactivePlan;
import com.peachfive.peachtalk.proactive.entity.ProactivePlanStatus;
import java.time.OffsetDateTime;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/** 스캔 잡은 saveAll로 저장하고, 발송 잡이 아래 둘로 집어 간다. 관리자 API 조회는 필요할 때 추가 */
public interface ProactivePlanRepository extends JpaRepository<ProactivePlan, Long> {

    // 발송 폴링(1분): 시각이 지난 PLANNED 계획이 있을 때만 발송 잡을 띄운다 (빈 실행 기록을 남기지 않기 위해)
    boolean existsByStatusAndSendAtLessThanEqual(ProactivePlanStatus status, OffsetDateTime now);

    // 발송 잡: 시각이 지난 PLANNED 계획을 오래된 것부터 하나씩 집는다. 처리하면 상태가 바뀌어 다음 호출에선 안 나온다.
    // 서버 1대 전제. 2대가 되면 둘이 같은 계획을 집을 수 있으므로 FOR UPDATE SKIP LOCKED나 상태 선점 UPDATE 추가
    Optional<ProactivePlan> findFirstByStatusAndSendAtLessThanEqualOrderBySendAtAsc(
            ProactivePlanStatus status, OffsetDateTime now);
}
