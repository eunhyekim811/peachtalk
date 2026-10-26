package com.peachfive.peachtalk.common.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

// Spring 없이 JwtProvider만 직접 만들어 발급·검증 규칙을 확인한다
class JwtProviderTest {

    private static KeyPair keyPair;
    private static KeyPair otherKeyPair;

    private final JwtProvider jwtProvider = provider(keyPair, "peachtalk", 1800);

    @BeforeAll
    static void createKeys() throws Exception {
        keyPair = generateKeyPair();
        otherKeyPair = generateKeyPair();
    }

    private static KeyPair generateKeyPair() throws Exception {
        KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        return generator.generateKeyPair();
    }

    private static JwtProvider provider(KeyPair keys, String issuer, long accessExpiresIn) {
        return new JwtProvider(new JwtProperties(issuer, accessExpiresIn, 1209600, null, null), keys);
    }

    @Test
    void accessToken_roundTrip_keepsMemberIdAndRole() {
        String token = jwtProvider.createAccessToken(101L, "MEMBER");

        LoginMember loginMember = jwtProvider.parseAccessToken(token);

        assertThat(loginMember.memberId()).isEqualTo(101L);
        assertThat(loginMember.role()).isEqualTo("MEMBER");
        assertThat(loginMember.authorities()).extracting("authority").containsExactly("ROLE_MEMBER");
    }

    @Test
    void refreshToken_roundTrip_keepsMemberId() {
        String token = jwtProvider.createRefreshToken(101L);

        assertThat(jwtProvider.parseRefreshToken(token)).isEqualTo(101L);
    }

    @Test
    void refreshToken_usedAsAccessToken_isRejected() {
        String refreshToken = jwtProvider.createRefreshToken(101L);

        assertThatThrownBy(() -> jwtProvider.parseAccessToken(refreshToken))
                .isInstanceOf(JwtException.class);
    }

    @Test
    void accessToken_usedAsRefreshToken_isRejected() {
        String accessToken = jwtProvider.createAccessToken(101L, "MEMBER");

        assertThatThrownBy(() -> jwtProvider.parseRefreshToken(accessToken))
                .isInstanceOf(JwtException.class);
    }

    @Test
    void expiredToken_throwsExpiredJwtException() {
        // 유효기간을 음수로 주면 이미 만료된 토큰이 나온다
        String expired = provider(keyPair, "peachtalk", -60).createAccessToken(101L, "MEMBER");

        assertThatThrownBy(() -> jwtProvider.parseAccessToken(expired))
                .isInstanceOf(ExpiredJwtException.class);
    }

    @Test
    void tokenSignedWithOtherKey_isRejected() {
        // 다른 개인키로 서명한 토큰 = 위조 토큰
        String forged = provider(otherKeyPair, "peachtalk", 1800).createAccessToken(101L, "ADMIN");

        assertThatThrownBy(() -> jwtProvider.parseAccessToken(forged))
                .isInstanceOf(JwtException.class)
                .isNotInstanceOf(ExpiredJwtException.class);
    }

    @Test
    void tokenFromOtherIssuer_isRejected() {
        String otherIssuer = provider(keyPair, "someone-else", 1800).createAccessToken(101L, "MEMBER");

        assertThatThrownBy(() -> jwtProvider.parseAccessToken(otherIssuer))
                .isInstanceOf(JwtException.class);
    }

    @Test
    void malformedToken_isRejected() {
        assertThatThrownBy(() -> jwtProvider.parseAccessToken("not-a-jwt"))
                .isInstanceOf(JwtException.class);
    }
}
