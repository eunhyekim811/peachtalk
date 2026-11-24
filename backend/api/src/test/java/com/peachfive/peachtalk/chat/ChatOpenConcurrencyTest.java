package com.peachfive.peachtalk.chat;

import static org.assertj.core.api.Assertions.assertThat;

import com.peachfive.peachtalk.character.entity.Character;
import com.peachfive.peachtalk.character.repository.CharacterRepository;
import com.peachfive.peachtalk.chat.service.ConversationService;
import com.peachfive.peachtalk.user.entity.Member;
import com.peachfive.peachtalk.user.repository.MemberRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.stream.IntStream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.RepeatedTest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

// 같은 대화방을 동시에 열기 ('대화하기' 연타, 첫 메시지 전송과 대화방 열기가 겹침)
// 둘 다 "없음"으로 보고 저장해도 늦은 쪽은 고유 제약 오류를 다시 조회로 바꿔, 모두 같은 대화방을 받는다 (500 아님)
// 저장이 각자 커밋되어야 해서 @Transactional(롤백)을 쓰지 않고 끝나면 직접 지운다
@SpringBootTest
class ChatOpenConcurrencyTest {

    private static final int THREADS = 10;

    @Autowired private ConversationService conversationService;
    @Autowired private MemberRepository memberRepository;
    @Autowired private CharacterRepository characterRepository;
    @Autowired private JdbcTemplate jdbcTemplate;

    private Long memberId;
    private Character character;

    @BeforeEach
    void setUp() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        memberId = memberRepository.saveAndFlush(new Member("openrace-" + suffix + "@example.com", "hashed",
                "r" + suffix, LocalDate.of(2001, 3, 14), null)).getId();
        character = characterRepository.findAll().getFirst();
    }

    // 외래 키 순서대로 지운다 (메시지 → 대화방 → 회원)
    @AfterEach
    void cleanUp() {
        jdbcTemplate.update("DELETE FROM messages WHERE conversation_id IN "
                + "(SELECT id FROM conversations WHERE member_id = ?)", memberId);
        jdbcTemplate.update("DELETE FROM conversations WHERE member_id = ?", memberId);
        jdbcTemplate.update("DELETE FROM members WHERE id = ?", memberId);
    }

    private int count(String sql) {
        Integer n = jdbcTemplate.queryForObject(sql, Integer.class, memberId, character.getId());
        return n == null ? 0 : n;
    }

    // 스레드마다 동시에 open을 부르고, 결과(대화방 ID 또는 예외)를 모은다
    private List<Object> openAtOnce() throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(THREADS);
        try {
            CountDownLatch go = new CountDownLatch(1);
            List<CompletableFuture<Object>> calls = IntStream.range(0, THREADS)
                    .mapToObj(i -> CompletableFuture.supplyAsync(() -> {
                        try {
                            go.await(5, TimeUnit.SECONDS);
                            return (Object) conversationService.open(memberId, character).getId();
                        } catch (RuntimeException e) {
                            return e;
                        } catch (InterruptedException e) {
                            Thread.currentThread().interrupt();
                            return e;
                        }
                    }, pool))
                    .toList();
            go.countDown();
            CompletableFuture.allOf(calls.toArray(CompletableFuture[]::new)).get(30, TimeUnit.SECONDS);
            return calls.stream().map(CompletableFuture::join).toList();
        } finally {
            pool.shutdownNow();
        }
    }

    @RepeatedTest(3)
    void openAtOnce_allGetSameConversation_andOnlyOneIsCreated() throws Exception {
        List<Object> results = openAtOnce();

        assertThat(results).allMatch(Long.class::isInstance);   // 예외(500의 원인) 없이 모두 성공
        assertThat(results.stream().distinct()).hasSize(1);      // 모두 같은 대화방
        assertThat(count("SELECT COUNT(*) FROM conversations WHERE member_id = ? AND character_id = ?"))
                .isEqualTo(1);
        assertThat(count("SELECT COUNT(*) FROM messages m JOIN conversations c ON m.conversation_id = c.id"
                + " WHERE c.member_id = ? AND c.character_id = ?"))
                .isEqualTo(1);                                    // 최초 메시지도 하나
    }
}
