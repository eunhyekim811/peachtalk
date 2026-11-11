package com.peachfive.peachtalk.character.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;

/**
 * characters 테이블 (V4__create_chat_tables.sql, 공개 필드는 V5에서 추가).
 * 캐릭터 이름·페르소나는 코드에 두지 않고 이 테이블에서 관리한다.
 * personaProfile·personaVersion은 FastAPI 대화 요청에만 쓰고 앱 응답에는 내보내지 않는다. voiceId도 앱에 내보내지 않는다.
 */
@Entity
@Table(name = "characters")
public class Character {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "group_id", nullable = false)
    private Long groupId; // 소속 그룹(character_groups). 연관관계 매핑 없이 ID만 둔다

    @Column(name = "code", nullable = false, length = 50, unique = true)
    private String code;

    @Column(name = "name", nullable = false, length = 100)
    private String name;

    @Column(name = "name_en", nullable = false, length = 100)
    private String nameEn;

    @Column(name = "short_bio", nullable = false, length = 200)
    private String shortBio;

    @Column(name = "bio", nullable = false, columnDefinition = "text")
    private String bio;

    @Column(name = "initial_message", nullable = false, columnDefinition = "text")
    private String initialMessage;

    @Column(name = "channel_preview_text", length = 100)
    private String channelPreviewText;

    @Column(name = "theme_color", nullable = false, length = 7)
    private String themeColor;

    @Column(name = "avatar_bg_color", nullable = false, length = 7)
    private String avatarBgColor;

    @Column(name = "profile_image_url", length = 500)
    private String profileImageUrl;

    @Column(name = "persona_profile", nullable = false, columnDefinition = "text")
    private String personaProfile;

    @Column(name = "persona_version", nullable = false)
    private Integer personaVersion;

    // 음성 ID (V17, S15P31C109-314). FastAPI POST /tts에 그대로 넘긴다. null이면 음성 미지원 캐릭터
    @Column(name = "voice_id", length = 50)
    private String voiceId;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    protected Character() {
        // JPA가 사용하는 기본 생성자
    }

    public Long getId() {
        return id;
    }

    public Long getGroupId() {
        return groupId;
    }

    public String getCode() {
        return code;
    }

    public String getName() {
        return name;
    }

    public String getNameEn() {
        return nameEn;
    }

    public String getShortBio() {
        return shortBio;
    }

    public String getBio() {
        return bio;
    }

    public String getInitialMessage() {
        return initialMessage;
    }

    public String getChannelPreviewText() {
        return channelPreviewText;
    }

    public String getThemeColor() {
        return themeColor;
    }

    public String getAvatarBgColor() {
        return avatarBgColor;
    }

    public String getProfileImageUrl() {
        return profileImageUrl;
    }

    public String getPersonaProfile() {
        return personaProfile;
    }

    public Integer getPersonaVersion() {
        return personaVersion;
    }

    public String getVoiceId() {
        return voiceId;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public OffsetDateTime getUpdatedAt() {
        return updatedAt;
    }
}
