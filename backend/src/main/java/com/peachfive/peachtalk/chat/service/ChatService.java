package com.peachfive.peachtalk.chat.service;

import com.peachfive.peachtalk.character.entity.Character;
import com.peachfive.peachtalk.character.repository.CharacterRepository;
import com.peachfive.peachtalk.chat.dto.ChatMessageResponse;
import com.peachfive.peachtalk.chat.dto.SendMessageRequest;
import com.peachfive.peachtalk.chat.dto.SendMessageResponse;
import com.peachfive.peachtalk.chat.entity.Conversation;
import com.peachfive.peachtalk.chat.entity.Message;
import com.peachfive.peachtalk.chat.entity.MessageRole;
import com.peachfive.peachtalk.chat.repository.MessageRepository;
import com.peachfive.peachtalk.common.exception.BusinessException;
import com.peachfive.peachtalk.common.exception.ErrorCode;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 메시지 전송. 채팅 흐름 그림(docs/architecture/chat-flow_latest.png)의 메인 API 단계를 따른다.
 */
@Service
public class ChatService {

    private final CharacterRepository characterRepository;
    private final MessageRepository messageRepository;
    private final ConversationService conversationService;
    private final AiClient aiClient;

    public ChatService(CharacterRepository characterRepository, MessageRepository messageRepository,
                       ConversationService conversationService, AiClient aiClient) {
        this.characterRepository = characterRepository;
        this.messageRepository = messageRepository;
        this.conversationService = conversationService;
        this.aiClient = aiClient;
    }

    // TODO(S15P31C109-127): 실제 FastAPI를 부르면 HTTP 호출이 트랜잭션 안에 들어가지 않게 나눈다
    @Transactional
    public SendMessageResponse sendMessage(Long memberId, Long characterId, SendMessageRequest request) {
        Character character = characterRepository.findById(characterId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));
        Conversation conversation = conversationService.open(memberId, character);

        Message userMessage = messageRepository.save(
                new Message(conversation.getId(), MessageRole.USER, request.text()));

        String replyText = aiClient.generateReply(character, userMessage);
        Message aiMessage = messageRepository.save(
                new Message(conversation.getId(), MessageRole.ASSISTANT, replyText));

        return new SendMessageResponse(
                request.clientMessageId(),
                ChatMessageResponse.from(userMessage, characterId),
                ChatMessageResponse.from(aiMessage, characterId));
    }
}
