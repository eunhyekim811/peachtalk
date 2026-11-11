package com.peachfive.peachtalk.character.repository;

import com.peachfive.peachtalk.character.entity.Character;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

// JpaRepository<엔티티, ID 타입>: findById·findAll 같은 기본 조회를 Spring Data가 만들어 준다
public interface CharacterRepository extends JpaRepository<Character, Long> {

    // 메서드 이름을 보고 "id 오름차순 전체 조회" 쿼리를 자동 생성한다
    List<Character> findAllByOrderByIdAsc();

    // 같은 코드의 캐릭터가 이미 있는지 (관리자 등록 때 중복 확인, S15P31C109-357)
    boolean existsByCode(String code);
}
