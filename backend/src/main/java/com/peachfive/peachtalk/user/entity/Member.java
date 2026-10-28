package com.peachfive.peachtalk.user.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.OffsetDateTime;

/**
 * members 테이블 (V1__create_member_tables.sql).
 * 이메일·닉네임 중복은 탈퇴하지 않은 회원끼리만 금지한다 (부분 UNIQUE 인덱스).
 */
@Entity
@Table(name = "members")
public class Member {

    // DB 부분 UNIQUE 인덱스 이름. 동시에 같은 이메일·닉네임으로 저장하다 걸린 경우를 409로 바꿀 때 쓴다
    public static final String EMAIL_UNIQUE_INDEX = "ux_members_email_active";
    public static final String NICKNAME_UNIQUE_INDEX = "ux_members_nickname_active";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "email", nullable = false, length = 100)
    private String email;

    @Column(name = "password_hash", nullable = false, length = 100)
    private String passwordHash;

    @Column(name = "nickname", nullable = false, length = 12)
    private String nickname;

    @Column(name = "birthday", nullable = false)
    private LocalDate birthday;

    @Column(name = "status_message", length = 60)
    private String statusMessage;

    @Column(name = "profile_image_key", length = 512)
    private String profileImageKey;

    @Column(name = "background_image_key", length = 512)
    private String backgroundImageKey;

    @Enumerated(EnumType.STRING)
    @Column(name = "role", nullable = false, length = 20)
    private MemberRole role;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private MemberStatus status;

    @Column(name = "withdrawn_at")
    private OffsetDateTime withdrawnAt;

    @Column(name = "withdrawal_reason", length = 200)
    private String withdrawalReason;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    protected Member() {
        // JPA가 사용하는 기본 생성자
    }

    // 회원가입. 비밀번호는 BCrypt로 바꾼 값만 받는다
    public Member(String email, String passwordHash, String nickname,
                  LocalDate birthday, String statusMessage) {
        this.email = email;
        this.passwordHash = passwordHash;
        this.nickname = nickname;
        this.birthday = birthday;
        this.statusMessage = blankToNull(statusMessage);
        this.role = MemberRole.MEMBER;
        this.status = MemberStatus.ACTIVE;
        this.createdAt = OffsetDateTime.now();
        this.updatedAt = this.createdAt;
    }

    // DB에 updated_at 자동 갱신 장치가 없어서 수정될 때마다 직접 바꾼다
    @PreUpdate
    void touchUpdatedAt() {
        this.updatedAt = OffsetDateTime.now();
    }

    // 내 정보 수정. 형식·중복 검사는 호출하는 쪽(MemberService)이 먼저 한다
    public void changeNickname(String nickname) {
        this.nickname = nickname;
    }

    // 빈 문자열·공백이면 상태 메시지를 지운다
    public void changeStatusMessage(String statusMessage) {
        this.statusMessage = blankToNull(statusMessage);
    }

    // 이미지 키(저장소 경로). null이면 이미지 없음 → 앱이 기본 이미지를 보여 준다
    public String getImageKey(MemberImageType type) {
        return switch (type) {
            case PROFILE -> profileImageKey;
            case BACKGROUND -> backgroundImageKey;
        };
    }

    public void changeImageKey(MemberImageType type, String key) {
        switch (type) {
            case PROFILE -> this.profileImageKey = key;
            case BACKGROUND -> this.backgroundImageKey = key;
        }
    }

    public boolean isSuspended() {
        return status == MemberStatus.SUSPENDED;
    }

    // 빈 문자열·공백은 NULL로 저장 (DB 제약 ck_members_status_message)
    private static String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.strip();
    }

    public Long getId() { return id; }
    public String getEmail() { return email; }
    public String getPasswordHash() { return passwordHash; }
    public String getNickname() { return nickname; }
    public LocalDate getBirthday() { return birthday; }
    public String getStatusMessage() { return statusMessage; }
    public String getProfileImageKey() { return profileImageKey; }
    public String getBackgroundImageKey() { return backgroundImageKey; }
    public MemberRole getRole() { return role; }
    public MemberStatus getStatus() { return status; }
    public OffsetDateTime getWithdrawnAt() { return withdrawnAt; }
    public String getWithdrawalReason() { return withdrawalReason; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
}
