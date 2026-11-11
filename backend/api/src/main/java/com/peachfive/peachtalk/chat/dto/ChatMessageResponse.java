package com.peachfive.peachtalk.chat.dto;

import com.peachfive.peachtalk.chat.entity.Message;
import com.peachfive.peachtalk.chat.entity.MessageRole;
import java.time.OffsetDateTime;

// 앱에 주는 메시지 한 건 (앱 ChatMessage 타입). id는 캐릭터 API처럼 문자열로 준다
// 전송·이력·검색·context·대화 목록·대화방 열기가 모두 이 from()을 거친다
// 메시지 묶음(이력·검색·context·대화 목록)은 ChatMessageAssembler가 음성 상태를 한 번에 읽어 채운다
public record ChatMessageResponse(
        String id,
        String characterId,
        String sender,       // user / ai
        String text,
        String emotion,      // AI 답변의 캐릭터 표정 (neutral / happy / shy / worried / surprised). 사용자 메시지·최초 메시지는 null
        OffsetDateTime createdAt,
        String status,       // sent
        String voiceState    // AI 답변 음성 상태 none / generating / ready / failed (VOICE-2와 같은 값, S15P31C109-328). 사용자 메시지는 none
) {

    private static final String VOICE_NONE = "none";

    // 음성을 요청한 적 없는 메시지 (사용자 메시지, 방금 만든 답변)
    public static ChatMessageResponse from(Message message, Long characterId) {
        return from(message, characterId, VOICE_NONE);
    }

    public static ChatMessageResponse from(Message message, Long characterId, String voiceState) {
        return new ChatMessageResponse(
                String.valueOf(message.getId()),
                String.valueOf(characterId),
                message.getRole() == MessageRole.USER ? "user" : "ai",
                message.getText(),
                message.getEmotion() == null ? null : message.getEmotion().toJson(),
                message.getCreatedAt(),
                "sent",
                voiceState);
    }
}
