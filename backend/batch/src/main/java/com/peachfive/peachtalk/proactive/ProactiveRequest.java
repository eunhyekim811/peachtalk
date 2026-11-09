package com.peachfive.peachtalk.proactive;

import com.peachfive.peachtalk.chat.dto.AiChatRequest.AiMessage;
import com.peachfive.peachtalk.chat.dto.AiChatRequest.Persona;
import java.util.List;

/**
 * FastAPI POST /proactive 요청 본문 (S15P31C109-279, Notion 명세 chat | AI 대화 /proactive).
 * /chat과 같은 history·persona에 현재 사용자 메시지가 없고 trigger 힌트가 붙는다.
 */
public record ProactiveRequest(
        Long userId,
        Long characterId,
        List<AiMessage> history,
        Persona persona,
        Trigger trigger
) {
    // 왜 말을 거는지. type은 지금 IDLE뿐, 일정 기반 SCHEDULE은 81번 연동 때
    public record Trigger(String type, long idleHours) {
        public static final String IDLE = "IDLE";

        public static Trigger idle(long idleHours) {
            return new Trigger(IDLE, idleHours);
        }
    }
}
