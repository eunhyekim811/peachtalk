package com.peachfive.peachtalk.chat.service;

import com.peachfive.peachtalk.chat.dto.AiChatRequest;
import com.peachfive.peachtalk.chat.dto.AiChatResponse;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

// FastAPI 없이 개발·테스트할 때 쓰는 가짜 답변. peachtalk.ai.client=fake 이거나 값이 없으면 등록된다
@Component
@ConditionalOnProperty(name = "peachtalk.ai.client", havingValue = "fake", matchIfMissing = true)
public class FakeAiClient implements AiClient {

    @Override
    public AiChatResponse chat(AiChatRequest request) {
        return AiChatResponse.answer(
                "[가짜 답변] " + request.persona().name() + "이(가) 받은 메시지: " + request.message().text());
    }
}
