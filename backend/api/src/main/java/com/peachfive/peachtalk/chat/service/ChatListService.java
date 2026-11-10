package com.peachfive.peachtalk.chat.service;

import com.peachfive.peachtalk.character.entity.Character;
import com.peachfive.peachtalk.character.repository.CharacterRepository;
import com.peachfive.peachtalk.chat.dto.ChatMessageResponse;
import com.peachfive.peachtalk.chat.dto.ChatSessionResponse;
import com.peachfive.peachtalk.chat.entity.Conversation;
import com.peachfive.peachtalk.chat.entity.Message;
import com.peachfive.peachtalk.chat.entity.MessageStatus;
import com.peachfive.peachtalk.chat.repository.ConversationRepository;
import com.peachfive.peachtalk.chat.repository.MessageRepository;
import com.peachfive.peachtalk.common.exception.BusinessException;
import com.peachfive.peachtalk.common.exception.ErrorCode;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;

/**
 * 대화 목록. 로그인 회원의 대화방을 최근 대화 순으로 돌려준다.
 * 대화방은 캐릭터 수만큼만 생기므로 페이지로 나누지 않고, 대화방마다 마지막 메시지·안 읽은 수를 따로 조회한다.
 * 대화방 열기('대화하기')도 목록의 대화방 한 개와 같은 모양으로 돌려주므로 여기서 함께 처리한다.
 */
@Service
public class ChatListService {

    private final CharacterRepository characterRepository;
    private final ConversationRepository conversationRepository;
    private final MessageRepository messageRepository;
    private final ConversationService conversationService;
    private final ChatReadService chatReadService;
    private final ChatMessageAssembler chatMessageAssembler;

    public ChatListService(CharacterRepository characterRepository,
                           ConversationRepository conversationRepository,
                           MessageRepository messageRepository,
                           ConversationService conversationService,
                           ChatReadService chatReadService,
                           ChatMessageAssembler chatMessageAssembler) {
        this.characterRepository = characterRepository;
        this.conversationRepository = conversationRepository;
        this.messageRepository = messageRepository;
        this.conversationService = conversationService;
        this.chatReadService = chatReadService;
        this.chatMessageAssembler = chatMessageAssembler;
    }

    public List<ChatSessionResponse> getChats(Long memberId) {
        return toSessions(conversationRepository.findByMemberId(memberId)).stream()
                .sorted(Comparator.comparing(ChatSessionResponse::updatedAt).reversed())   // 최근 대화가 위로
                .toList();
    }

    // '대화하기': 처음이면 대화방과 캐릭터의 최초 메시지를 만들고, 이미 있으면 그대로 돌려준다 (여러 번 불러도 늘지 않음)
    public ChatSessionResponse open(Long memberId, Long characterId) {
        Character character = characterRepository.findById(characterId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));
        return toSessions(List.of(conversationService.open(memberId, character))).getFirst();
    }

    // 대화방마다 마지막 메시지를 찾은 뒤, 그 메시지들의 음성 상태는 한 번에 읽는다
    private List<ChatSessionResponse> toSessions(List<Conversation> conversations) {
        Map<Long, Message> lastMessages = new HashMap<>();   // 대화방 ID → 마지막 메시지 (없으면 빠짐)
        for (Conversation conversation : conversations) {
            messageRepository.findByConversationIdAndStatusAndIdLessThanOrderByIdDesc(
                            conversation.getId(), MessageStatus.NORMAL, Long.MAX_VALUE, Limit.of(1))
                    .stream()
                    .findFirst()
                    .ifPresent(message -> lastMessages.put(conversation.getId(), message));
        }
        Map<Long, String> voiceStates = chatMessageAssembler.voiceStatesOf(lastMessages.values());
        return conversations.stream()
                .map(conversation -> toSession(conversation, lastMessages.get(conversation.getId()), voiceStates))
                .toList();
    }

    private ChatSessionResponse toSession(Conversation conversation, Message last, Map<Long, String> voiceStates) {
        ChatMessageResponse lastMessage = last == null
                ? null
                : chatMessageAssembler.toResponse(last, conversation.getCharacterId(), voiceStates);
        return new ChatSessionResponse(
                String.valueOf(conversation.getCharacterId()),
                lastMessage,
                chatReadService.countUnread(conversation),
                lastMessage != null ? lastMessage.createdAt() : conversation.getCreatedAt());
    }
}
