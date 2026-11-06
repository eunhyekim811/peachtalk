# 선제발화 설계 (S15P31C109-18 에픽, 스토리 277~280. 2026-11-04 초안)

캐릭터가 먼저 말을 거는 기능. 배치 서버(Spring Batch)가 "언제"를 정하고, FastAPI가 "할지 말지·무슨 말"을 정한다.
전체 구성은 `docs/architecture/architecture_latest.md` 흐름 4, 채팅 흐름은 `docs/architecture/chat-flow_latest.png` 참고.

## 1. 결정 요약

| 항목 | 결정 | 이유 |
| --- | --- | --- |
| 트리거 | 마지막 대화 뒤 N~M시간 경과 (랜덤). 첫 버전은 이것만 | 배치는 메시지 본문을 해석하지 않는다. 일정("내일 면접") 기반은 나중에 성용 님 API(81)로 추가 |
| 내용 결정 | FastAPI가 기억·최근 대화를 보고 `MESSAGE` 또는 `SKIP` | "정말 할 말 있을 때만" 판단은 LLM만 할 수 있다 |
| 발송 방식 | 폴링. `@Scheduled` 1분마다 "시각 된 계획 있나" 조회, 있을 때만 발송 잡 실행 | 타이머 등록은 재시작 시 소실, Quartz는 과함. 빈 잡 실행 기록이 쌓이지 않게 조회를 잡 밖에 둔다 |
| 동시성 | 215의 Redis 잠금 `chat:lock:{conversationId}`를 배치도 같은 키로 잡는다 | 생성 중(≤30초) 사용자 메시지와 뒤섞이지 않게. 못 잡으면 계획 취소 |
| Spring Batch | 쓴다. 메타 테이블은 `batch` 스키마에 자동 생성 | 통계 집계도 같은 서버에서 돌릴 예정. 메타는 public·ai와 분리 |
| 요청 조립 | `/chat`과 같이 페르소나·닉네임·최근 이력을 배치가 public에서 꺼내 담는다 | FastAPI는 public을 읽지 않는다는 규칙 |

## 2. 흐름

```
스케줄러 (배치 서버 안의 @Scheduled 메서드 2개)
 ├─ 매시간 → 스캔 잡 ─────────────────────────────▶ 계획 테이블 INSERT
 └─ 매 1분 → 시각 된 PLANNED 있나? (LIMIT 1) ─있으면─▶ 발송 잡
                                                        ├ 1. 계획 목록 조회
                                                        ├ 2. 계획마다 Redis 잠금 시도 → 실패면 CANCELED
                                                        ├ 3. 페르소나·닉네임·최근 이력 조회
                                                        ├ 4. FastAPI 선제발화 요청
                                                        ├ 5. MESSAGE → messages에 ASSISTANT INSERT, SENT → FCM 푸시
                                                        │   SKIP    → SKIPPED
                                                        └ 6. finally 잠금 해제
앱: 푸시 탭 → 메인 API로 메시지 조회 (기존 채팅 흐름). 답장하면 다음 스캔에서 "응답함"으로 반영
```

스캔 잡과 발송 잡은 서로를 모른다. 둘 사이는 계획 테이블뿐이라 주기를 따로 둘 수 있다.

## 3. 스캔 잡 규칙 (278)

- 대상: 대화별 마지막 메시지 시각이 N시간 이상 지난 대화. 본문은 보지 않는다.
- 보낼 시각 = 마지막 메시지 시각 + random(N, M). N·M은 캐릭터 테이블 컬럼(수다스러운 캐릭터는 짧게). 하드코딩 금지.
- 야간(예: 23~08시)에 걸리면 아침으로 미룸.
- 사용자당 하루 1건.
- 무응답 배수: 선제발화에 답이 없으면 다음 간격 2배 → 4배, 3회 연속 무응답이면 사용자가 먼저 말 걸 때까지 중단. 답하면 원래대로.
- 알림 끈 회원 제외.
- 같은 대화에 PLANNED가 이미 있으면 만들지 않는다.

## 4. 발송 잡 (279)

- 잠금: `ChatReplyLock`을 api → common으로 옮겨 재사용. 값에 선제발화 표시(예: `proactive:{planId}`). TTL은 215와 같음.
- 메인 API: 잠금 값이 선제발화면 409 코드를 구분(예: `CHAT_PROACTIVE_IN_PROGRESS`). 앱은 "캐릭터가 먼저 말 거는 중" 표시 + 자동 재전송.
- 잠금을 쥔 동안 사용자 메시지는 저장되지 않으므로 "저장 직전 재확인"은 필요 없다.
- 서버 2대가 되면 같은 계획을 둘 다 집을 수 있다. 그때 `FOR UPDATE SKIP LOCKED` 또는 상태 선점 UPDATE 추가. 지금은 1대라 미적용.

