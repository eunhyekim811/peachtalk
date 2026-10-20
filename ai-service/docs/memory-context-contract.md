# 기억 모듈 ↔ 페르소나 모듈 계약 (초안)

- 관련 Jira: [S15P31C109-32](https://ssafy.atlassian.net/browse/S15P31C109-32)
- 제공: 윤성용(기억) / 사용: 김신정(페르소나·답변 생성)
- 상태: v1 (2026-10-19). 페르소나 담당(김신정) 확인 반영. 6절 참고.
- 코드: `app/memory/schemas.py` (`ContextRequest`, `MemoryContext`, `MemoryFact`)

## 1. 호출 방식

같은 FastAPI 프로세스 안이므로 **Python 함수 호출**이 기본이다. HTTP 주소(`GET /memory/context`)는 디버깅·외부 확인용으로 함께 둔다. (S15P31C109-80에서 구현)

```python
from app.memory.schemas import ContextRequest, MemoryContext
from app.memory.service import get_context   # -80에서 제공

context: MemoryContext = get_context(ContextRequest(
    user_id=1, character_id=1, query="면접 끝나고 뭘 먹을까?",
))
```

## 2. 요청: ContextRequest

| 필드 | 타입 | 기본값 | 뜻 |
| --- | --- | --- | --- |
| user_id | int | 필수 | 사용자 |
| character_id | int | 필수 | 캐릭터. 캐릭터 간 기억은 공유하지 않는다 |
| query | str \| None | None | 현재 사용자 메시지. 관련 기억 선별에 쓴다 (초기엔 활성 기억 전체, -82 이후 의미 검색) |
| max_items | int | 10 | `facts` 최대 개수 (1~50) |
| max_chars | int | 1500 | `facts`의 **`content` 글자 수 합계** 상한 (100~8000). `event_at` 등 다른 필드는 세지 않는다 |

예산 적용 순서: 관련도 순으로 정렬 → `max_items`개까지 담되 `content` 합계가 `max_chars`를 넘기 전에 멈춘다 → 하나라도 빠지면 `truncated = true`. 기본값은 모델 연결 후 페르소나 담당과 조정한다.

## 3. 응답: MemoryContext

| 필드 | 타입 | 뜻 |
| --- | --- | --- |
| status | `ok` / `empty` / `unavailable` | 아래 표 |
| user_id, character_id | int | 요청 값 그대로 |
| facts | MemoryFact[] | 현재 유효한(active) 기억. `ok`일 때만 비어 있지 않다 |
| truncated | bool | 예산 때문에 일부 기억이 빠졌으면 true |
| message | str \| None | `unavailable`일 때 원인 |

### status 세 가지를 반드시 구분한다

| status | 뜻 | 페르소나 쪽 권장 처리 |
| --- | --- | --- |
| `ok` | 관련 기억이 있다 | facts를 프롬프트에 넣는다 |
| `empty` | 기억이 **없다** (정상) | "기억 없음"으로 답한다. "모른다"고 지어내지 않는다 |
| `unavailable` | 기억을 **확인할 수 없다** (DB 오류 등) | 기억을 아는 척하지 않는다. 필요하면 "지금 확인이 어렵다"는 취지로 답한다 |

`empty`와 `unavailable`을 같은 "빈 결과"로 취급하면, 장애 상황에서 캐릭터가 "너 면접 있다고 한 적 없는데?"라고 잘못 말할 수 있다.

### 언제 어떤 상태가 되나

| 상황 | status | facts |
| --- | --- | --- |
| 활성 기억이 1개 이상 있고 조회 성공 | `ok` | 있음 |
| 조회는 성공했지만 이 사용자·캐릭터의 활성 기억이 0개 (처음 대화, 전부 취소·삭제됨) | `empty` | 없음 |
| DB 연결 실패, 시간 초과, DATABASE_URL 미설정 등 **조회 자체가 안 됨** | `unavailable` | 없음 + `message`에 원인 |

`unavailable`은 "기억이 없다"가 아니라 "기억이 있는지 없는지 모른다"이다. 이때 페르소나 쪽은 최근 대화만으로 답하되, 기억에 대해 단정하지 않는다.

### MemoryFact

| 필드 | 타입 | 뜻 |
| --- | --- | --- |
| event_id | int | 사건 ID |
| version_id | int | 이 버전의 ID. 선제발화 예약 등 나중에 "아직 유효한가" 재확인에 쓴다 |
| version | int | 몇 번째 버전인지 |
| kind | `schedule` / `preference` / `fact` | 종류 |
| content | str | 자연어 사실. 프롬프트에 그대로 넣어도 되는 문장 |
| event_at | datetime \| None | 일정이면 시각(시간대 포함). 상대 표현("내일")은 페르소나 쪽에서 현재 시각과 비교해 만든다 |
| source_message_id | int | 근거 메시지. "네가 ~라고 했잖아" 같은 출처 언급에 쓸 수 있다 |
| pending_review | bool | 아래 설명 |

### pending_review의 뜻

이 사건에 **아직 반영하지 못한 정정 후보**가 있다는 표시다. 예: 사용자가 "그 면접 21일로 바뀌었어"라고 했는데 활성 면접이 두 개라 어느 것인지 특정하지 못해 보류 중인 경우. `facts`에는 **마지막으로 확정된 버전**(예: 19일)이 그대로 오되 `pending_review = true`가 붙는다.

- true면 그 사실을 단정하지 않는다. ("19일이라고 했었는데, 바뀌었을 수도 있지?")
- 보류가 해소되면(사용자가 확인해 주거나 정정이 반영되면) 다음 호출부터 false가 되고 내용이 갱신된다.
- 대부분의 기억은 false다.

### 프롬프트에 쓰는 필드 / 추적용 필드

| 프롬프트에 사용 | 추적·검증용 (프롬프트에 넣지 않음) |
| --- | --- |
| `content`, `event_at`(일정일 때), `kind`(선택), `pending_review` | `event_id`, `version_id`, `version`, `source_message_id` |

추적용 필드는 응답 로그·평가·선제발화 예약 확인에 쓴다. 페르소나 쪽은 받아서 보관만 하면 된다.

## 4. 예시

### 4.1 기억 있음 (면접 예시, 메시지 125 정정 후)

```json
{
  "status": "ok",
  "user_id": 1,
  "character_id": 1,
  "facts": [
    {
      "event_id": 1, "version_id": 4, "version": 2, "kind": "schedule",
      "content": "면접이 10월 21일로 변경, 시간은 동일",
      "event_at": "2026-10-21T14:00:00+09:00",
      "source_message_id": 125, "pending_review": false
    },
    {
      "event_id": 2, "version_id": 2, "version": 1, "kind": "preference",
      "content": "매운 음식을 잘 못 먹음",
      "event_at": null, "source_message_id": 101, "pending_review": false
    },
    {
      "event_id": 3, "version_id": 3, "version": 1, "kind": "preference",
      "content": "순한 로제 떡볶이는 좋아함",
      "event_at": null, "source_message_id": 101, "pending_review": false
    }
  ],
  "truncated": false,
  "message": null
}
```

19일 버전은 `superseded`라 오지 않는다. 사용자가 면접을 취소하거나 기억을 삭제하면 해당 사건은 목록에서 빠진다.

### 4.2 기억 없음

```json
{ "status": "empty", "user_id": 1, "character_id": 1, "facts": [], "truncated": false, "message": null }
```

### 4.3 검색 실패

```json
{ "status": "unavailable", "user_id": 1, "character_id": 1, "facts": [], "truncated": false,
  "message": "DB에 연결할 수 없습니다." }
```

## 5. 기억 모듈이 보장하는 것 / 하지 않는 것

보장한다:
- `facts`에는 요청한 사용자·캐릭터의, 삭제되지 않은, `active` 버전만 들어간다.
- 정정·취소·삭제는 반영된 다음 호출부터 바로 적용된다.
- `event_at`은 항상 시간대를 포함하고, 서비스 시간대(설정 `APP_TIMEZONE`, 기본 `Asia/Seoul`)로 표시된다. 예: `2026-10-19T14:00:00+09:00`. DB가 UTC로 돌려줘도 `05:00Z`처럼 내보내지 않는다. (S15P31C109-77)

하지 않는다:
- 사실을 문장으로 다듬거나 캐릭터 말투로 바꾸지 않는다. (페르소나 담당)
- 프롬프트 조립·토큰 계산을 하지 않는다. 예산(`max_items`, `max_chars`)만 지킨다.
- 안전 검사를 하지 않는다. (가드레일 담당)

## 6. 페르소나 담당 확인 결과 (2026-10-19, 김신정)

| 항목 | 결론 |
| --- | --- |
| 프롬프트에 쓸 필드 | `content`와 필요한 날짜(`event_at`)만. ID·출처·버전은 추적용으로 보관 |
| 예산 기본값 | `max_items=10`, `max_chars=1500`(content 합계)로 시작. 실제 모델 연결 후 조정 |
| `pending_review` | 단정하지 않는 표현으로 처리 |
| `unavailable` | 최근 대화만으로 답변. 기억에 대해 단정하지 않음 |
| `query` 없는 호출 | 우선 `query` 있는 대화부터 구현. 선제발화용 조회는 추후 협의 |
| 호출 방식 | 함수 호출 기본. 최종 형태는 백엔드·인프라 구조에 맞춰 조정 |

## 7. 추후 협의할 것

- 선제발화 메시지 생성 시 기억 조회 방식 (`query` 없음, 일정 중심)
- 모델 연결 후 예산 기본값 재조정
- 관련도 정렬 기준 (S15P31C109-82 의미 검색 도입 시)
