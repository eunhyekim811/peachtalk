package com.peachfive.peachtalk.user.controller;

import com.peachfive.peachtalk.common.security.LoginMember;
import com.peachfive.peachtalk.user.dto.LoginRequest;
import com.peachfive.peachtalk.user.dto.LoginResponse;
import com.peachfive.peachtalk.user.dto.LogoutRequest;
import com.peachfive.peachtalk.user.dto.ReissueRequest;
import com.peachfive.peachtalk.user.dto.SignupRequest;
import com.peachfive.peachtalk.user.dto.SignupResponse;
import com.peachfive.peachtalk.user.dto.TokenResponse;
import com.peachfive.peachtalk.user.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

// /api/auth/* (context-path /api). 주소는 SecurityConfig의 공개 주소 목록과 맞춘다
@RestController
@RequestMapping("/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    // AUTH-1 회원가입. multipart/form-data: request(JSON 파트, Content-Type: application/json) + 이미지 파트(선택)
    @PostMapping(value = "/signup", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<SignupResponse> signup(
            @Valid @RequestPart("request") SignupRequest request,
            @RequestPart(value = "profileImage", required = false) MultipartFile profileImage,
            @RequestPart(value = "backgroundImage", required = false) MultipartFile backgroundImage) {
        // TODO(S15P31C109-93): 이미지 저장소를 붙이면 profileImage·backgroundImage를 저장한다. 지금은 받기만 한다
        return ResponseEntity.ok(authService.signup(request));
    }

    // AUTH-2 로그인
    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest request) {
        return ResponseEntity.ok(authService.login(request));
    }

    // AUTH-3 토큰 재발급. 로그인 없이 호출 (Access Token이 만료된 상태에서 부르므로)
    // 응답의 refreshToken도 새것이다 (회전). 앱은 둘 다 바꿔 저장해야 한다
    @PostMapping("/reissue")
    public ResponseEntity<TokenResponse> reissue(@Valid @RequestBody ReissueRequest request) {
        return ResponseEntity.ok(authService.reissue(request));
    }

    // AUTH-4 로그아웃. 로그인 필요 (SecurityConfig 공개 주소에 없음 → Access Token이 없거나 만료면 401)
    // 이 기기의 Refresh Token만 지우고 204. 앱은 응답과 상관없이 저장해 둔 토큰을 지운다
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@AuthenticationPrincipal LoginMember loginMember,
                                       @Valid @RequestBody LogoutRequest request) {
        authService.logout(loginMember.memberId(), request);
        return ResponseEntity.noContent().build();
    }
}
