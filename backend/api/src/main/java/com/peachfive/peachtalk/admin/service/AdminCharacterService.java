package com.peachfive.peachtalk.admin.service;

import com.peachfive.peachtalk.admin.dto.AdminCharacterDetailResponse;
import com.peachfive.peachtalk.admin.dto.AdminCharacterSummaryResponse;
import com.peachfive.peachtalk.admin.dto.AdminCharacterUpdateRequest;
import com.peachfive.peachtalk.character.entity.Character;
import com.peachfive.peachtalk.character.repository.CharacterRepository;
import com.peachfive.peachtalk.common.exception.BusinessException;
import com.peachfive.peachtalk.common.exception.ErrorCode;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

// 관리자 캐릭터 조회·수정 (S15P31C109-339)
// 관리자인지는 여기서 보지 않는다. /api/admin/** 경로에서 SecurityConfig·AdminAccessInterceptor가 먼저 막는다 (329)
@Service
public class AdminCharacterService {

    private final CharacterRepository characterRepository;

    public AdminCharacterService(CharacterRepository characterRepository) {
        this.characterRepository = characterRepository;
    }

    @Transactional(readOnly = true)
    public List<AdminCharacterSummaryResponse> getCharacters() {
        return characterRepository.findAllByOrderByIdAsc().stream()
                .map(AdminCharacterSummaryResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public AdminCharacterDetailResponse getCharacter(Long characterId) {
        return AdminCharacterDetailResponse.from(find(characterId));
    }

    // 보낸 값만 바꾼다. 바뀐 값은 다음 요청부터 쓰인다:
    // 앱 조회(GET /api/characters), 대화 요청의 페르소나(메인 API가 요청마다 DB에서 읽음), 배치 스캔의 N~M
    @Transactional
    public AdminCharacterDetailResponse update(Long characterId, AdminCharacterUpdateRequest request) {
        Character character = find(characterId);

        if (request.name() != null) {
            character.changeName(request.name().strip());
        }
        if (request.nameEn() != null) {
            character.changeNameEn(request.nameEn().strip());
        }
        if (request.shortBio() != null) {
            character.changeShortBio(request.shortBio().strip());
        }
        if (request.bio() != null) {
            character.changeBio(request.bio());
        }
        if (request.initialMessage() != null) {
            character.changeInitialMessage(request.initialMessage());
        }
        if (request.channelPreviewText() != null) {
            character.changeChannelPreviewText(request.channelPreviewText());
        }
        if (request.themeColor() != null) {
            character.changeThemeColor(request.themeColor());
        }
        if (request.avatarBgColor() != null) {
            character.changeAvatarBgColor(request.avatarBgColor());
        }
        if (request.personaProfile() != null) {
            character.changePersonaProfile(request.personaProfile());
        }
        if (request.voiceId() != null) {
            character.changeVoiceId(request.voiceId());
        }
        changeProactiveHours(character, request);

        // 응답의 updatedAt이 새 값이 되도록 여기서 DB에 반영한다 (@PreUpdate는 DB에 쓸 때 실행된다)
        return AdminCharacterDetailResponse.from(characterRepository.saveAndFlush(character));
    }

    // 최소·최대 중 하나만 보내도 저장된 나머지 값과 합쳐 "최대 >= 최소"를 확인한다
    // DB 제약(ck_characters_proactive_hours)도 막지만, 그 전에 400과 이유를 돌려준다
    private void changeProactiveHours(Character character, AdminCharacterUpdateRequest request) {
        if (request.proactiveMinHours() == null && request.proactiveMaxHours() == null) {
            return;
        }
        int minHours = request.proactiveMinHours() != null
                ? request.proactiveMinHours() : character.getProactiveMinHours();
        int maxHours = request.proactiveMaxHours() != null
                ? request.proactiveMaxHours() : character.getProactiveMaxHours();
        if (maxHours < minHours) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "선제발화 최대 간격은 최소 간격보다 작을 수 없습니다.");
        }
        character.changeProactiveHours(minHours, maxHours);
    }

    private Character find(Long characterId) {
        return characterRepository.findById(characterId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));
    }
}
