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
import com.peachfive.peachtalk.chat.entity.MessageEmotion;
import com.peachfive.peachtalk.chat.entity.MessageRole;
import com.peachfive.peachtalk.chat.entity.MessageStatus;
import com.peachfive.peachtalk.chat.repository.MessageRepository;
import com.peachfive.peachtalk.common.exception.BusinessException;
import com.peachfive.peachtalk.common.exception.ErrorCode;
import com.peachfive.peachtalk.user.entity.Member;
import com.peachfive.peachtalk.user.repository.MemberRepository;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;

/**
 * 메시지 전송. 채팅 흐름 그림(docs/architecture/chat-flow_latest.png)의 메인 API 단계를 따른다.
 * FastAPI 호출이 DB 트랜잭션을 붙잡지 않도록 메서드 전체에는 @Transactional을 걸지 않는다.
 * 저장은 각각 바로 커밋되므로, FastAPI가 실패해도 사용자 메시지는 남는다.
 */
@Service
public class ChatService {

    // FastAPI에 보낼 대화 이력 개수: 최근 20턴(메시지 40개). S15P31C109-118 계약
    private static final int AI_HISTORY_LIMIT = 40;

    private final CharacterRepository characterRepository;
    private final CharacterGroupRepository characterGroupRepository;
    private final MessageRepository messageRepository;
    private final MemberRepository memberRepository;
    private final ConversationService conversationService;
    private final ChatReadService chatReadService;
    private final ChatReplyLock chatReplyLock;
    private final AiClient aiClient;

    public ChatService(CharacterRepository characterRepository, CharacterGroupRepository characterGroupRepository,
                       MessageRepository messageRepository, MemberRepository memberRepository,
                       ConversationService conversationService, ChatReadService chatReadService,
                       ChatReplyLock chatReplyLock, AiClient aiClient) {
        this.characterRepository = characterRepository;
        this.characterGroupRepository = characterGroupRepository;
        this.messageRepository = messageRepository;
        this.memberRepository = memberRepository;
        this.conversationService = conversationService;
        this.chatReadService = chatReadService;
        this.chatReplyLock = chatReplyLock;
        this.aiClient = aiClient;
    }

    public SendMessageResponse sendMessage(Long memberId, Long characterId, SendMessageRequest request) {
        Character character = characterRepository.findById(characterId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));
        Conversation conversation = conversationService.open(memberId, character);

