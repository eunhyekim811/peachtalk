package com.peachfive.peachtalk.chat.service;

import com.peachfive.peachtalk.character.entity.Character;
import com.peachfive.peachtalk.chat.entity.Message;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

// FastAPI 없이 개발·테스트할 때 쓰는 가짜 답변. peachtalk.ai.client=fake 이거나 값이 없으면 등록된다
@Component
@ConditionalOnProperty(name = "peachtalk.ai.client", havingValue = "fake", matchIfMissing = true)
public class FakeAiClient implements AiClient {

    @Override
    public String generateReply(Character character, Message userMessage) {
        return "[가짜 답변] " + character.getName() + "이(가) 받은 메시지: " + userMessage.getText();
    }
}
