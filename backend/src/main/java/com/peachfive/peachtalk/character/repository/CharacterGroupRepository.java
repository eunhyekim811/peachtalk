package com.peachfive.peachtalk.character.repository;

import com.peachfive.peachtalk.character.entity.CharacterGroup;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CharacterGroupRepository extends JpaRepository<CharacterGroup, Long> {
}
