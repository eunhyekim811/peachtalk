package com.peachfive.peachtalk.user.service;

import org.springframework.stereotype.Service;

// Refresh Token 저장소. 재발급(95)·로그아웃(96)·탈퇴(111)에서 사용한다
// 지금은 저장하지 않는다. 호출하는 쪽(AuthService)은 미리 이 메서드를 부르게 해 둔다
@Service
public class RefreshTokenService {

    // TODO(S15P31C109-95): Redis 호스트 포트 공개 후 아래 주석을 풀어 TTL로 저장한다
    //  키 규칙·다중 기기 허용 여부는 95에서 정한다 (S15P31C109-89 [결정] 항목)
    // private static final String KEY_PREFIX = "refresh:";
    // private final StringRedisTemplate redisTemplate;
    // private final JwtProvider jwtProvider;

    public void save(Long memberId, String refreshToken) {
        // redisTemplate.opsForValue().set(KEY_PREFIX + memberId, refreshToken,
        //         Duration.ofSeconds(jwtProvider.refreshTokenExpiresIn()));
    }
}
