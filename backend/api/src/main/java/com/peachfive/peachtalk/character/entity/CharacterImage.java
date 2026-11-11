package com.peachfive.peachtalk.character.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;

/**
 * character_images 테이블 (V19__create_character_images.sql, S15P31C109-359).
 * 비공개 S3에 둔 캐릭터 사진의 키를 저장한다. 앱에는 ImageStorage.toUrl(키) 주소(이미지 조회 API)로 내보낸다.
 *
 * 배치 서버는 이 테이블을 쓰지 않아서 공유 모듈(common)이 아니라 api 모듈에 둔다. Character와 연관관계 매핑 없이 ID만 둔다.
 * 지금은 조회용이다. 등록·삭제·순서 변경은 관리자 API를 만들 때 추가한다.
 */
@Entity
@Table(name = "character_images")
public class CharacterImage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "character_id", nullable = false)
    private Long characterId;

    @Enumerated(EnumType.STRING)
    @Column(name = "image_type", nullable = false, length = 20)
    private CharacterImageType imageType;

    @Column(name = "image_key", nullable = false, length = 500, unique = true)
    private String imageKey;   // S3 키. 예) characters/3/gallery/7f3a9c2e.png

    @Column(name = "sort_order", nullable = false)
    private Integer sortOrder;   // 갤러리 보여 줄 순서(0부터). 같으면 id 순. 배경은 0

    // DB 기본값 now()가 채운다
    @Column(name = "created_at", nullable = false, insertable = false, updatable = false)
    private OffsetDateTime createdAt;

    protected CharacterImage() {
        // JPA가 사용하는 기본 생성자
    }

    public boolean isGallery() {
        return imageType == CharacterImageType.GALLERY;
    }

    public boolean isBackground() {
        return imageType == CharacterImageType.BACKGROUND;
    }

    public Long getId() { return id; }
    public Long getCharacterId() { return characterId; }
    public CharacterImageType getImageType() { return imageType; }
    public String getImageKey() { return imageKey; }
    public Integer getSortOrder() { return sortOrder; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
}
