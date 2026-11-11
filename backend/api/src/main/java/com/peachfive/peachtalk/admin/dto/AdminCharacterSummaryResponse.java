package com.peachfive.peachtalk.admin.dto;

import com.peachfive.peachtalk.character.entity.Character;
import java.time.OffsetDateTime;

// 관리자 캐릭터 목록의 한 줄 (GET /api/admin/characters, S15P31C109-339)
// 긴 본문(상세 소개·페르소나)은 넣지 않는다. 상세는 AdminCharacterDetailResponse
public record AdminCharacterSummaryResponse(
        Long id,
        String code,
        String name,
        String nameEn,
        String shortBio,
        String voiceId,
        Integer personaVersion,
        Integer proactiveMinHours,
        Integer proactiveMaxHours,
        OffsetDateTime updatedAt) {

    public static AdminCharacterSummaryResponse from(Character character) {
        return new AdminCharacterSummaryResponse(
                character.getId(),
                character.getCode(),
                character.getName(),
                character.getNameEn(),
                character.getShortBio(),
                character.getVoiceId(),
                character.getPersonaVersion(),
                character.getProactiveMinHours(),
                character.getProactiveMaxHours(),
                character.getUpdatedAt());
    }
}
