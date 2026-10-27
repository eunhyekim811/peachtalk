package com.peachfive.peachtalk.chat.dto;

import com.peachfive.peachtalk.chat.entity.Message;
import com.peachfive.peachtalk.chat.entity.MessageRole;
import java.time.OffsetDateTime;
import java.util.List;

/**
 * FastAPI POST /chat 요청 본문 (S15P31C109-118 계약, JSON은 camelCase).
 * history는 현재 메시지를 빼고 차단 메시지도 뺀 최근 대화를 오래된 순으로 담는다.
 */
public record AiChatRequest(
        Long userId,
        Long characterId,
        AiMessage message,
        List<AiMessage> history,
        Persona persona
) {

    public record AiMessage(Long id, String role, String text, OffsetDateTime createdAt) {

        // 계약의 role은 소문자 user / assistant
        public static AiMessage from(Message message) {
            String role = message.getRole() == MessageRole.USER ? "user" : "assistant";
            return new AiMessage(message.getId(), role, message.getText(), message.getCreatedAt());
        }
    }

    // profile = 그룹 배경(context) + 캐릭터 persona_profile
    public record Persona(String name, String profile, Integer version) {
    }
}
