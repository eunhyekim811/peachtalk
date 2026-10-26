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
        return characterRepository.findAllByOrderByIdAsc().stream()
                .map(CharacterResponse::from)
                .toList();
    }

    public CharacterResponse getCharacter(Long characterId) {
        return characterRepository.findById(characterId)
                .map(CharacterResponse::from)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));
    }
}
