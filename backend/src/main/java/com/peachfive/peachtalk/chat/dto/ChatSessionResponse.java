package com.peachfive.peachtalk.chat.dto;

import java.time.OffsetDateTime;

// 대화 목록의 대화방 한 개 (앱 ChatSession 타입).
// lastMessage는 차단되지 않은 가장 최근 메시지, updatedAt은 그 메시지 시각 (메시지가 없으면 대화방 생성 시각)
public record ChatSessionResponse(
        String characterId,
        ChatMessageResponse lastMessage,
        long unreadCount,
        OffsetDateTime updatedAt
) {
}
