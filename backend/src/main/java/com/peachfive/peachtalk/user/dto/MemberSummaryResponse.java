package com.peachfive.peachtalk.user.dto;

import com.peachfive.peachtalk.user.entity.Member;

// 로그인 응답의 member (Notion AUTH-2)
public record MemberSummaryResponse(
        Long memberId,
        String nickname,
        String profileImageUrl,
        String role,
        String planCode) {

    public static MemberSummaryResponse of(Member member, String planCode) {
        // TODO(S15P31C109-93): 이미지 저장소를 붙이면 profileImageKey를 URL로 바꾼다. 지금은 이미지가 없어 null
        return new MemberSummaryResponse(member.getId(), member.getNickname(), null,
                member.getRole().name(), planCode);
    }
}
