package com.peachfive.peachtalk.chat.service;

import com.peachfive.peachtalk.character.entity.Character;
import com.peachfive.peachtalk.chat.entity.Conversation;
import com.peachfive.peachtalk.chat.entity.Message;
import com.peachfive.peachtalk.chat.entity.MessageRole;
import com.peachfive.peachtalk.chat.repository.ConversationRepository;
import com.peachfive.peachtalk.chat.repository.MessageRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * 대화방 + 캐릭터의 최초 메시지를 한 트랜잭션으로 저장한다. {@link ConversationService#open}만 부른다.
 * 동시에 같은 대화방을 만들다 고유 제약에 걸리면 이 트랜잭션만 롤백되고, 부른 쪽이 다시 조회할 수 있어야 하므로
 * 별도 클래스로 둔다(같은 클래스 안에서 부르면 프록시를 거치지 않아 @Transactional이 적용되지 않음).
 * open을 부르는 쪽(ChatService·ChatListService)에는 트랜잭션이 없어 여기서 새 트랜잭션이 시작된다.
 * REQUIRES_NEW는 쓰지 않는다: 테스트의 @Transactional(롤백) 안에서는 테스트가 만든 회원이 새 트랜잭션에 보이지 않는다.
 */
@Component
class ConversationCreator {

    private final ConversationRepository conversationRepository;
    private final MessageRepository messageRepository;

    ConversationCreator(ConversationRepository conversationRepository, MessageRepository messageRepository) {
        this.conversationRepository = conversationRepository;
        this.messageRepository = messageRepository;
    }

    @Transactional
    public Conversation create(Long memberId, Character character) {
        Conversation conversation = conversationRepository.save(new Conversation(memberId, character.getId()));
        messageRepository.save(new Message(conversation.getId(), MessageRole.ASSISTANT, character.getInitialMessage()));
        return conversation;
    }
}
