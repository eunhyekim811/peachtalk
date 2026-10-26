package com.peachfive.peachtalk.chat.service;

import com.peachfive.peachtalk.character.entity.Character;
import com.peachfive.peachtalk.chat.entity.Message;

/**
 * FastAPI 대화 요청(POST /chat) 클라이언트.
 * 구현체는 설정 peachtalk.ai.client 값으로 하나만 등록된다 (fake: FakeAiClient).
 */
public interface AiClient {

    String generateReply(Character character, Message userMessage);
}
