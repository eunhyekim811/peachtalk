package com.peachfive.peachtalk.proactive;

import java.time.LocalTime;
import java.time.ZoneId;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 선제발화 설정 (application.properties의 peachtalk.proactive.*).
 *
 * @param quietStart 야간 시작. 이 시각 이후로 계산된 선제발화는 다음날 quietEnd로 미룬다
 * @param quietEnd   야간 끝(아침). 이 시각 전으로 계산되면 그날 quietEnd로 미룬다
 * @param zone       야간 판단 기준 시간대
 */
@ConfigurationProperties(prefix = "peachtalk.proactive")
public record ProactiveProperties(LocalTime quietStart, LocalTime quietEnd, ZoneId zone) {
}
