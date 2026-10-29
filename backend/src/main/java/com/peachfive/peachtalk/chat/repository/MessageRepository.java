package com.peachfive.peachtalk.chat.repository;

import com.peachfive.peachtalk.chat.entity.Message;
import com.peachfive.peachtalk.chat.entity.MessageRole;
import com.peachfive.peachtalk.chat.entity.MessageStatus;
import java.util.List;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface MessageRepository extends JpaRepository<Message, Long> {

    // 기준 메시지보다 앞선(id가 작은) 메시지 중 상태가 맞는 것을 최신순으로 limit개.
    // FastAPI에 보낼 대화 이력과 앱의 이력 조회(커서 페이지네이션)에서 함께 쓴다
    List<Message> findByConversationIdAndStatusAndIdLessThanOrderByIdDesc(
            Long conversationId, MessageStatus status, Long beforeMessageId, Limit limit);

    // 기준 메시지보다 뒤(id가 큰) 메시지 중 상태가 맞는 것을 오래된 순으로 limit개.
    // 검색 결과 주변 대화(context)와 이력 조회의 after(더 최신 메시지 이어 불러오기)에서 쓴다
    List<Message> findByConversationIdAndStatusAndIdGreaterThanOrderByIdAsc(
            Long conversationId, MessageStatus status, Long afterMessageId, Limit limit);

    // 대화 검색: 본문에 keyword가 들어간 정상 메시지를 cursor보다 오래된 것부터 최신순으로 limit개.
    // ILIKE는 대소문자를 무시하는 PostgreSQL 부분 일치. keyword의 %·_는 호출하는 쪽에서 \로 이스케이프해 넘긴다
    // (PostgreSQL LIKE의 기본 이스케이프 문자가 \)
    @Query(value = """
            SELECT * FROM messages
            WHERE conversation_id = :conversationId
              AND status = 'NORMAL'
              AND text ILIKE '%' || :keyword || '%'
              AND id < :cursor
            ORDER BY id DESC
            LIMIT :limit
            """, nativeQuery = true)
    List<Message> searchByText(Long conversationId, String keyword, Long cursor, int limit);

    boolean existsByIdAndConversationId(Long id, Long conversationId);

    // 안 읽은 수: 기준 메시지보다 뒤(id가 큰) 메시지 중 역할·상태가 맞는 것의 개수
    long countByConversationIdAndRoleAndStatusAndIdGreaterThan(
            Long conversationId, MessageRole role, MessageStatus status, Long afterMessageId);
}
