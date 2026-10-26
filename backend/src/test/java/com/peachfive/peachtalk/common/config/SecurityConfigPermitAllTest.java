package com.peachfive.peachtalk.common.config;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.peachfive.peachtalk.common.security.JwtKeyConfig;
import com.peachfive.peachtalk.common.security.JwtProvider;
import com.peachfive.peachtalk.common.security.LoginMember;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

// TODO(S15P31C109-91): 임시 전체 허용(peachtalk.security.permit-all)을 지울 때 이 테스트도 함께 지운다
// 임시 전체 허용이 켜져 있을 때: 토큰 없이도 통과하고, 토큰을 붙이면 로그인 회원 정보가 채워지는지 확인한다
@WebMvcTest(controllers = SecurityConfigPermitAllTest.TestController.class)
@Import({SecurityConfig.class, JwtProvider.class, JwtKeyConfig.class, SecurityConfigPermitAllTest.TestController.class})
@TestPropertySource(properties = "peachtalk.security.permit-all=true")
class SecurityConfigPermitAllTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtProvider jwtProvider;

    // 테스트 전용 컨트롤러. 로그인 회원이 있으면 회원 ID, 없으면 anonymous를 돌려준다
    @RestController
    static class TestController {

        @GetMapping("/members/me")
        String me(@AuthenticationPrincipal LoginMember loginMember) {
            return loginMember == null ? "anonymous" : String.valueOf(loginMember.memberId());
        }
    }

    @Test
    void protectedPath_withoutToken_isAccessible() throws Exception {
        mockMvc.perform(get("/members/me"))
                .andExpect(status().isOk())
                .andExpect(content().string("anonymous"));
    }

    @Test
    void protectedPath_withValidToken_fillsLoginMember() throws Exception {
        String token = jwtProvider.createAccessToken(101L, "MEMBER");

        mockMvc.perform(get("/members/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(content().string("101"));
    }
}
