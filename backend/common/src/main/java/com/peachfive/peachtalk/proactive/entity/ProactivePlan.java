package com.peachfive.peachtalk.proactive.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;

/**
 * proactive_plans 테이블 (V14__create_proactive_plans.sql).
 * 캐릭터가 먼저 말을 걸 대화방과 시각. 배치 스캔 잡이 PLANNED로 만들고 발송 잡이 결과 상태로 바꾼다.
 * 같은 대화에 PLANNED는 하나만 (ux_proactive_plans_conversation_planned).
 */
@Entity
@Table(name = "proactive_plans")
public class ProactivePlan {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "conversation_id", nullable = false)
    private Long conversationId;

    @Column(name = "send_at", nullable = false)
    private OffsetDateTime sendAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private ProactivePlanStatus status;

    @Enumerated(EnumType.STRING)
    @Column(name = "trigger_type", nullable = false, length = 20)
    private ProactiveTriggerType triggerType;

    // 일정 기반(81번) 예비 칸. 지금은 항상 null
    @Column(name = "schedule_id")
    private Long scheduleId;

    @Column(name = "schedule_version")
    private Integer scheduleVersion;

    // SENT일 때 저장한 ASSISTANT 메시지 ID (발송 잡이 채운다)
    @Column(name = "sent_message_id")
    private Long sentMessageId;

    @Column(name = "replied", nullable = false)
    private boolean replied;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    protected ProactivePlan() {
        // JPA가 사용하는 기본 생성자
    }

    /** 스캔 잡이 만드는 새 계획. 상태는 PLANNED로 시작한다 */
    public ProactivePlan(Long conversationId, OffsetDateTime sendAt, ProactiveTriggerType triggerType) {
        this.conversationId = conversationId;
        this.sendAt = sendAt;
        this.triggerType = triggerType;
        this.status = ProactivePlanStatus.PLANNED;
        this.replied = false;
        this.createdAt = OffsetDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public Long getConversationId() {
        return conversationId;
    }

    public OffsetDateTime getSendAt() {
        return sendAt;
    }

    public ProactivePlanStatus getStatus() {
        return status;
    }

    public ProactiveTriggerType getTriggerType() {
        return triggerType;
    }

    public Long getScheduleId() {
        return scheduleId;
    }

    public Integer getScheduleVersion() {
        return scheduleVersion;
    }

    public Long getSentMessageId() {
        return sentMessageId;
    }

    public boolean isReplied() {
        return replied;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }
}
