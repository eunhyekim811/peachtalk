package com.peachfive.peachtalk.chat.service;

import com.peachfive.peachtalk.character.entity.Character;
import com.peachfive.peachtalk.chat.entity.Message;
import org.springframework.stereotype.Component;

/**
 * FastAPI 대화 요청(POST /chat) 클라이언트.
 * TODO(S15P31C109-127): 지금은 가짜 답변만 돌려준다. 설정으로 실제 FastAPI 호출과 바꿔 끼우게 만든다.
 */
@Component
public class AiClient {

    public String generateReply(Character character, Message userMessage) {
        return "[가짜 답변] " + character.getName() + "이(가) 받은 메시지: " + userMessage.getText();
    }
}
