package com.peachfive.peachtalk.proactive.schedule;

import com.peachfive.peachtalk.proactive.ProactiveProperties;
import com.peachfive.peachtalk.proactive.entity.ProactivePlan;
import com.peachfive.peachtalk.proactive.entity.ProactivePlanStatus;
import com.peachfive.peachtalk.proactive.entity.ProactiveTriggerType;
import com.peachfive.peachtalk.proactive.repository.ProactivePlanRepository;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * 일정 기반(SCHEDULE) 선제발화 계획을 만든다 (설계: backend/docs/proactive-message.md 11절).
 * 1. 대상 대화방 조회 (ScheduleScanTargetQuery: 수신 켠 활성 회원, 최근 대화, 일정 계획 없음)
 * 2. 대화방마다 일정 API(ScheduleClient)로 오늘~내일 예정 일정 조회
 * 3. 일정마다 보낼 시각 계산(ScheduleSendTimeRule) → 곧 보낼 것(plan-ahead 안)만, 같은 일정·버전으로 이미 만든 것은 제외
 * 4. 대화방당 가장 이른 것 하나를 PLANNED로 저장. 같은 대화에 IDLE 계획이 잡혀 있으면 취소한다 (일정 우선)
 * 트랜잭션은 이 메서드를 부르는 Tasklet 스텝이 건다 (스캔 1번 = 트랜잭션 1개).
 */
@Service
public class SchedulePlanService {

    private static final Logger log = LoggerFactory.getLogger(SchedulePlanService.class);
    // 같은 일정·버전으로 시도하는 최대 횟수. SKIPPED(기억 처리 중 등)·CANCELED(대화 중 등)면 다음 스캔이 다시 계획하는데,
    // FastAPI가 계속 "할 말 없음"으로 답하는 일정을 매시간 다시 부르지 않게 막는다
    static final int MAX_ATTEMPTS = 3;

    private final ScheduleScanTargetQuery targetQuery;
    private final ScheduleClient scheduleClient;
    private final ScheduleSendTimeRule sendTimeRule;
    private final ProactivePlanRepository planRepository;
    private final ProactiveProperties properties;

    public SchedulePlanService(ScheduleScanTargetQuery targetQuery, ScheduleClient scheduleClient,
                               ScheduleSendTimeRule sendTimeRule, ProactivePlanRepository planRepository,
                               ProactiveProperties properties) {
        this.targetQuery = targetQuery;
        this.scheduleClient = scheduleClient;
        this.sendTimeRule = sendTimeRule;
        this.planRepository = planRepository;
        this.properties = properties;
    }

    /** @return 새로 만든 계획 수 */
    public int planAll(OffsetDateTime now) {
        OffsetDateTime horizon = now.plus(properties.schedulePlanAhead());
        // 조회 기간: 오늘 ~ (곧 보낼 범위의 다음날). 다음날까지 보는 이유는 이른 일정을 전날 저녁에 보내기 때문이다
        LocalDate from = now.atZoneSameInstant(properties.zone()).toLocalDate();
        LocalDate to = horizon.atZoneSameInstant(properties.zone()).toLocalDate().plusDays(1);

        int created = 0;
        for (ScheduleScanTarget target : targetQuery.findTargets(properties.scheduleRecentDays())) {
            List<ScheduleFact> facts;
            try {
                facts = scheduleClient.findSchedules(target.memberId(), target.characterId(), from, to);
            } catch (ScheduleClientException e) {
                // FastAPI가 죽었으면 남은 대화방도 실패한다. 대화방 수만큼 기다리지 않고 이번 회차를 멈춘다 (다음 스캔이 다시 본다)
                log.warn("일정 조회 실패로 이번 스캔의 일정 계획을 멈춤: conversation={}, 만든 계획={}",
                        target.conversationId(), created);
                break;
            }
            Optional<ProactivePlan> plan = choose(target, facts, now, horizon);
            if (plan.isPresent() && makeRoom(target.conversationId())) {
                planRepository.save(plan.get());
                created++;
                log.info("일정 기반 선제발화 계획: conversation={}, event={}, version={}, sendAt={}",
                        target.conversationId(), plan.get().getScheduleId(), plan.get().getScheduleVersion(),
                        plan.get().getSendAt());
            }
        }
        return created;
    }

    // 이 대화방의 일정 중 지금 계획할 것 하나. 보낼 시각이 가장 이른 것을 고른다
    private Optional<ProactivePlan> choose(ScheduleScanTarget target, List<ScheduleFact> facts,
                                           OffsetDateTime now, OffsetDateTime horizon) {
        return facts.stream()
                .flatMap(fact -> sendTimeRule.decide(fact.eventDate(), fact.eventTime(), now)
                        .filter(sendAt -> !sendAt.isAfter(horizon))   // 아직 멀었으면 나중 스캔이 만든다
                        .filter(sendAt -> canPlan(fact))
                        .map(sendAt -> ProactivePlan.forSchedule(
                                target.conversationId(), sendAt, fact.eventId(), fact.versionId()))
                        .stream())
                .min(Comparator.comparing(ProactivePlan::getSendAt));
    }

    // 같은 일정·버전으로 살아 있거나(PLANNED) 이미 보낸(SENT) 계획이 있으면 만들지 않는다. 나머지는 MAX_ATTEMPTS번까지 다시 시도
    private boolean canPlan(ScheduleFact fact) {
        List<ProactivePlan> previous = planRepository.findByScheduleIdAndScheduleVersion(fact.eventId(), fact.versionId());
        boolean active = previous.stream().anyMatch(plan ->
                plan.getStatus() == ProactivePlanStatus.PLANNED || plan.getStatus() == ProactivePlanStatus.SENT);
        return !active && previous.size() < MAX_ATTEMPTS;
    }

    // 대화방당 PLANNED는 하나뿐이다 (V14 인덱스). IDLE 계획이 잡혀 있으면 취소해 자리를 만든다 (일정 우선).
    // 취소를 바로 DB에 반영(flush)해야 뒤따르는 INSERT가 고유 인덱스에 걸리지 않는다
    private boolean makeRoom(long conversationId) {
        Optional<ProactivePlan> planned = planRepository.findByConversationIdAndStatus(
                conversationId, ProactivePlanStatus.PLANNED);
        if (planned.isEmpty()) {
            return true;
        }
        if (planned.get().getTriggerType() == ProactiveTriggerType.SCHEDULE) {
            return false;   // 대상 조회가 이미 걸러서 보통 여기 오지 않는다
        }
        planned.get().cancel();
        planRepository.saveAndFlush(planned.get());
        log.info("일정 계획을 넣기 위해 IDLE 계획 취소: plan={}, conversation={}", planned.get().getId(), conversationId);
        return true;
    }
}
