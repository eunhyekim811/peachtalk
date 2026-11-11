package com.peachfive.peachtalk.chat.service;

import com.peachfive.peachtalk.chat.dto.ChatMessageResponse;
import com.peachfive.peachtalk.chat.entity.Message;
import com.peachfive.peachtalk.chat.entity.MessageRole;
import com.peachfive.peachtalk.voice.dto.VoiceStateResponse;
import com.peachfive.peachtalk.voice.service.VoiceStateReader;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * 메시지 묶음을 앱 응답으로 바꾼다. AI 답변의 음성 상태(voiceState)를 함께 채운다 (S15P31C109-328).
 * 메시지마다 따로 조회하지 않고, 묶음 안의 AI 답변 ID를 모아 음성 상태를 한 번에 읽는다.
 * 사용자 메시지는 음성이 없으므로 조회하지 않고 none이다.
 */
@Component
public class ChatMessageAssembler {

    private final VoiceStateReader voiceStateReader;

    public ChatMessageAssembler(VoiceStateReader voiceStateReader) {
        this.voiceStateReader = voiceStateReader;
    }

    // 한 대화방(캐릭터 하나)의 메시지 묶음. 순서는 넘긴 그대로
    public List<ChatMessageResponse> toResponses(List<Message> messages, Long characterId) {
        Map<Long, String> voiceStates = voiceStatesOf(messages);
        return messages.stream()
                .map(message -> toResponse(message, characterId, voiceStates))
                .toList();
    }

    // 여러 대화방에 걸친 묶음(대화 목록의 마지막 메시지들)은 상태만 먼저 읽고 toResponse로 하나씩 만든다
    public Map<Long, String> voiceStatesOf(Collection<Message> messages) {
        List<Long> answerIds = messages.stream()
                .filter(message -> message.getRole() == MessageRole.ASSISTANT)
                .map(Message::getId)
                .toList();
        return voiceStateReader.statesOf(answerIds);
    }

    public ChatMessageResponse toResponse(Message message, Long characterId, Map<Long, String> voiceStates) {
        return ChatMessageResponse.from(message, characterId,
                voiceStates.getOrDefault(message.getId(), VoiceStateResponse.NONE));
    }
}
