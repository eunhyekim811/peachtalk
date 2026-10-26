package com.peachfive.peachtalk.user.service;

import com.peachfive.peachtalk.common.exception.BusinessException;
import com.peachfive.peachtalk.common.exception.ErrorCode;
import com.peachfive.peachtalk.common.security.JwtProvider;
import com.peachfive.peachtalk.subscription.service.SubscriptionService;
import com.peachfive.peachtalk.user.dto.LoginRequest;
import com.peachfive.peachtalk.user.dto.LoginResponse;
import com.peachfive.peachtalk.user.dto.MemberSummaryResponse;
import com.peachfive.peachtalk.user.dto.TokenResponse;
import com.peachfive.peachtalk.user.entity.Member;
import com.peachfive.peachtalk.user.entity.MemberStatus;
import com.peachfive.peachtalk.user.repository.MemberRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

// 로그인·토큰 발급. 회원가입(91)·재발급(95)·로그아웃(96)도 여기에 추가한다
@Service
public class AuthService {

    private final MemberRepository memberRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtProvider jwtProvider;
    private final RefreshTokenService refreshTokenService;
    private final SubscriptionService subscriptionService;

    public AuthService(MemberRepository memberRepository, PasswordEncoder passwordEncoder,
                       JwtProvider jwtProvider, RefreshTokenService refreshTokenService,
                       SubscriptionService subscriptionService) {
        this.memberRepository = memberRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtProvider = jwtProvider;
        this.refreshTokenService = refreshTokenService;
        this.subscriptionService = subscriptionService;
    }

    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest request) {
        // 이메일이 없을 때와 비밀번호가 틀릴 때 같은 오류로 응답해 계정 존재 여부를 드러내지 않는다
        Member member = memberRepository
                .findByEmailIgnoreCaseAndStatusNot(request.email(), MemberStatus.WITHDRAWN)
                .orElseThrow(() -> new BusinessException(ErrorCode.INVALID_CREDENTIALS));
        if (!passwordEncoder.matches(request.password(), member.getPasswordHash())) {
            throw new BusinessException(ErrorCode.INVALID_CREDENTIALS);
        }
        // 비밀번호가 맞은 뒤에만 정지 여부를 알려 준다
        if (member.isSuspended()) {
            throw new BusinessException(ErrorCode.MEMBER_SUSPENDED);
        }

        TokenResponse tokens = issueTokens(member);
        String planCode = subscriptionService.getCurrentPlanCode(member.getId());
        return new LoginResponse(MemberSummaryResponse.of(member, planCode), tokens);
    }

    // Access·Refresh Token을 발급하고 Refresh는 저장한다. 회원가입(91)에서도 같은 방식으로 쓴다
    TokenResponse issueTokens(Member member) {
        String accessToken = jwtProvider.createAccessToken(member.getId(), member.getRole().name());
        String refreshToken = jwtProvider.createRefreshToken(member.getId());
        refreshTokenService.save(member.getId(), refreshToken);
        return TokenResponse.bearer(accessToken, refreshToken,
                jwtProvider.accessTokenExpiresIn(), jwtProvider.refreshTokenExpiresIn());
    }
}
