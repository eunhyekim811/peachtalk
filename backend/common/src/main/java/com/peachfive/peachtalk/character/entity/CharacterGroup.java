package com.peachfive.peachtalk.character.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * character_groups 테이블 (V5__add_character_groups_and_public_fields.sql).
 * context(그룹 배경)는 FastAPI 대화 요청 때 캐릭터 persona_profile 앞에 붙여 전달한다.
 */
@Entity
@Table(name = "character_groups")
public class CharacterGroup {

    @Id
    private Long id;

    @Column(name = "code", nullable = false, length = 50, unique = true)
    private String code;

    @Column(name = "name", nullable = false, length = 100)
    private String name;

    @Column(name = "context", nullable = false, columnDefinition = "text")
    private String context;

    protected CharacterGroup() {
        // JPA가 사용하는 기본 생성자
    }

    public Long getId() {
        return id;
    }

    public String getCode() {
        return code;
    }

    public String getName() {
        return name;
    }

    public String getContext() {
        return context;
    }
}
