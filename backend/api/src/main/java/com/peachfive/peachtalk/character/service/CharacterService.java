package com.peachfive.peachtalk.character.service;

import com.peachfive.peachtalk.character.dto.CharacterResponse;
import com.peachfive.peachtalk.character.dto.GalleryImageResponse;
import com.peachfive.peachtalk.character.entity.Character;
import com.peachfive.peachtalk.character.entity.CharacterImage;
import com.peachfive.peachtalk.character.repository.CharacterImageRepository;
import com.peachfive.peachtalk.character.repository.CharacterRepository;
import com.peachfive.peachtalk.common.exception.BusinessException;
import com.peachfive.peachtalk.common.exception.ErrorCode;
import com.peachfive.peachtalk.common.storage.ImageStorage;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true) // 조회만 하는 서비스. 읽기 전용 트랜잭션으로 묶는다
public class CharacterService {

    private final CharacterRepository characterRepository;
    private final CharacterImageRepository characterImageRepository;
    private final ImageStorage imageStorage;

    public CharacterService(CharacterRepository characterRepository,
                            CharacterImageRepository characterImageRepository,
                            ImageStorage imageStorage) {
        this.characterRepository = characterRepository;
        this.characterImageRepository = characterImageRepository;
        this.imageStorage = imageStorage;
    }

    // 숨긴 캐릭터는 빼고 공개 캐릭터만 돌려준다 (S15P31C109-404)
    public List<CharacterResponse> getCharacters() {
        List<Character> characters = characterRepository.findAllByHiddenAtIsNullOrderByIdAsc();
        if (characters.isEmpty()) {
            return List.of();
        }

        // 모든 캐릭터의 사진을 쿼리 한 번으로 읽어 캐릭터별로 나눈다 (캐릭터마다 따로 조회하지 않는다)
        // groupingBy는 읽은 순서(sort_order, id)를 그대로 유지한다
        List<Long> characterIds = characters.stream().map(Character::getId).toList();
        Map<Long, List<CharacterImage>> imagesByCharacter = characterImageRepository
                .findByCharacterIdInOrderBySortOrderAscIdAsc(characterIds)
                .stream()
                .collect(Collectors.groupingBy(CharacterImage::getCharacterId));

        return characters.stream()
                .map(character -> toResponse(character, imagesByCharacter.getOrDefault(character.getId(), List.of())))
                .toList();
    }

    // 숨긴 캐릭터는 없는 캐릭터처럼 404 (S15P31C109-404)
    public CharacterResponse getCharacter(Long characterId) {
        Character character = characterRepository.findById(characterId) // 단건 조회는 Optional<Character> 반환
                .filter(found -> !found.isHidden())
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND)); // 빈 Optional이면 404
        return toResponse(character, characterImageRepository.findByCharacterIdOrderBySortOrderAscIdAsc(characterId));
    }

    // 사진(정렬된 것)을 갤러리·배경으로 나누고 주소(이미지 조회 API)로 바꿔 응답을 만든다
    private CharacterResponse toResponse(Character character, List<CharacterImage> images) {
        List<GalleryImageResponse> galleryImages = images.stream()
                .filter(CharacterImage::isGallery)
                .map(image -> new GalleryImageResponse(
                        String.valueOf(image.getId()),
                        imageStorage.toUrl(image.getImageKey()),
                        image.getSortOrder()))
                .toList();
        // 배경은 캐릭터당 1장 (DB 부분 고유 인덱스 ux_character_images_background)
        String backgroundImageUrl = images.stream()
                .filter(CharacterImage::isBackground)
                .findFirst()
                .map(image -> imageStorage.toUrl(image.getImageKey()))
                .orElse(null);
        return CharacterResponse.from(character, galleryImages, backgroundImageUrl);
    }
}
