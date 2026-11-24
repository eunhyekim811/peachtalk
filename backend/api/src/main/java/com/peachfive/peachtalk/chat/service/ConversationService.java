package com.peachfive.peachtalk.chat.service;

import com.peachfive.peachtalk.character.entity.Character;
import com.peachfive.peachtalk.chat.entity.Conversation;
import com.peachfive.peachtalk.chat.repository.ConversationRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;

/**
 * 대화방 열기. 대화방을 만드는 곳은 이 클래스 하나뿐이다.
 * 새로 만들 때는 캐릭터의 최초 메시지를 ASSISTANT 메시지로 함께 저장해, 모든 대화방이 최초 메시지로 시작하게 한다.
 */
@Service
public class ConversationService {

    private final ConversationRepository conversationRepository;
    private final ConversationCreator conversationCreator;

    public ConversationService(ConversationRepository conversationRepository,
                               ConversationCreator conversationCreator) {
        this.conversationRepository = conversationRepository;
        this.conversationCreator = conversationCreator;
    }

    // 이미 있으면 그대로 돌려주므로 여러 번 불러도 대화방·최초 메시지가 늘어나지 않는다
    // 같은 대화방을 동시에 열면 둘 다 "없음"으로 보고 저장을 시도한다. 늦은 쪽은 고유 제약
    // (member_id, character_id)에 걸리는데, 그건 먼저 온 요청이 이미 만들었다는 뜻이므로 다시 조회해 같은 대화방을 준다
    // 저장은 ConversationCreator의 트랜잭션이라 실패해도 여기서 다시 조회할 수 있다.
    // 그래서 이 메서드에는 @Transactional을 걸지 않고, 트랜잭션 밖에서 불러야 한다
    // (트랜잭션 안이면 PostgreSQL이 오류 뒤의 조회를 거절해 다시 조회가 실패한다)
    public Conversation open(Long memberId, Character character) {
        return conversationRepository.findByMemberIdAndCharacterId(memberId, character.getId())
                .orElseGet(() -> createOrFindExisting(memberId, character));
    }

    private Conversation createOrFindExisting(Long memberId, Character character) {
        try {
            return conversationCreator.create(memberId, character);
        } catch (DataIntegrityViolationException e) {
            // 대화방 중복이 아닌 다른 제약 위반(없는 회원 등)이면 다시 조회해도 없으므로 원래 오류를 그대로 던진다
            return conversationRepository.findByMemberIdAndCharacterId(memberId, character.getId())
                    .orElseThrow(() -> e);
        }
    }
}
