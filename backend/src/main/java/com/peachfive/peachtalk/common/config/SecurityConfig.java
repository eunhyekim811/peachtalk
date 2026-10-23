package com.peachfive.peachtalk.common.config;

import com.peachfive.peachtalk.common.exception.ErrorCode;
import com.peachfive.peachtalk.common.response.ErrorResponse;
import com.peachfive.peachtalk.common.security.JwtAuthenticationFilter;
import com.peachfive.peachtalk.common.security.JwtProvider;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import tools.jackson.databind.json.JsonMapper;

// 로그인 없이 쓸 수 있는 주소와 인증 실패 응답을 정한다
@Configuration
public class SecurityConfig {

    // JWT 필터가 인증 실패 원인을 남겨 두는 요청 속성 이름 (토큰 만료 구분용)
    public static final String AUTH_ERROR_ATTRIBUTE = "authErrorCode";

    // 로그인 없이 호출하는 API
    private static final String[] PUBLIC_POST_PATHS = {
            "/auth/signup",
            "/auth/login",
            "/auth/reissue"
    };

    private static final Logger log = LoggerFactory.getLogger(SecurityConfig.class);

    private final JsonMapper jsonMapper;
    private final JwtProvider jwtProvider;
    // 임시 전체 허용. application-local.properties에서만 켠다. 값이 없으면 false(원래 규칙)
    private final boolean permitAll;

    public SecurityConfig(JsonMapper jsonMapper, JwtProvider jwtProvider,
                          @Value("${peachtalk.security.permit-all:false}") boolean permitAll) {
        this.jsonMapper = jsonMapper;
        this.jwtProvider = jwtProvider;
        this.permitAll = permitAll;
        if (permitAll) {
            log.warn("임시로 모든 주소를 허용합니다 (peachtalk.security.permit-all=true). 서버에서는 켜지 마세요.");
        }
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        return http
                // JWT 방식
                .csrf(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .logout(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))

                // 공개 주소만 열고 나머지는 로그인 필요 (임시 전체 허용이 켜져 있으면 모두 연다)
                .authorizeHttpRequests(auth -> {
                    if (permitAll) {
                        auth.anyRequest().permitAll();
                        return;
                    }
                    auth.requestMatchers("/health", "/error").permitAll()
                            .requestMatchers(HttpMethod.POST, PUBLIC_POST_PATHS).permitAll()
                            .anyRequest().authenticated();
                })

                // 인증 실패: 토큰 만료면 ACCESS_TOKEN_EXPIRED, 그 밖에는 UNAUTHORIZED
                .exceptionHandling(exception -> exception
                        .authenticationEntryPoint((request, response, e) ->
                                writeError(response, resolveAuthError(request))))

                // 요청마다 Bearer 토큰을 확인해 로그인 상태로 표시한다
                .addFilterBefore(new JwtAuthenticationFilter(jwtProvider),
                        UsernamePasswordAuthenticationFilter.class)
                .build();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    private ErrorCode resolveAuthError(HttpServletRequest request) {
        Object code = request.getAttribute(AUTH_ERROR_ATTRIBUTE);
        return code instanceof ErrorCode errorCode ? errorCode : ErrorCode.UNAUTHORIZED;
    }

    private void writeError(HttpServletResponse response, ErrorCode errorCode) throws IOException {
        response.setStatus(errorCode.getStatus().value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        jsonMapper.writeValue(response.getWriter(), ErrorResponse.of(errorCode));
    }
}
