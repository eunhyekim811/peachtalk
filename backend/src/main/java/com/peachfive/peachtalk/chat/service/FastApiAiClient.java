package com.peachfive.peachtalk.chat.service;

import com.peachfive.peachtalk.chat.dto.AiChatRequest;
import com.peachfive.peachtalk.chat.dto.AiChatResponse;
import com.peachfive.peachtalk.common.exception.BusinessException;
import com.peachfive.peachtalk.common.exception.ErrorCode;
import java.net.SocketTimeoutException;
import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

// 실제 FastAPI POST /chat 호출. peachtalk.ai.client=fastapi 일 때 등록된다
@Component
@ConditionalOnProperty(name = "peachtalk.ai.client", havingValue = "fastapi")
public class FastApiAiClient implements AiClient {

    private static final Logger log = LoggerFactory.getLogger(FastApiAiClient.class);

    private final RestClient restClient;

    public FastApiAiClient(@Value("${peachtalk.ai.base-url}") String baseUrl,
                           @Value("${peachtalk.ai.connect-timeout}") Duration connectTimeout,
                           @Value("${peachtalk.ai.read-timeout}") Duration readTimeout) {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(connectTimeout);
        requestFactory.setReadTimeout(readTimeout); // 답변 생성이 이 시간을 넘으면 포기한다
        this.restClient = RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(requestFactory)
                .build();
    }

    @Override
    public AiChatResponse chat(AiChatRequest request) {
        try {
            AiChatResponse response = restClient.post()
                    .uri("/chat")
                    .body(request)
                    .retrieve()   // 4xx·5xx면 예외를 던진다
                    .body(AiChatResponse.class);
            if (response == null || response.result() == null) {
                throw new BusinessException(ErrorCode.AI_SERVICE_ERROR);
            }
            return response;
        } catch (RestClientException e) {
            // 연결 실패, 응답 시간 초과, FastAPI 오류 상태 응답, 본문을 읽지 못함
            log.warn("FastAPI 호출 실패: {}", e.getMessage());
            throw new BusinessException(isTimeout(e) ? ErrorCode.AI_TIMEOUT : ErrorCode.AI_SERVICE_ERROR);
        }
    }

    // 시간 초과는 본문을 읽는 도중에도 나서 다른 예외에 감싸여 올라온다. 원인을 끝까지 따라가 확인한다
    private boolean isTimeout(Throwable e) {
        for (Throwable cause = e; cause != null; cause = cause.getCause()) {
            if (cause instanceof SocketTimeoutException) {
                return true;
            }
        }
        return false;
    }
}