## 5. FastAPI 계약 (초안, AI 담당과 합의 필요)

`/chat`과 거의 같고 세 가지만 다르다: 사용자 메시지가 없다, 응답에 SKIP이 있다, 부르는 쪽이 배치다.

```
POST /proactive  (이름은 합의)
요청: { userId, characterId,
        history: [ … ] (≤40개, /chat과 같음),
        persona: { name, profile(그룹 배경 + 캐릭터 프로필 + 닉네임), version },
        trigger: { type: "IDLE", idleHours } }   ← 왜 말 거는지 힌트. 나중에 "SCHEDULE" 추가
응답 200: { result: "MESSAGE", message: { text, emotion } }
      또는 { result: "SKIP", reason }           ← 할 말 없음
오류: /chat과 같은 { code, message }. 출력 안전성 차단도 SKIP으로 받을지 BLOCKED로 받을지 합의
```

프롬프트에 "할 말이 없으면 SKIP" 기준을 분명히 적어야 한다 (LLM은 할 말을 지어내는 경향이 있다).

## 6. 계획 테이블 (초안)

| 컬럼 | 설명 |
| --- | --- |
| id | PK |
| conversation_id | 대화 (user × character) |
| send_at | 보낼 시각 |
| status | PLANNED · SENT · SKIPPED · CANCELED |
| trigger_type | IDLE (나중에 SCHEDULE) |
| schedule_id, schedule_version | 81번 일정 기반용 예비 칸. 지금은 NULL |
| sent_message_id | SENT일 때 저장한 메시지 ID |
| replied | 사용자가 답했는지 (무응답 배수·효과 측정용) |
| created_at | |

어느 스키마에 둘지 미정: 메인 API(관리자 페이지)가 읽으면 `public`, 배치만 쓰면 `batch`. 278에서 결정.

## 7. batch 스키마 (277)

- `spring.batch.jdbc.table-prefix=batch.BATCH_`: JobRepository가 SQL에서 쓰는 테이블 이름. 뒤의 `BATCH_`는 Spring Batch 기본 이름이라 남긴다.
- 메타 테이블 생성 스크립트는 Boot가 `table-prefix`를 반영해 주지 않는다 (Boot 기본 스크립트는 `public`에 만들고, 오류는 `continueOnError`로 조용히 넘어간다 — 277에서 확인). 그래서 Spring Batch의 `schema-postgresql.sql`을 `batch/src/main/resources/db/batch/`에 복사해 맨 위에 `CREATE SCHEMA IF NOT EXISTS batch`를 넣고 테이블·시퀀스 이름에 `batch.`를 붙였다. `spring.batch.jdbc.schema`가 그 파일을 가리키고 `initialize-schema=always`로 뜰 때마다 실행한다 (이미 있으면 오류 무시).
- 버린 대안: Boot의 `BatchDataSourceScriptDatabaseInitializer`를 상속해 스크립트 실행 직전에 스키마를 만들고 `BATCH_`를 바꿔 끼우는 Java 설정. 동작은 하지만 Boot 내부 클래스에 기대는 코드가 늘어난다. SQL 복사본은 Flyway처럼 "DDL은 파일"이라 읽기 쉽고, Spring Batch를 올릴 때 원본과 맞추면 된다.
- Boot 4.1부터 `spring-boot-starter-batch`에 JDBC 저장소(`spring-boot-batch-jdbc`)가 빠져 있어 따로 넣어야 메타 테이블이 DB에 남는다. 없으면 메모리 저장소로 돌아 재시작 시 실행 기록이 사라진다.
- Flyway는 api에만. 배치는 public 스키마를 만들지 않는다.

## 8. 나중에 할 것

- 일정 기반 선제발화: 성용 님 81(기간 내 일정 조회 + 보내기 직전 최신성 확인). 계획 테이블의 schedule_* 칸을 쓴다.
- 가만히 있는 사용자에게 "입력 중" 먼저 알리기 (FCM 데이터 신호). 280 뒤.
- 효과 측정: `replied` 비율로 N·M 조정.
- 통계 집계 잡 (통계 대시보드 에픽). 결과 테이블은 public, 날짜별 삭제+삽입을 한 트랜잭션으로.

## 9. 아키텍처 문서와 다른 점

`architecture_latest.md` 흐름 4는 "배치가 일정·기억을 바탕으로 계획 생성"이라고 되어 있으나, 첫 버전은 일정·기억을 보지 않고 마지막 대화 시각만 본다. 구현 뒤 문서 갱신 필요.
