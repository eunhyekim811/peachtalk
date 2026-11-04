package com.peachfive.peachtalk.common.storage;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

// 가짜 이미지 저장소: 업로드·삭제·주소 변환
class FakeImageStorageTest {

    private static final String KEY = "members/1/profile-ab12cd34.png";
    private final ImageFile png = ImageFileValidator.validate(ImageFileValidatorTest.PNG);

    @Test
    void upload_thenContains_andDelete_removes() {
        FakeImageStorage storage = new FakeImageStorage("https://cdn.example.com");

        storage.upload(KEY, png);
        assertThat(storage.contains(KEY)).isTrue();

        storage.delete(KEY);
        assertThat(storage.contains(KEY)).isFalse();
    }

    @Test
    void delete_missingKey_isNotAnError() {
        new FakeImageStorage("https://cdn.example.com").delete("members/1/no-such.png");
    }

    @Test
    void toUrl_joinsBaseUrlAndKey_withOrWithoutTrailingSlash() {
        assertThat(new FakeImageStorage("https://cdn.example.com").toUrl(KEY))
                .isEqualTo("https://cdn.example.com/members/1/profile-ab12cd34.png");
        assertThat(new FakeImageStorage("https://cdn.example.com/").toUrl(KEY))
                .isEqualTo("https://cdn.example.com/members/1/profile-ab12cd34.png");
    }

    @Test
    void toUrl_withNullKey_returnsNull() {
        // 이미지가 없는 회원 → null → 앱이 기본 이미지를 보여 준다
        assertThat(new FakeImageStorage("https://cdn.example.com").toUrl(null)).isNull();
    }
}
