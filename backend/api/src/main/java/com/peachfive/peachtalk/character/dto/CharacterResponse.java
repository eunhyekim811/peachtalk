package com.peachfive.peachtalk.character.dto;

import com.peachfive.peachtalk.character.entity.Character;

/**
 * 앱에 내보내는 캐릭터 공개 정보. 앱 문서 frontend/docs/api/API_INTEGRATION_GUIDE.md 3.2 기준.
 * 페르소나 설정(personaProfile·personaVersion)은 여기 넣지 않는다.
 * id는 앱 공통 규격에 따라 JSON 문자열로 내보낸다.
 */
public record CharacterResponse(
        String id,
        String code,
        String name,
        String englishName,
        String shortBio,
        String bio,
        String initialMessage,
        String channelPreviewText,
        String themeColor,
        String avatarBg,
        String profileImageUrl
) {
    // from(Character character): characters 테이블에서 공개필드만 CharacterResponse에 담고 String 변환까지 함
    public static CharacterResponse from(Character character) {
        return new CharacterResponse(
                String.valueOf(character.getId()), // 앱 쪽에서 ID를 문자열로 다루기 때문에 변환
                character.getCode(),
                character.getName(),
                character.getNameEn(),
                character.getShortBio(),
                character.getBio(),
                character.getInitialMessage(),
                character.getChannelPreviewText(),
                character.getThemeColor(),
                character.getAvatarBgColor(),
                character.getProfileImageUrl()
        );
    }
}
