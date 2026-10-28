package com.peachfive.peachtalk.chat.repository;

import com.peachfive.peachtalk.chat.entity.Message;
import com.peachfive.peachtalk.chat.entity.MessageRole;
import com.peachfive.peachtalk.chat.entity.MessageStatus;
import java.util.List;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MessageRepository extends JpaRepository<Message, Long> {

    // 기준 메시지보다 앞선(id가 작은) 메시지 중 상태가 맞는 것을 최신순으로 limit개.
    // FastAPI에 보낼 대화 이력과 앱의 이력 조회(커서 페이지네이션)에서 함께 쓴다
    List<Message> findByConversationIdAndStatusAndIdLessThanOrderByIdDesc(
            Long conversationId, MessageStatus status, Long beforeMessageId, Limit limit);

    boolean existsByIdAndConversationId(Long id, Long conversationId);

    // 안 읽은 수: 기준 메시지보다 뒤(id가 큰) 메시지 중 역할·상태가 맞는 것의 개수
    long countByConversationIdAndRoleAndStatusAndIdGreaterThan(
            Long conversationId, MessageRole role, MessageStatus status, Long afterMessageId);
}
