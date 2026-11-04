package com.peachfive.peachtalk.chat.dto;

import com.peachfive.peachtalk.chat.entity.Message;
import com.peachfive.peachtalk.chat.entity.MessageRole;
import java.time.OffsetDateTime;

// 앱에 주는 메시지 한 건 (앱 ChatMessage 타입). id는 캐릭터 API처럼 문자열로 준다
// 전송·이력·검색·context·대화 목록·대화방 열기가 모두 이 from()을 거친다
public record ChatMessageResponse(
        String id,
        String characterId,
        String sender,       // user / ai
        String text,
        String emotion,      // AI 답변의 캐릭터 표정 (neutral / happy / shy / worried / surprised). 사용자 메시지·최초 메시지는 null
        OffsetDateTime createdAt,
        String status,       // sent
        String voiceState    // none (TTS는 채팅 흐름에 아직 없다)
) {

    public static ChatMessageResponse from(Message message, Long characterId) {
        return new ChatMessageResponse(
                String.valueOf(message.getId()),
                String.valueOf(characterId),
                message.getRole() == MessageRole.USER ? "user" : "ai",
                message.getText(),
                message.getEmotion() == null ? null : message.getEmotion().toJson(),
                message.getCreatedAt(),
                "sent",
                "none");
    }
}
