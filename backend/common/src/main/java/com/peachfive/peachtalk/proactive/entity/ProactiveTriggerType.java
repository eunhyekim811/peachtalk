package com.peachfive.peachtalk.proactive.entity;

/** proactive_plans.trigger_type (V13). 왜 말을 거는지. FastAPI 요청의 trigger 힌트로도 쓴다 */
public enum ProactiveTriggerType {
    /** 마지막 대화 뒤 일정 시간 경과 */
    IDLE,
    /** 일정 기반 (81번 연동 예비. 아직 만들지 않는다) */
    SCHEDULE
}
