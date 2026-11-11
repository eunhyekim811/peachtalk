package com.peachfive.peachtalk.admin.dto;

import com.peachfive.peachtalk.chat.entity.Message;
import java.time.OffsetDateTime;

// 관리자가 보는 메시지 한 개 (S15P31C109-341)
// 앱 응답과 달리 차단된 메시지(status = BLOCKED)도 본문과 함께 내보낸다
// emotion: 캐릭터 답변의 표정 (HAPPY 등, 없으면 null). proactive: 캐릭터가 먼저 건 말(선제발화)인지
public record AdminMessageResponse(
        Long id,
        String role,
        String text,
        String status,
        String emotion,
        boolean proactive,
        OffsetDateTime createdAt) {

    public static AdminMessageResponse of(Message message, boolean proactive) {
        return new AdminMessageResponse(
                message.getId(),
                message.getRole().name(),
                message.getText(),
                message.getStatus().name(),
                message.getEmotion() == null ? null : message.getEmotion().name(),
                proactive,
                message.getCreatedAt());
    }
}
