package com.peachfive.peachtalk.chat.dto;

// 메시지 전송 응답 (앱 API_CONTRACT.md 3.3 전송 응답). remainingQuota는 구독 기능이 붙으면 추가한다
public record SendMessageResponse(
        String clientMessageId,
        ChatMessageResponse userMessage,
        ChatMessageResponse aiMessage
) {
}
