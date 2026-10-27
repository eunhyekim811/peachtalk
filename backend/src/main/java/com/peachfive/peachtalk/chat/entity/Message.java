package com.peachfive.peachtalk.chat.entity;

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
 * messages 테이블 (V4__create_chat_tables.sql).
 * id는 장기기억(ai 스키마)이 source_message_id로 저장하므로 변경·재사용하지 않는다.
 */
@Entity
@Table(name = "messages")
public class Message {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "conversation_id", nullable = false)
    private Long conversationId;

    @Enumerated(EnumType.STRING)
    @Column(name = "role", nullable = false, length = 20)
    private MessageRole role;

    @Column(name = "text", nullable = false, columnDefinition = "text")
    private String text;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private MessageStatus status;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    protected Message() {
        // JPA가 사용하는 기본 생성자
    }

    public Message(Long conversationId, MessageRole role, String text) {
        this.conversationId = conversationId;
        this.role = role;
        this.text = text;
        this.status = MessageStatus.NORMAL;
        this.createdAt = OffsetDateTime.now();
    }

    // FastAPI가 입력 검사에서 차단했을 때 (차단 판단은 FastAPI, 상태 변경은 Spring)
    public void block() {
        this.status = MessageStatus.BLOCKED;
    }

    public Long getId() {
        return id;
    }

    public Long getConversationId() {
        return conversationId;
    }

    public MessageRole getRole() {
        return role;
    }

    public String getText() {
        return text;
    }

    public MessageStatus getStatus() {
        return status;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }
}
