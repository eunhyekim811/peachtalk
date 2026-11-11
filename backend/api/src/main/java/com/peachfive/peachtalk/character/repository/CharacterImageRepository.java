package com.peachfive.peachtalk.character.repository;

import com.peachfive.peachtalk.character.entity.CharacterImage;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

// 캐릭터 사진 (S15P31C109-359). 갤러리·배경을 한 번에 읽고, 종류 구분은 서비스가 한다
// 정렬은 sort_order, 같으면 id (먼저 올린 사진이 앞). 배경은 캐릭터당 1장이라 정렬과 상관없다
public interface CharacterImageRepository extends JpaRepository<CharacterImage, Long> {

    // 캐릭터 상세 조회: 그 캐릭터의 사진 전부
    List<CharacterImage> findByCharacterIdOrderBySortOrderAscIdAsc(Long characterId);

    // 캐릭터 목록 조회: 여러 캐릭터의 사진을 쿼리 한 번으로 (캐릭터마다 따로 조회하지 않는다)
    List<CharacterImage> findByCharacterIdInOrderBySortOrderAscIdAsc(Collection<Long> characterIds);

    // 이미지 조회 API의 권한 규칙: 지금 등록돼 있는 키인지 (지운 사진의 키는 false → 404)
    boolean existsByImageKey(String imageKey);
}
