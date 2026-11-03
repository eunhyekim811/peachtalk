package com.peachfive.peachtalk.chat.service;

import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

// 답변 생성 중 중복 요청 잠금 (Redis). S15P31C109-215, 설계: backend/docs/chat-duplicate-request.md 1절
//
// 키: chat:lock:{conversationId}   값: 요청의 clientMessageId   TTL: FastAPI 읽기 시간 초과 + 30초
// - SET NX EX: 키가 없을 때만 저장한다. 같은 대화에 두 요청이 동시에 와도 하나만 성공한다
// - TTL이 있어 FastAPI가 응답하지 않거나 서버가 재시작돼도 잠금이 저절로 풀린다
// - 풀 때 값을 확인한다: 내 잠금이 TTL로 먼저 풀리고 다른 요청이 새로 잡았다면 남의 잠금을 지우지 않는다
//   (GET과 DEL 사이에 TTL이 끝나는 아주 짧은 틈은 남지만, 그 경우에도 216의 고유 제약이 이중 저장을 막는다)
// - Redis에 접속하지 못하면 예외가 그대로 올라가 503으로 응답한다 (GlobalExceptionHandler)
@Component
public class ChatReplyLock {

    private static final String KEY_PREFIX = "chat:lock:";
    private static final Duration TTL_MARGIN = Duration.ofSeconds(30);

    private final StringRedisTemplate redisTemplate;
    private final Duration ttl;

    public ChatReplyLock(StringRedisTemplate redisTemplate,
                         @Value("${peachtalk.ai.read-timeout}") Duration aiReadTimeout) {
        this.redisTemplate = redisTemplate;
        this.ttl = aiReadTimeout.plus(TTL_MARGIN);
    }

    // 잠금을 잡으면 true. 이미 다른 요청이 잡고 있으면 false
    public boolean tryLock(Long conversationId, String clientMessageId) {
        return Boolean.TRUE.equals(
                redisTemplate.opsForValue().setIfAbsent(key(conversationId), clientMessageId, ttl));
    }

    // 값이 내 clientMessageId일 때만 지운다
    public void unlock(Long conversationId, String clientMessageId) {
        String key = key(conversationId);
        if (clientMessageId.equals(redisTemplate.opsForValue().get(key))) {
            redisTemplate.delete(key);
        }
    }

    private static String key(Long conversationId) {
        return KEY_PREFIX + conversationId;
    }
}
