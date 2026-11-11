package com.peachfive.peachtalk.character.entity;

/** 캐릭터 사진 종류. DB의 character_images.image_type 값과 이름이 같다 (S15P31C109-359) */
public enum CharacterImageType {
    GALLERY,      // 캐릭터 상세 화면 갤러리. sort_order가 가장 앞인 사진이 대표(아바타) 사진
    BACKGROUND    // 캐릭터 프로필 화면 배경. 캐릭터당 1장
}
