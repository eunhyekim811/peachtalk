package com.peachfive.peachtalk.chat.controller;

import com.peachfive.peachtalk.chat.dto.MessagePageResponse;
import com.peachfive.peachtalk.chat.dto.SendMessageRequest;
import com.peachfive.peachtalk.chat.dto.SendMessageResponse;
import com.peachfive.peachtalk.chat.service.ChatHistoryService;
import com.peachfive.peachtalk.chat.service.ChatService;
import com.peachfive.peachtalk.common.exception.BusinessException;
import com.peachfive.peachtalk.common.exception.ErrorCode;
import com.peachfive.peachtalk.common.security.LoginMember;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * 채팅. POST /api/chats/{characterId}/messages (전송), GET /api/chats/{characterId}/messages (이력)
 */
@RestController
@RequestMapping("/chats")
public class ChatController {

    private final ChatService chatService;
    private final ChatHistoryService chatHistoryService;
    // TODO(S15P31C109-91): 회원가입 병합 후 삭제. 토큰 없이 부를 때 쓸 로컬 테스트용 회원 ID
    private final Long testMemberId;

    public ChatController(ChatService chatService, ChatHistoryService chatHistoryService,
                          @Value("${peachtalk.chat.test-member-id:#{null}}") Long testMemberId) {
        this.chatService = chatService;
        this.chatHistoryService = chatHistoryService;
        this.testMemberId = testMemberId;
    }

    @PostMapping("/{characterId}/messages")
    public SendMessageResponse sendMessage(@AuthenticationPrincipal LoginMember loginMember,
                                           @PathVariable Long characterId,
                                           @Valid @RequestBody SendMessageRequest request) {
        return chatService.sendMessage(resolveMemberId(loginMember), characterId, request);
    }

    @GetMapping("/{characterId}/messages")
    public MessagePageResponse getMessages(@AuthenticationPrincipal LoginMember loginMember,
                                           @PathVariable Long characterId,
                                           @RequestParam(required = false) Long cursor,
                                           @RequestParam(required = false) Integer limit) {
        return chatHistoryService.getMessages(resolveMemberId(loginMember), characterId, cursor, limit);
    }

    private Long resolveMemberId(LoginMember loginMember) {
        if (loginMember != null) {
            return loginMember.memberId();
        }
        if (testMemberId != null) {
            return testMemberId;
        }
        throw new BusinessException(ErrorCode.UNAUTHORIZED);
    }
}
