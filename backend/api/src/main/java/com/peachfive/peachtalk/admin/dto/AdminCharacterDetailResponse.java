package com.peachfive.peachtalk.admin.dto;

import com.peachfive.peachtalk.character.entity.Character;
import java.time.OffsetDateTime;

// 관리자 캐릭터 상세 (GET·PATCH /api/admin/characters/{id}, S15P31C109-339)
// 앱용 CharacterResponse와 달리 페르소나·음성 ID·선제발화 간격까지 내보낸다. 관리자 API에서만 쓴다
public record AdminCharacterDetailResponse(
        Long id,
        String code,
        String name,
        String nameEn,
        String shortBio,
        String bio,
        String initialMessage,
        String channelPreviewText,
        String themeColor,
        String avatarBgColor,
        String profileImageUrl,
        String personaProfile,
        Integer personaVersion,
        String voiceId,
        Integer proactiveMinHours,
        Integer proactiveMaxHours,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt) {

    public static AdminCharacterDetailResponse from(Character character) {
        return new AdminCharacterDetailResponse(
                character.getId(),
                character.getCode(),
                character.getName(),
                character.getNameEn(),
                character.getShortBio(),
                character.getBio(),
                character.getInitialMessage(),
                character.getChannelPreviewText(),
                character.getThemeColor(),
                character.getAvatarBgColor(),
                character.getProfileImageUrl(),
                character.getPersonaProfile(),
                character.getPersonaVersion(),
                character.getVoiceId(),
                character.getProactiveMinHours(),
                character.getProactiveMaxHours(),
                character.getCreatedAt(),
                character.getUpdatedAt());
    }
}
