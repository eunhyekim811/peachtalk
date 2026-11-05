package com.peachfive.peachtalk.chat.dto;

// 메시지 전송 응답 (앱 API_CONTRACT.md 3.3 전송 응답)
// remainingQuota: 이번 답변까지 반영한 오늘 남은 대화 횟수 (S15P31C109-222). 0 아래로 내려가지 않는다
//                 이미 답변이 끝난 재시도는 다시 세지 않고 지금 남은 횟수를 보낸다
public record SendMessageResponse(
        String clientMessageId,
        ChatMessageResponse userMessage,
        ChatMessageResponse aiMessage,
        int remainingQuota
) {
}
