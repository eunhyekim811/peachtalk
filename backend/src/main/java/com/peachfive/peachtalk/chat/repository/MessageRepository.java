package com.peachfive.peachtalk.chat.repository;

import com.peachfive.peachtalk.chat.entity.Message;
import com.peachfive.peachtalk.chat.entity.MessageStatus;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MessageRepository extends JpaRepository<Message, Long> {

    // FastAPI에 보낼 대화 이력: 기준 메시지보다 앞선 메시지 중 상태가 맞는 최근 40개 (최신순)
    List<Message> findTop40ByConversationIdAndStatusAndIdLessThanOrderByIdDesc(
            Long conversationId, MessageStatus status, Long beforeMessageId);
}
