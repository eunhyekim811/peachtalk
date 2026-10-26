package com.peachfive.peachtalk.character.service;

import com.peachfive.peachtalk.character.dto.CharacterResponse;
import com.peachfive.peachtalk.character.repository.CharacterRepository;
import com.peachfive.peachtalk.common.exception.BusinessException;
import com.peachfive.peachtalk.common.exception.ErrorCode;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true) // 조회만 하는 서비스. 읽기 전용 트랜잭션으로 묶는다
public class CharacterService {

    private final CharacterRepository characterRepository;
    
    public CharacterService(CharacterRepository characterRepository) {
        this.characterRepository = characterRepository;
    }

    public List<CharacterResponse> getCharacters() {
        return characterRepository.findAllByOrderByIdAsc() // List<Character> 반환
                .stream()                                  // Stream<Character>로 변환
                .map(CharacterResponse::from)              // Stream<CharacterResponse>로 변환
                .toList();                                 // List<CharacterResponse> 로 변환
    }

    public CharacterResponse getCharacter(Long characterId) {
        return characterRepository.findById(characterId)   // 단건 조회는 Optional<Character> 반환 : null을 직접 다루면 위험해서 없으면 빈 Optional<>을 준다.
                .map(CharacterResponse::from)              // Optional은 자체적으로 map을 갖고 있음
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND)); // orElseThrow() : 빈 Optional 받으면 예외 생성해서 던짐
    }
}