        // 답변 생성 중이면 저장도 FastAPI 호출도 하지 않고 409 (S15P31C109-215)
        if (!chatReplyLock.tryLock(conversation.getId(), request.clientMessageId())) {
            throw new BusinessException(ErrorCode.CHAT_REPLY_IN_PROGRESS);
        }
        try {
            return reply(memberId, character, conversation, request);
        } finally {
            // 정상·차단·오류 모두 바로 풀어 다음 메시지를 보낼 수 있게 한다
            chatReplyLock.unlock(conversation.getId(), request.clientMessageId());
        }
    }

    private SendMessageResponse reply(Long memberId, Character character, Conversation conversation,
                                      SendMessageRequest request) {
        // 같은 clientMessageId로 다시 온 요청(재시도)은 저장된 상태를 보고 처리한다 (S15P31C109-216)
        Optional<Message> retried = messageRepository
                .findByConversationIdAndClientMessageId(conversation.getId(), request.clientMessageId());
        if (retried.isPresent()) {
            return retry(memberId, character, conversation, retried.get(), request.clientMessageId());
        }
        Message userMessage = messageRepository.save(
                Message.user(conversation.getId(), request.text(), request.clientMessageId()));
        return answer(memberId, character, conversation, userMessage, request.clientMessageId());
    }

    // 재시도 처리 (설계 문서 2절 표). 사용자 메시지는 다시 저장하지 않는다
    // - 차단된 메시지: 다시 검사하지 않고 저장된 차단 결과로 응답
    // - 바로 뒤에 AI 답변이 있음: FastAPI를 부르지 않고 저장된 두 메시지로 응답 (처음 성공했을 때와 같은 본문)
    // - 답변 없음(지난번 시간 초과·오류): 같은 메시지 ID로 FastAPI만 다시 호출. ID가 같아야 기억 작업이 중복되지 않는다
    private SendMessageResponse retry(Long memberId, Character character, Conversation conversation,
                                      Message userMessage, String clientMessageId) {
        if (userMessage.getStatus() == MessageStatus.BLOCKED) {
            throw new BusinessException(ErrorCode.MESSAGE_BLOCKED);
        }
        Optional<Message> next = messageRepository
                .findFirstByConversationIdAndIdGreaterThanOrderByIdAsc(conversation.getId(), userMessage.getId());
        if (next.isPresent() && next.get().getRole() == MessageRole.ASSISTANT) {
            return toResponse(clientMessageId, character.getId(), userMessage, next.get());
        }
        return answer(memberId, character, conversation, userMessage, clientMessageId);
    }

    // FastAPI에 답변을 요청하고 결과를 저장한다
    private SendMessageResponse answer(Long memberId, Character character, Conversation conversation,
                                       Message userMessage, String clientMessageId) {
        AiChatResponse response = aiClient.chat(toAiRequest(memberId, character, userMessage));
        if (AiChatResponse.BLOCKED.equals(response.result())) {
            handleBlocked(response.blocked(), userMessage);
        }
        if (!AiChatResponse.ANSWER.equals(response.result())) {
            throw new BusinessException(ErrorCode.AI_SERVICE_ERROR);
        }
        Message aiMessage = messageRepository.save(new Message(conversation.getId(), MessageRole.ASSISTANT,
                response.answer().text(), MessageEmotion.from(response.answer().emotion())));
        chatReadService.markReadUpTo(conversation.getId(), aiMessage.getId()); // 정상 응답 받고 ai 메시지 저장했으면 그 메시지는 읽음 처리

        return toResponse(clientMessageId, character.getId(), userMessage, aiMessage);
    }

    private static SendMessageResponse toResponse(String clientMessageId, Long characterId,
                                                  Message userMessage, Message aiMessage) {
        return new SendMessageResponse(
                clientMessageId,
                ChatMessageResponse.from(userMessage, characterId),
                ChatMessageResponse.from(aiMessage, characterId));
    }

    // INPUT: 사용자 메시지를 차단 상태로 바꾼다 (이후 대화 이력에서 빠진다)
    // OUTPUT: 사용자 메시지는 그대로 두고 AI 답변만 저장하지 않는다
    // blocked.message는 관리자용 설명이라 앱에 보내지 않는다
    private void handleBlocked(AiChatResponse.Blocked blocked, Message userMessage) {
        if (blocked != null && "INPUT".equals(blocked.stage())) {
            userMessage.block();
            messageRepository.save(userMessage);
            throw new BusinessException(ErrorCode.MESSAGE_BLOCKED);
        }
        throw new BusinessException(ErrorCode.AI_REPLY_BLOCKED);
    }

    private AiChatRequest toAiRequest(Long memberId, Character character, Message userMessage) {
        List<AiMessage> history = messageRepository
                .findByConversationIdAndStatusAndIdLessThanOrderByIdDesc(
                        userMessage.getConversationId(), MessageStatus.NORMAL, userMessage.getId(),
                        Limit.of(AI_HISTORY_LIMIT))
                .reversed().stream()   // 최신순으로 가져왔으니 뒤집어서 오래된 순으로
                .map(AiMessage::from)
                .toList();
        return new AiChatRequest(memberId, character.getId(), AiMessage.from(userMessage), history,
                toPersona(character, memberId));
    }

    // profile = 그룹 세계관(context) + 캐릭터 프로필 + 대화 상대(사용자 닉네임)
    // FastAPI는 profile을 프롬프트에 그대로 넣으므로, 계약(118)을 바꾸지 않고 사용자 정보를 단락으로 붙인다 (272)
    private Persona toPersona(Character character, Long memberId) {
        CharacterGroup group = characterGroupRepository.findById(character.getGroupId())
                .orElseThrow(() -> new BusinessException(ErrorCode.INTERNAL_ERROR));
        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new BusinessException(ErrorCode.INTERNAL_ERROR));
        String profile = group.getContext() + "\n\n" + character.getPersonaProfile()
                + "\n\n[대화 상대]\n닉네임: " + member.getNickname();
        return new Persona(character.getName(), profile, character.getPersonaVersion());
    }
}
