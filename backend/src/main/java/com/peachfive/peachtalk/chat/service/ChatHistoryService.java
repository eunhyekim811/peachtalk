package com.peachfive.peachtalk.chat.service;

import com.peachfive.peachtalk.character.repository.CharacterRepository;
import com.peachfive.peachtalk.chat.dto.ChatMessageResponse;
import com.peachfive.peachtalk.chat.dto.MessagePageResponse;
import com.peachfive.peachtalk.chat.entity.Message;
import com.peachfive.peachtalk.chat.entity.MessageStatus;
import com.peachfive.peachtalk.chat.repository.ConversationRepository;
import com.peachfive.peachtalk.chat.repository.MessageRepository;
import com.peachfive.peachtalk.common.exception.BusinessException;
import com.peachfive.peachtalk.common.exception.ErrorCode;
import java.util.List;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;

/**
 * 대화 이력 조회. 대화방은 로그인 회원 × 캐릭터로 찾으므로 다른 회원의 대화방은 조회되지 않는다.
 * 차단된 메시지는 이력에서 뺀다 (앱은 전송 시 MESSAGE_BLOCKED를 받아 말풍선을 지우고 팝업으로 안내).
 */
@Service
public class ChatHistoryService {

    private static final int DEFAULT_LIMIT = 20;
    private static final int MAX_LIMIT = 50;

    private final CharacterRepository characterRepository;
    private final ConversationRepository conversationRepository;
    private final MessageRepository messageRepository;

    public ChatHistoryService(CharacterRepository characterRepository,
                              ConversationRepository conversationRepository,
                              MessageRepository messageRepository) {
        this.characterRepository = characterRepository;
        this.conversationRepository = conversationRepository;
        this.messageRepository = messageRepository;
    }

    // cursor가 없으면 최신 메시지부터, 있으면 그 ID보다 오래된 메시지부터 limit개
    public MessagePageResponse getMessages(Long memberId, Long characterId, Long cursor, Integer limit) {
        if (!characterRepository.existsById(characterId)) {
            throw new BusinessException(ErrorCode.NOT_FOUND);
        }
        int size = limit == null ? DEFAULT_LIMIT : Math.clamp(limit, 1, MAX_LIMIT);
        // 앱쪽에서 limit을 보내줄 수도 있는데, 이상한 값을 줘도 서버에서 막을 수 있는 안전 장치
        // Math.clamp(값, 최소, 최대): 값이 최소~최대 범위를 벗어나면 가장 가까운 경계값으로 맞춰주는 메서드

        // 아직 대화방을 연 적이 없으면 빈 이력 (조회만 하고 대화방을 만들지 않는다)
        return conversationRepository.findByMemberIdAndCharacterId(memberId, characterId)
                .map(conversation -> toPage(conversation.getId(), characterId, cursor, size))
                .orElse(new MessagePageResponse(List.of(), null));
    }

    private MessagePageResponse toPage(Long conversationId, Long characterId, Long cursor, int size) {
        // 한 개 더 가져와서, 남는 게 있으면 더 오래된 페이지가 있다는 뜻
        List<Message> newestFirst = messageRepository.findByConversationIdAndStatusAndIdLessThanOrderByIdDesc(
                conversationId, MessageStatus.NORMAL, cursor == null ? Long.MAX_VALUE : cursor,
                Limit.of(size + 1)); // cursor는 최초에는 null -> MAX_VALUE
        boolean hasMore = newestFirst.size() > size; // limit 보다 더 많이 가져왔다 -> 메시지가 더 있다 (DB에 COUNT 집계 안 하기 위해서 이렇게)
        List<Message> page = hasMore ? newestFirst.subList(0, size) : newestFirst;

        List<ChatMessageResponse> items = page.reversed().stream()   // 오래된 순으로 뒤집기
                .map(message -> ChatMessageResponse.from(message, characterId))
                .toList();
        String nextCursor = hasMore ? items.getFirst().id() : null;   // nextCursor가 null이 되면 더 읽을 메시지가 없음
        return new MessagePageResponse(items, nextCursor);
    }
}
