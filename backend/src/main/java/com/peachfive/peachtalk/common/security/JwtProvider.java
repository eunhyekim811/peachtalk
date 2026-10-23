package com.peachfive.peachtalk.common.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtBuilder;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.JwtParser;
import io.jsonwebtoken.Jwts;
import java.security.KeyPair;
import java.security.PrivateKey;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;
import org.springframework.stereotype.Component;

// JWT 발급·검증을 한곳에서 맡는다
// 개인키로 서명하고 공개키로 확인한다 (RS256)
@Component
public class JwtProvider {

    private static final String CLAIM_ROLE = "role";
    private static final String CLAIM_TYPE = "type";       // access, refresh 구분
    private static final String TYPE_ACCESS = "access";
    private static final String TYPE_REFRESH = "refresh";

    private final JwtProperties properties;
    private final PrivateKey privateKey;
    private final JwtParser parser;

    public JwtProvider(JwtProperties properties, KeyPair jwtKeyPair) {
        this.properties = properties;
        this.privateKey = jwtKeyPair.getPrivate();
        // 검증 규칙: 공개키로 서명 확인 + 발급자가 우리 서버인지 확인 (만료는 자동으로 검사)
        this.parser = Jwts.parser()
                .verifyWith(jwtKeyPair.getPublic())
                .requireIssuer(properties.issuer())
                .build();
    }

    public String createAccessToken(Long memberId, String role) {
        return baseBuilder(memberId, properties.accessTokenExpiresIn())
                .claim(CLAIM_TYPE, TYPE_ACCESS)
                .claim(CLAIM_ROLE, role)
                .compact();
    }

    public String createRefreshToken(Long memberId) {
        return baseBuilder(memberId, properties.refreshTokenExpiresIn())
                .claim(CLAIM_TYPE, TYPE_REFRESH)
                .compact();
    }

    // 만료면 ExpiredJwtException, 위조·형식 오류·종류가 다르면 JwtException
    public LoginMember parseAccessToken(String token) {
        Claims claims = parseAndCheckType(token, TYPE_ACCESS);
        return new LoginMember(Long.valueOf(claims.getSubject()), claims.get(CLAIM_ROLE, String.class));
    }

    // 토큰 재발급에서 사용. 예외는 parseAccessToken과 같다
    public Long parseRefreshToken(String token) {
        return Long.valueOf(parseAndCheckType(token, TYPE_REFRESH).getSubject());
    }

    public long accessTokenExpiresIn() {
        return properties.accessTokenExpiresIn();
    }

    public long refreshTokenExpiresIn() {
        return properties.refreshTokenExpiresIn();
    }

    // Refresh Token을 Access 자리에 넣는 식의 오용을 막는다
    private Claims parseAndCheckType(String token, String expectedType) {
        Claims claims = parser.parseSignedClaims(token).getPayload();
        if (!expectedType.equals(claims.get(CLAIM_TYPE, String.class))) {
            throw new JwtException("토큰 종류가 맞지 않습니다: " + expectedType);
        }
        return claims;
    }

    // 모든 토큰 공통: 발급자, 회원 ID(sub), 고유 ID(jti), 발급·만료 시각, RS256 서명
    private JwtBuilder baseBuilder(Long memberId, long expiresInSeconds) {
        Instant now = Instant.now();
        return Jwts.builder()
                .issuer(properties.issuer())
                .subject(String.valueOf(memberId))
                .id(UUID.randomUUID().toString())
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusSeconds(expiresInSeconds)))
                .signWith(privateKey, Jwts.SIG.RS256);
    }
}
