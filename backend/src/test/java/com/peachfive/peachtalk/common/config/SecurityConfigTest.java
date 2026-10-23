package com.peachfive.peachtalk.common.config;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.peachfive.peachtalk.common.exception.ErrorCode;
import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

// 공개 주소는 통과하고, 로그인 필요 주소는 {"code","message"} 형식의 401로 막히는지 확인한다
@WebMvcTest
@Import({SecurityConfig.class, SecurityConfigTest.TestController.class})
class SecurityConfigTest {

    @Autowired
    private MockMvc mockMvc;

    // 테스트 전용 컨트롤러. 실제 서비스 코드에는 없다
    @RestController
    static class TestController {

        @PostMapping("/auth/login")      // 공개 주소
        String login() {
            return "ok";
        }

        @GetMapping("/members/me")       // 로그인 필요 주소
        String me() {
            return "ok";
        }
    }

    @Test
    void publicPath_isAccessible_withoutToken() throws Exception {
        mockMvc.perform(post("/auth/login"))
                .andExpect(status().isOk());
    }

    @Disabled("S15P31C109-94: JWT 필터 연결 전 임시 전체 허용 중")
    @Test
    void protectedPath_withoutToken_returns_401_unauthorized() throws Exception {
        mockMvc.perform(get("/members/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"))
                .andExpect(jsonPath("$.message").value(ErrorCode.UNAUTHORIZED.getMessage()));
    }

    @Disabled("S15P31C109-94: JWT 필터 연결 전 임시 전체 허용 중")
    @Test
    void protectedPath_withExpiredMark_returns_401_accessTokenExpired() throws Exception {
        // JWT 필터가 만료를 발견했을 때 남기는 표시를 흉내 낸다
        mockMvc.perform(get("/members/me")
                        .requestAttr(SecurityConfig.AUTH_ERROR_ATTRIBUTE, ErrorCode.ACCESS_TOKEN_EXPIRED))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("ACCESS_TOKEN_EXPIRED"));
    }

    @Test
    @WithMockUser   // 인증된 사용자로 요청 (JWT 필터 대신)
    void protectedPath_withAuthenticatedUser_isAccessible() throws Exception {
        mockMvc.perform(get("/members/me"))
                .andExpect(status().isOk());
    }

    @Disabled("S15P31C109-94: JWT 필터 연결 전 임시 전체 허용 중")
    @Test
    void publicPath_withOtherMethod_isNotPublic() throws Exception {
        // 공개 경로는 POST만 열려 있다
        mockMvc.perform(get("/auth/login"))
                .andExpect(status().isUnauthorized());
    }
}
