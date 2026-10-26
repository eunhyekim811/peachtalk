package com.peachfive.peachtalk.chat.service;

import com.peachfive.peachtalk.character.entity.Character;
import com.peachfive.peachtalk.character.entity.CharacterGroup;
import com.peachfive.peachtalk.character.repository.CharacterGroupRepository;
import com.peachfive.peachtalk.character.repository.CharacterRepository;
import com.peachfive.peachtalk.chat.dto.AiChatRequest;
import com.peachfive.peachtalk.chat.dto.AiChatRequest.AiMessage;
import com.peachfive.peachtalk.chat.dto.AiChatRequest.Persona;
import com.peachfive.peachtalk.chat.dto.AiChatResponse;
import com.peachfive.peachtalk.chat.dto.ChatMessageResponse;
import com.peachfive.peachtalk.chat.dto.SendMessageRequest;
import com.peachfive.peachtalk.chat.dto.SendMessageResponse;
import com.peachfive.peachtalk.chat.entity.Conversation;
import com.peachfive.peachtalk.chat.entity.Message;
import com.peachfive.peachtalk.chat.entity.MessageRole;
import com.peachfive.peachtalk.chat.entity.MessageStatus;
import com.peachfive.peachtalk.chat.repository.MessageRepository;
import com.peachfive.peachtalk.common.exception.BusinessException;
import com.peachfive.peachtalk.common.exception.ErrorCode;
import java.util.List;
import org.springframework.stereotype.Service;

/**
 * 메시지 전송. 채팅 흐름 그림(docs/architecture/chat-flow_latest.png)의 메인 API 단계를 따른다.
 * FastAPI 호출이 DB 트랜잭션을 붙잡지 않도록 메서드 전체에는 @Transactional을 걸지 않는다.
 * 저장은 각각 바로 커밋되므로, FastAPI가 실패해도 사용자 메시지는 남는다.
 */
@Service
public class ChatService {

    private final CharacterRepository characterRepository;
    private final CharacterGroupRepository characterGroupRepository;
    private final MessageRepository messageRepository;
    private final ConversationService conversationService;
    private final AiClient aiClient;

    public ChatService(CharacterRepository characterRepository, CharacterGroupRepository characterGroupRepository,
                       MessageRepository messageRepository, ConversationService conversationService,
                       AiClient aiClient) {
        this.characterRepository = characterRepository;
        this.characterGroupRepository = characterGroupRepository;
        this.messageRepository = messageRepository;
        this.conversationService = conversationService;
        this.aiClient = aiClient;
    }

    public SendMessageResponse sendMessage(Long memberId, Long characterId, SendMessageRequest request) {
        Character character = characterRepository.findById(characterId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));
        Conversation conversation = conversationService.open(memberId, character);

        Message userMessage = messageRepository.save(
                new Message(conversation.getId(), MessageRole.USER, request.text()));

        AiChatResponse response = aiClient.chat(toAiRequest(memberId, character, userMessage));
        if (!AiChatResponse.ANSWER.equals(response.result())) {
            // TODO(S15P31C109-127): 4단계에서 BLOCKED 처리 (stage에 따라 사용자 메시지 차단 또는 답변 미저장)
            throw new BusinessException(ErrorCode.AI_SERVICE_ERROR);
        }
        Message aiMessage = messageRepository.save(
                new Message(conversation.getId(), MessageRole.ASSISTANT, response.answer().text()));

        return new SendMessageResponse(
                request.clientMessageId(),
                ChatMessageResponse.from(userMessage, characterId),
                ChatMessageResponse.from(aiMessage, characterId));
    }

    private AiChatRequest toAiRequest(Long memberId, Character character, Message userMessage) {
        List<AiMessage> history = messageRepository
                .findTop40ByConversationIdAndStatusAndIdLessThanOrderByIdDesc(
                        userMessage.getConversationId(), MessageStatus.NORMAL, userMessage.getId())
                .reversed().stream()   // 최신순으로 가져왔으니 뒤집어서 오래된 순으로
                .map(AiMessage::from)
                .toList();
        return new AiChatRequest(memberId, character.getId(), AiMessage.from(userMessage), history,
                toPersona(character));
    }

    private Persona toPersona(Character character) {
        CharacterGroup group = characterGroupRepository.findById(character.getGroupId())
                .orElseThrow(() -> new BusinessException(ErrorCode.INTERNAL_ERROR));
        String profile = group.getContext() + "\n\n" + character.getPersonaProfile();
        return new Persona(character.getName(), profile, character.getPersonaVersion());
    }
}
