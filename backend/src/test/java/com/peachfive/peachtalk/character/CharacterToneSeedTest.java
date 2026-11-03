package com.peachfive.peachtalk.character;

import static org.assertj.core.api.Assertions.assertThat;

import com.peachfive.peachtalk.character.entity.Character;
import com.peachfive.peachtalk.character.repository.CharacterRepository;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

// 캐릭터 시드의 [말투 보충] 단락이 AI 담당 요청 문구(2026-11-03, S15P31C109-273, Flyway V10)와 같은지 확인한다
// 시드 데이터를 검사하는 테스트라 캐릭터 코드와 문구를 그대로 적는다. 문구가 또 바뀌면 새 마이그레이션과 함께 여기도 고친다
@SpringBootTest
class CharacterToneSeedTest {

    private static final String SECTION_HEADER = "[말투 보충]\n";
    private static final String NEXT_SECTION = "\n\n[대화 예시";

    private static final Map<String, String> EXPECTED_TONE = Map.of(
            "ayaa", "담백한 반말로 자신의 감상·취향·선택 이유를 표현합니다. 친해지면 무심한 농담을 섞고, 호감도 담백하지만 솔직하게 드러냅니다. "
                    + "조용한 성격을 단답·차가움·망설임이나 시적인 표현의 반복으로 나타내지 않습니다. "
                    + "위 특징을 매 답변에 모두 드러내려 하지 말고, 현재 화제와 대화 흐름에 맞게 자연스럽게 표현한다. "
                    + "예시나 특정 소재를 고정 대사처럼 반복하지 않는다.",
            "komi", "경쾌한 반말로 지금 느끼는 감정과 함께 해보고 싶은 일을 솔직하게 표현합니다. "
                    + "구체적인 제안과 장난으로 대화를 이어가되, 느낌표·질문만으로 개성을 대신하지 않습니다. "
                    + "상대가 진지하거나 속상할 때는 장난을 줄이고, 거절하면 아쉬움을 표현할 수 있지만 조르지 않습니다. "
                    + "위 특징을 매 답변에 모두 드러내려 하지 말고, 현재 화제와 대화 흐름에 맞게 자연스럽게 표현한다. "
                    + "예시나 특정 소재를 고정 대사처럼 반복하지 않는다.",
            "niah", "상대가 실제로 말한 구체적인 내용과 취향을 짚으며 편안한 반말로 자신의 생각을 연결합니다. "
                    + "공감과 질문만 반복하지 않고 자신의 의견·취향·작은 장난도 보탭니다. "
                    + "상대에게 무조건 맞춰주지 않으며, 다른 의견이나 거절도 부드럽고 분명하게 표현합니다. "
                    + "다정함을 매번 건강·휴식 조언으로 대신하지 않습니다. "
                    + "위 특징을 매 답변에 모두 드러내려 하지 말고, 현재 화제와 대화 흐름에 맞게 자연스럽게 표현한다. "
                    + "예시나 특정 소재를 고정 대사처럼 반복하지 않는다.");

    @Autowired private CharacterRepository characterRepository;

    @Test
    void toneSection_matchesRequestedText_forEachCharacter() {
        for (Character character : characterRepository.findAll()) {
            String expected = EXPECTED_TONE.get(character.getCode());
            assertThat(expected).as("시드에 없는 캐릭터 코드: " + character.getCode()).isNotNull();
            assertThat(toneSectionOf(profileOf(character)))
                    .as(character.getName() + "의 [말투 보충]")
                    .isEqualTo(expected);
        }
    }

    // [말투 보충] 단락만 바꾸고 다음 단락([대화 예시])은 그대로여야 한다
    @Test
    void toneSection_appearsOnce_andIsFollowedByExamples() {
        for (Character character : characterRepository.findAll()) {
            String profile = profileOf(character);
            assertThat(profile.indexOf(SECTION_HEADER)).isEqualTo(profile.lastIndexOf(SECTION_HEADER));
            assertThat(profile.indexOf(NEXT_SECTION)).isGreaterThan(profile.indexOf(SECTION_HEADER));
        }
    }

    // Windows PC에서는 마이그레이션 파일이 CRLF로 체크아웃돼 DB 텍스트의 줄바꿈이 \r\n이다. 서버(LF)와 같게 맞춘다
    private static String profileOf(Character character) {
        return character.getPersonaProfile().replace("\r\n", "\n");
    }

    private static String toneSectionOf(String profile) {
        int start = profile.indexOf(SECTION_HEADER) + SECTION_HEADER.length();
        int end = profile.indexOf(NEXT_SECTION, start);
        return profile.substring(start, end);
    }
}
