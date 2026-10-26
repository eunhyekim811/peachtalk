package com.peachfive.peachtalk.chat.repository;

import com.peachfive.peachtalk.chat.entity.Message;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MessageRepository extends JpaRepository<Message, Long> {
}
