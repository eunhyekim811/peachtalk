package com.peachfive.peachtalk.chat.service;

import com.peachfive.peachtalk.chat.dto.ChatMessageResponse;
import com.peachfive.peachtalk.chat.dto.ChatSessionResponse;
import com.peachfive.peachtalk.chat.entity.Conversation;
import com.peachfive.peachtalk.chat.entity.MessageStatus;
import com.peachfive.peachtalk.chat.repository.ConversationRepository;
import com.peachfive.peachtalk.chat.repository.MessageRepository;
import java.util.Comparator;
import java.util.List;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;

/**
 * 대화 목록. 로그인 회원의 대화방을 최근 대화 순으로 돌려준다.
 * 대화방은 캐릭터 수만큼만 생기므로 페이지로 나누지 않고, 대화방마다 마지막 메시지·안 읽은 수를 따로 조회한다.
 */
@Service
public class ChatListService {

    private final ConversationRepository conversationRepository;
    private final MessageRepository messageRepository;
    private final ChatReadService chatReadService;

    public ChatListService(ConversationRepository conversationRepository,
                           MessageRepository messageRepository,
                           ChatReadService chatReadService) {
        this.conversationRepository = conversationRepository;
        this.messageRepository = messageRepository;
        this.chatReadService = chatReadService;
    }

    public List<ChatSessionResponse> getChats(Long memberId) {
        return conversationRepository.findByMemberId(memberId).stream()
                .map(this::toSession)
                .sorted(Comparator.comparing(ChatSessionResponse::updatedAt).reversed())   // 최근 대화가 위로
                .toList();
    }

    private ChatSessionResponse toSession(Conversation conversation) {
        ChatMessageResponse lastMessage = messageRepository
                .findByConversationIdAndStatusAndIdLessThanOrderByIdDesc(
                        conversation.getId(), MessageStatus.NORMAL, Long.MAX_VALUE, Limit.of(1))
                .stream()
                .findFirst()
                .map(message -> ChatMessageResponse.from(message, conversation.getCharacterId()))
                .orElse(null);
        return new ChatSessionResponse(
                String.valueOf(conversation.getCharacterId()),
                lastMessage,
                chatReadService.countUnread(conversation),
                lastMessage != null ? lastMessage.createdAt() : conversation.getCreatedAt());
    }
}
