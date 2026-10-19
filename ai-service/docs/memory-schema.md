# 장기기억 데이터 구조 설계

- 관련 Jira: [S15P31C109-31](https://ssafy.atlassian.net/browse/S15P31C109-31)
- 담당: 윤성용
- 상태: 초안 v2 (2026-10-19). 외부 검토(Codex) 반영. "미확정" 항목은 담당자 확인 후 갱신한다.
- 코드: `app/memory/models.py`, 마이그레이션 `alembic/versions/0002_create_memory_tables.py`
- 연습: `docs/memory_walkthrough.sql` (면접 예시를 SQL로 재현)

## 1. 개념

| 용어 | 뜻 | 예 |
| --- | --- | --- |
| 사건(event) | 기억의 대상이 되는 하나의 일·사실. 확정 식별자는 `memory_events.id` | 피치회사 면접, 매운 음식 못 먹음 |
| 버전(version) | 그 사건에 대해 사용자가 말한 내용의 n번째 상태 | 19일 → 21일 → 취소 |
| 근거 메시지 | 그 버전을 만든 사용자 메시지 | 메시지 101, 125 |
| event_key | 후보 사건을 찾기 위한 힌트 문자열. **사건을 확정하는 근거가 아니다** | `interview:피치회사` |

기억이 바뀌면 **행을 고치지 않고 새 버전을 추가**한다. 이전 버전은 남겨 둔다. 이유:

- 선제발화가 옛 버전으로 예약돼 있으면, 옛 버전이 `superseded`가 된 것을 보고 취소할 수 있다.
- 늦게 끝난 옛 추출 작업이 새 값을 덮어쓰는 것을 메시지 순서 비교로 막을 수 있다.
- "원래 19일 아니었어?" 같은 질문에 답할 수 있다.

## 2. 테이블

둘 다 `ai` 스키마에 둔다. `public` 스키마(사용자·메시지 등)는 Spring 쪽이 관리한다.

### ai.memory_events — 사건 1개 = 행 1개

| 열 | 타입 | 뜻 |
| --- | --- | --- |
| id | BIGINT PK | 사건 번호. **사건의 확정 식별자** |
| user_id | BIGINT | 누구의 기억인가 (public 사용자 ID) |
| character_id | BIGINT | 어느 캐릭터와의 대화에서 나왔나 (public 캐릭터 ID) |
| kind | TEXT | `schedule` / `preference` / `fact` |
| event_key | TEXT | 후보 검색용 힌트. 유일하지 않다 |
| is_deleted | BOOLEAN | 사용자가 잊어 달라고 했으면 true. 행은 **차단 기록**으로 남긴다 |
| last_source_message_id | BIGINT | 이 사건에 마지막으로 반영한 메시지. 정정·취소·삭제 모두 갱신 |
| created_at | TIMESTAMPTZ | 생성 시각 |

### ai.memory_versions — 사건의 변화 1번 = 행 1개

| 열 | 타입 | 뜻 |
| --- | --- | --- |
| id | BIGINT PK | 버전 행 번호 |
| event_id | BIGINT FK → memory_events.id | 어느 사건의 버전인가. 사건이 지워지면 함께 지워짐(CASCADE) |
| version | INTEGER | 같은 사건 안에서 1, 2, 3 … |
| content | TEXT | 자연어 사실. 답변 생성에 그대로 쓴다 |
| event_at | TIMESTAMPTZ | 일정이면 시각(시간대 포함). 취향·사실은 NULL |
| status | TEXT | `active` / `superseded` / `cancelled` |
| source_message_id | BIGINT | 근거가 된 사용자 메시지 ID (public 메시지 ID) |
| created_at | TIMESTAMPTZ | 생성 시각 |

### 상태

| 상태 | 뜻 | 활성 조회에 나오나 |
| --- | --- | --- |
| `active` | 현재 유효한 최신 사실. 사건당 **최대 하나**, 취소되면 0개 | 예 |
| `superseded` | 더 새로운 버전이 있음 | 아니요 (이력에서만) |
| `cancelled` | 사건이 취소됨. 최신 버전이 이 상태면 그 사건은 "없음" | 아니요 |
| (사건의) `is_deleted` | 사용자가 잊어 달라고 함. 사건 전체에 적용 | 아니요, 이력에서도 제외 |

`cancelled`는 세상의 사실("면접이 취소됐다")이고, `is_deleted`는 사용자 요청("이 기억 지워 줘")이다. 둘은 다르다.

## 3. DB가 보장하는 것 (제약조건, 구현됨)

| 이름 | 규칙 |
| --- | --- |
| `memory_versions_event_id_fkey` | 없는 사건을 가리키는 버전은 만들 수 없다 |
| `ck_memory_events_kind`, `ck_memory_versions_status` | 정해진 값 외에는 넣을 수 없다 |
| `uq_memory_versions_event_version` | 같은 사건에 같은 버전 번호는 하나 |
| `uq_memory_versions_event_source` | 같은 사건에 같은 근거 메시지의 버전은 하나 → 같은 메시지 재처리는 중복 버전을 만들지 못한다 |
| `ux_memory_versions_active` | 한 사건에 `active` 버전은 최대 하나 (부분 유니크) |

DB 제약은 "틀린 상태가 저장되는 것"만 막는다. 오래된 값을 승계하거나, 두 요청이 같은 버전 번호를 고르거나, 삭제된 기억이 재추출로 부활하는 문제는 아래 처리 규칙이 막아야 한다.

## 4. 처리 코드가 지켜야 할 규칙 (S15P31C109-77·78·79·80에서 구현)

### 4.1 쓰기 순서와 중복 처리

- 같은 사건은 **메시지 순서대로** 반영한다. 새 변경의 `source_message_id`가 `memory_events.last_source_message_id`보다 작거나 같으면 반영하지 않는다. 기준을 `active` 버전이 아니라 `last_source_message_id`로 두는 이유는, 취소·삭제 뒤에는 `active`가 없기 때문이다.
- 같은 사건·같은 메시지의 재처리는 아무 변경 없이 성공으로 끝낸다. (`uq_memory_versions_event_source` 위반 시 "이미 반영됨"으로 처리)
- 순서가 역전된 변경(예: 126이 먼저 반영된 뒤 125가 도착)은 단순 거부하면 변경이 누락될 수 있다. 재처리·보류 대상으로 기록하고, 처리 전제("같은 사건은 메시지 순서대로")를 호출 측(Spring)과 합의한다.
- **미확정**: 메시지 ID가 대화 순서를 보장하는지. 자동 증가라는 이유만으로 순서가 확정된 것으로 보지 않는다. 보장되지 않으면 메시지 생성 시각 등 별도 순서 값을 쓴다.

### 4.2 같은 사건의 변경은 잠금 후 최신 상태에 반영

- 정정·취소·삭제·일반 추출 모두 사건 행을 `SELECT … FOR UPDATE`로 잠근 뒤 최신 상태를 읽는다.
- 한 트랜잭션 안에서: 순서 검사 → 최신 활성 버전 값 승계 → 버전 번호 결정(최대값 + 1) → 기존 `active`를 `superseded`로 UPDATE → 새 버전 INSERT → `last_source_message_id` 갱신. UPDATE가 INSERT보다 **먼저** 실행되어야 `ux_memory_versions_active`에 걸리지 않는다.
- 정정은 **변경된 항목만** 최신 버전에 합친다. "시간은 그대로"면 `event_at`의 시각 부분을 승계한다.
- 유일성 오류가 나면 트랜잭션 전체를 되돌리고 다시 판단한다. 중간 실패 시 기존 `active`도 함께 복구되어야 한다.
- LLM 호출 중에는 잠금을 잡지 않는다. 추출(LLM) → 결과 검증 → 잠금 → 반영 순서다.

### 4.3 삭제는 부활하지 않게

- 삭제된 사건 행은 유지하고 `is_deleted`를 자동으로 false로 되돌리지 않는다.
- 재추출(같은 메시지를 다시 처리)할 때, 후보가 삭제된 사건의 근거 메시지에서 나왔고 같은 사건으로 확인되면 저장하지 않는다. 같은 메시지에서 나온 **다른** 사건(음식 취향)은 차단하지 않는다.
- 키만 달라져 동일 사건 여부가 모호하면 새 사건을 자동 생성하지 않고 보류한다.
- 사용자가 **나중에 새 메시지로** 같은 사실을 다시 말하면 새 사건으로 저장할 수 있다. (새 동의)
- 최근 대화·요약·선제발화 예약에서의 재사용 방지는 테이블로 해결되지 않는다. 각 연동(-80 Context, -81 예약 확인)에서 `is_deleted`를 확인해야 한다.

### 4.4 사건 확정은 id로, event_key로 자동 병합하지 않는다

- 정정 대상은 같은 사용자·캐릭터의 활성 사건 ID 중에서 고른다. LLM이 후보 ID를 고르더라도 서버가 소유 범위(user_id·character_id)를 검증한다.
- `event_key`가 같다는 이유만으로 같은 사건으로 합치지 않는다. 1차·2차 면접은 키가 같아도 별개 사건이다.
- 후보가 없거나 여러 개면 "확인 필요"로 남긴다. 미해결 정정이 있는 사건의 옛 일정은 이번 답변에서 확정적으로 쓰지 않는다. (Context에 "확인 중" 표시)
- 이번 범위에서 자동 병합·별칭 테이블은 만들지 않는다.

## 5. 격리

- 조회는 항상 `user_id`와 `character_id`를 함께 조건으로 건다.
- 캐릭터 간 기억은 공유하지 않는다. 아야에게 말한 일정은 코미가 모른다. **(가정: 팀·기업 확인 전)**

활성 조회 기본형:

```sql
SELECT e.id, e.kind, e.event_key, v.version, v.content, v.event_at, v.source_message_id
FROM ai.memory_events e
JOIN ai.memory_versions v ON v.event_id = e.id
WHERE e.user_id = :user_id AND e.character_id = :character_id
  AND NOT e.is_deleted AND v.status = 'active';
```

## 6. 테스트 조건 (구현 티켓에서 확인)

| 조건 | 티켓 |
| --- | --- |
| 101(19일 14시) → 125(21일) 정정 → 101 추출이 늦게 완료돼도 21일 14시 유지 | -78 |
| 130 취소 → 101·125 작업이 늦게 완료돼도 활성 면접 없음 | -78 |
| 125를 두 번 처리해도 버전은 한 번만 증가 | -78 |
| 125(날짜 21일) → 126(시간 15시): 둘 다 옛 버전을 읽었어도 결과는 21일 15시 | -78 |
| 중간 저장 실패 시 기존 `active` 복구 | -78 |
| 면접 삭제 후 101 재추출 → 면접은 활성 조회에 없음, 음식 취향은 차단되지 않음 | -79 |
| 삭제된 면접을 다른 키로 재추출 → 동일 사건이면 차단, 모호하면 보류 | -79 |
| 101과 125의 추출 키가 달라도 동일 면접으로 확인되면 같은 사건 ID에 반영 | -79 |
| 피치회사 1차·2차 면접은 키가 같아도 자동으로 합치지 않음 | -79 |
| "그 면접"이 모호하면 둘 다 수정하지 않음 | -79 |
| 다른 사용자·캐릭터의 사건 ID가 반환되면 거부 | -77 |

## 7. 미확정 사항

| 항목 | 현재 가정 | 확인 대상 |
| --- | --- | --- |
| `source_message_id`·`user_id`·`character_id` 타입 | BIGINT | 오양호 (Spring 스키마) |
| 메시지 ID가 대화 순서를 보장하는지 | 보장 가정, 확인 필요 | 오양호 |
| FastAPI가 `public` 메시지 테이블을 직접 읽는지 | 읽기만 직접, 쓰기는 Spring | 오양호 |
| `public` 테이블과의 외래키 | 걸지 않음 (소유가 다르고 아직 생성 전) | 오양호·김채원 |
| 캐릭터 간 기억 공유 | 공유 안 함 | 팀·기업 |
| 임베딩 컬럼 | S15P31C109-82에서 `memory_versions`에 추가 예정 | — |

## 8. 면접 예시로 본 상태 변화

| 단계 | memory_events | memory_versions |
| --- | --- | --- |
| 메시지 101 | 사건 1(면접), 2(매운음식), 3(순한로제). last_source = 101 | v1 active × 3 |
| 메시지 125 정정 | 사건1 last_source = 125 | 사건1: v1 superseded, v2 active(21일) |
| 메시지 130 취소 | 사건1 last_source = 130 | 사건1: v2 superseded, v3 cancelled |
| "매운 음식 잊어 줘" (메시지 140) | 사건2 is_deleted = true, last_source = 140 | 변화 없음 |
| 활성 조회 결과 | — | 사건3 v1 (순한 로제)만 |
