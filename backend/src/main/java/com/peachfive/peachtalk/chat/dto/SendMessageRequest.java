package com.peachfive.peachtalk.chat.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

// 메시지 전송 요청. 500자 제한은 앱 입력창(ChatInput maxLength)과 같다
public record SendMessageRequest(
        @NotBlank @Size(max = 500) String text,
        @NotBlank @Size(max = 100) String clientMessageId
) {
}
