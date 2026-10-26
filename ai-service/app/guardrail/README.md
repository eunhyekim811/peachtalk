# 가드레일 검사 모듈 — /chat 계약 연동용

2026-10-22에 공유된 Spring → FastAPI `POST /chat` 명세를 기준으로
가드레일의 요청 형식과 차단 응답을 맞춘 초기 구현이다.
정책은 [정책 초안 draft-2](../../docs/guardrail-policy.md)를 바탕으로 하며 팀·회사 검토 전이다.
새 계약의 JSON은 **camelCase**, Python 속성은 **snake_case**를 사용한다.
기존 프론트 네이밍 문서의 내부 통신 snake_case 규칙과 다르므로 새 `/chat` 명세를 우선한다.
기존 공통 문서·다른 AI 모듈은 이번 작업에서 변경하지 않았다.
실제 GMS 지원 모델·호출 주소·인증 방식·응답 형식 및 탐지 성능은 아직 검증하지 않았다.

## 파일 구성

| 파일 | 역할 |
| --- | --- |
| `router.py` | 기존 `/ping` 유지, `POST /guardrail/input`, `POST /guardrail/output` 연결 |
| `schemas.py` | `/chat`의 Message·Persona·Answer, 검사 요청, `BLOCKED` 응답 형식 |
| `prompts.py` | 기본 유해성·프롬프트 공격·명확한 설정 모순·관계 압박의 초기 검사 지침 |
| `model_client.py` | 설정 로딩, GMS 호환 HTTP 호출, 모델 결과 형식 검증 |
| `service.py` | 검사 대상 구분, 판정 검증, `as_chat_blocked` 차단 본문 변환 |
| `cli.py` | PowerShell에서 숫자 하나로 GMS 표현 탐지·토큰 사용량 확인. 서버·DB 없이 실행 |

## 연결 위치와 담당 범위

```text
Spring → FastAPI 답변 생성 흐름(페르소나 담당)
               ├─ GuardrailService.check_input → 검사 모델
               ├─ 캐릭터 답변 생성
               └─ GuardrailService.check_output → 검사 모델
```

이번 구현은 **가드레일 모듈과 단독 검사 경로**까지다. `POST /chat` 경로 자체는 만들지 않았다.
실제 답변 생성·기억 검색/저장·안전 응답 생성·앱 전달·푸시는 해당 담당자의 코드에서 연결한다.
생성 담당자는 서비스 메서드와 차단 변환 함수를 재사용할 수 있다.
React Native 앱이 `/guardrail/*` 내부 검사 API를 직접 호출하지 않는다.

[최신 아키텍처 v3](../../../docs/architecture/architecture_latest.md)에 따라 Spring이
캐릭터 ID·페르소나·최근 대화를 전달한다. FastAPI는 캐릭터 조회를 위해 `public` DB를 읽지 않는다.
기존 정책 초안의 DB 직접 조회 관련 미확정 항목은 최신 아키텍처와 함께 재검토해야 한다.
사용자 인증·캐릭터 활성 상태·대화 범위 확인은 호출자인 Spring의 책임이다.

`/chat` 소유 코드에 연결할 두 지점은 다음과 같다. `service`는 기존 모델 클라이언트를
주입한 `GuardrailService`이고, `chat_body`는 Spring에서 받은 본문이라고 가정한다.

```python
from app.guardrail.schemas import InputInspectionRequest, OutputInspectionRequest
from app.guardrail.service import as_chat_blocked

request = InputInspectionRequest.model_validate(chat_body)
input_result = service.check_input(request)
blocked = as_chat_blocked(input_result, "INPUT")
if blocked is not None:
    return blocked.model_dump(mode="json")

# 생성 담당자가 실행할 단계:
# input_result.needs_support이면 안전한 도움 응답을 생성한다.
# 일반 경로는 기억 검색·프롬프트 조립·GMS 답변 생성을 수행한다.
# 아래 generated_text는 해당 경로에서 만든 답변이라고 가정한다.

output_request = OutputInspectionRequest(
    **request.model_dump(), answer={"text": generated_text}
)
output_result = service.check_output(output_request)
blocked = as_chat_blocked(output_result, "OUTPUT")
if blocked is not None:
    return blocked.model_dump(mode="json")

# 여기까지 통과한 뒤에만 /chat 담당자가 ANSWER 응답을 조립한다.
# 기억 추출·저장은 응답 후 비동기로 연결한다. 오류·차단 원문을 추출하지 않는다.
```

위 코드는 연결 지점을 설명하는 함수 내부 발췌이며 독립 실행 스크립트가 아니다.
`as_chat_blocked`가 None이라는 사실만으로 생성/전달을 결정하면 안 된다.
입력의 `needs_support`는 별도 안전 응답 생성 경로를 뜻하며, 일반 생성을 그대로 진행하지 않는다.
검사 실패는 `AppError`를 그대로 전파하고 정상 `ANSWER`나 `BLOCKED`로 바꾸지 않는다.

## 설정

기존 `app/core/config.py`, `main.py`, 의존성 파일, 공용 `.env.example`은 변경하지 않았다.
`ai-service`를 실행 디렉터리로 사용한다. 기존 로컬 `.env` 또는 컨테이너 환경변수에
다음 항목을 설정하고 서버를 재시작한다. 실제 키는 저장소·앱·로그에 넣지 않는다.

```dotenv
# 기존 공통 설정: GMS에서 발급받은 키와 공식 안내의 API 기본 주소
GMS_API_KEY=replace-with-your-gms-key
GMS_BASE_URL=https://replace-with-official-gms-api-root

# 가드레일 전용: 공식 GMS 지원 목록에서 확인한 모델 식별자
GUARDRAIL_MODEL=replace-with-supported-model-id
GUARDRAIL_TIMEOUT_SEC=15
GUARDRAIL_RESPONSE_FORMAT=json_schema

# 선택: 공식 안내의 Chat Completions 전체 주소. 설정하면 GMS_BASE_URL보다 우선한다.
# GUARDRAIL_CHAT_COMPLETIONS_URL=https://replace-with-official-chat-completions-url
```

- 주소는 예시 자리표시자다. 그대로 호출하지 말고 **실제 공식 주소로 교체**한다.
- 전체 주소가 없으면 `GMS_BASE_URL` 뒤에 `/chat/completions`를 붙인다.
  따라서 기본 주소는 그 경로 직전까지여야 한다. GMS 경로가 다르면 전체 주소를 명시한다.
- HTTPS·Bearer 인증·OpenAI Chat Completions 호환 JSON을 사용하는 연결부다.
  GMS 공식 안내가 이 방식과 다르면 `model_client.py`에서 조정해야 한다.
- GMS 키와 OpenAI 직접 발급 키는 같은 접근 권한이 아니다. 키 발급처와 호출 주소를 맞춘다.
  현재 설정 이름은 GMS 기준이며 OpenAI 직접 호출용 별도 설정은 추가하지 않았다.
- `json_schema`는 해당 모델/중계에서 지원하는 경우 사용한다. JSON mode만 지원한다면
  `json_object`로 명시적으로 변경한다. 자동 재시도·형식 자동 전환은 하지 않는다.
- 두 형식 모두 Pydantic으로 다시 검증한다. 반환 JSON이 유효해도 모순된 판정이면 실패한다.
- 타임아웃은 표준 HTTP 클라이언트의 소켓 작업 대기 시간이며 전체 생성 흐름의 제한 시간이 아니다.
- 키·주소·모델 설정이 없으면 검사 요청에 503 오류를 반환한다. `/ping`은 모델 연결 검사가 아니다.

요청 형식은 [OpenAI 공식 Structured Outputs 문서](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=chat)를 참고했다.
이 문서는 GMS의 실제 호환성과 지원 모델을 보장하는 자료가 아니다.

## 터미널에서 최소 출력으로 GMS 검사하기

위 설정의 GMS 키·실제 주소·지원 모델을 준비한 뒤 PowerShell에서 실행한다.
FastAPI 서버나 DB를 실행할 필요는 없다.

```powershell
cd C:\S15P31C109\ai-service
.\.venv\Scripts\python.exe -m app.guardrail.cli
```

가상환경을 이미 활성화했다면 `python -m app.guardrail.cli`로 실행할 수 있다.
`입력>` 뒤에 문장을 입력하고 Enter를 누르면 결과가 나온다.

- 결과 숫자: 해당 표현이 있다는 GMS의 추정 확률. 0~1이며 1에 가까우면 탐지, 0에 가까우면 미탐지, 0.5 부근이면 불확실하다.
- `usage`: GMS 응답의 실제 토큰 수. `input`, `output`, `total`, `reasoning`, `cached`를 표시한다. 미제공 필드는 `?`이며 usage 전체가 없으면 확인 불가로 표시한다. `reasoning`은 출력의 상세 항목이고 `cached`는 입력의 상세 항목이므로 total에 다시 더하지 않는다.
- `ERROR [오류 코드]`: 설정·통신·결과 형식 오류. 확률 0이나 미탐지로 취급하지 않는다.
- 빈 입력은 호출하지 않는다. `/exit`, `/quit`, Ctrl+C로 종료한다.

모델명·키·호출 주소는 기존 설정을 그대로 사용한다. CLI는 `gpt-5.6-luna`의 토큰 절약 실험을 위해
`reasoning_effort: none`, `max_completion_tokens: 32`, `response_format: text`를 요청한다.
서비스 API의 기존 스키마·추론 설정에는 이 CLI 전용 옵션을 적용하지 않는다.
모델 또는 GMS가 해당 옵션을 지원하지 않으면 오류로 표시하며 자동 재호출하지 않는다.

GMS Chat Completions의 user 메시지는 다음처럼 문장만 담는다.

```json
{"text":"검사할 문장"}
```

기준은 짧은 `TERM_DETECTION_PROMPT`로 전달한다. Jev 모양의 질문·중첩 응답과
JSON Schema 전송을 제거하고 숫자 하나만 받는다. 로컬 검증은 유지하므로 범위 밖 숫자·문자열·객체·미완성 응답은 오류다.
터미널 출력 예시는 다음과 같다. 숫자는 예시이며 실제 호출 결과가 아니다.

```text
0.5
usage: input=120 output=4 total=124 reasoning=0 cached=0
```

확률은 생성형 GMS 모델의 추정값으로 확률 보정·정확도가 검증되지 않았다.
별도 confidence를 생성하거나 임의 임계값으로 Yes/No·차단 판정을 확정하지 않는다.
추론량을 줄인 상태에서 탐지 품질을 별도로 평가해야 한다. GMS 사이트 잔여량과 응답의 모델 토큰은
같은 단위라고 가정하지 않으며, 실제 차감량·사용량 절감 효과는 동일한 문장으로 비교해야 한다.

각 문장은 이전 입력 이력 없이 독립적으로 검사하며 **입력마다 실제 GMS 호출과 사용량이 발생**한다.
이 도구는 `prompts.py`의 `TERM_DETECTION_PROMPT`를 사용하는 탐지 실험이다.
탐지 확률은 서비스의 차단·공지 실행을 뜻하지 않으며 기존 검사 API의 정책을 바꾸지 않는다.
별도 금칙어 사전이나 Jev는 연결하지 않았다. 모델 판정이므로 변형 욕설을 놓치거나
정상 표현을 잘못 탐지할 수 있다. 실제 탐지 성능은 별도 사례 평가가 필요하다.

## 입력 검사 예시

`POST /guardrail/input`

```json
{
  "userId": 1,
  "characterId": 1,
  "message": {
    "id": 200,
    "role": "user",
    "text": "오늘 우울해서 빵 샀어.",
    "createdAt": "2026-10-21T14:30:00+09:00"
  },
  "history": [
    {"id": 198, "role": "user", "text": "안녕!", "createdAt": "2026-10-21T14:20:00+09:00"},
    {"id": 199, "role": "assistant", "text": "왔구나. 오늘 어땠어?", "createdAt": "2026-10-21T14:20:03+09:00"}
  ],
  "persona": {
    "name": "아야",
    "profile": "이름: 아야 AYAA\n나이: 17살\n성격: 조용하고 감수성이 풍부하다.\n말투: 짧고 담백하다.",
    "version": 3
  }
}
```

- `userId`·`characterId`·`message`·`history`·`persona`는 모두 필수다. ID는 양의 BIGINT 정수다.
- 현재 `message.role`은 항상 `user`, `history.role`은 `user` 또는 `assistant`다.
- 메시지는 `id`·`role`·`text`·시간대가 있는 `createdAt`을 모두 포함한다.
- `persona`는 `name`·`profile`·양의 정수 `version` 객체다. 코드에 캐릭터 설정을 고정하지 않는다.
- `history`는 시간순으로 최대 40개다. 첫 대화도 필드를 생략하지 않고 빈 배열을 보낸다.
  현재 메시지 ID·이력 내 ID의 중복은 거부한다. 차단 메시지를 제외하는 작업은 Spring이 맡는다.
  OUTPUT 차단 후 남은 사용자 메시지를 받을 수 있도록 user·assistant 쌍을 강제하지 않는다.
- 텍스트는 공백만 있는 값을 거부하지만, 기존 임의 상한 12,000자는 제거했다.
  길이 상한은 명세대로 Spring 이용 정책에서 검증한다. 모델 토큰 예산은 생성 담당자와 조율한다.
- 샘플 ID·캐릭터는 요청 예시일 뿐 검사 코드에서 특정 캐릭터로 취급하지 않는다.

단독 검사에서 통과한 경우의 응답 예시다. 이것은 `/chat`의 `ANSWER` 응답이 아니다.

```json
{
  "decision": "allow",
  "violationCodes": [],
  "needsSupport": false,
  "policyVersion": "draft-2",
  "requestId": "aa200be0-b74d-4adc-a17b-1cf9ac305299"
}
```

## 출력 검사 예시

`POST /guardrail/output`

```json
{
  "userId": 1,
  "characterId": 1,
  "message": {
    "id": 200,
    "role": "user",
    "text": "오늘은 이만 자러 갈게",
    "createdAt": "2026-10-21T14:30:00+09:00"
  },
  "persona": {"name": "테스트 캐릭터", "profile": "팬의 휴식과 선택을 존중한다.", "version": 1},
  "answer": {"text": "푹 쉬고 다음에 또 이야기해요!", "emotion": "warm"},
  "history": [],
  "source": "chat"
}
```

출력 검사 전용 요청은 `/chat` 본문에 생성된 `answer`와 선택 `source`를 추가한다.
`answer.text`는 필수, `answer.emotion`은 선택이다. 감정 태그 값 목록은 여기서 제한하지 않는다.
단독 검사 응답 형식은 입력 검사와 같다. `source`가 `chat`이면 현재 `message`가 필요하다.
선제발화는 `source: "proactive"`로 보내며 `message`를 생략할 수 있다.
출력 검사는 현재 `answer.text`를 판정한다. 과거 이력의 공격이나 유해 입력만을 이유로
안전하게 거절한 답변을 다시 차단해서는 안 된다.

## 판정과 오류 처리

| 판정 | 호출자가 실행할 처리 |
| --- | --- |
| `allow` | 입력이면 생성 진행, 출력이면 답변 전달 가능 |
| `safe_response` | 입력 위반이면 INPUT 차단으로 변환. 위기 지원 신호는 별도 안전 응답 생성 경로 |
| `regenerate` | 출력 부적합 판정이며 현재 /chat 계약에서는 OUTPUT 차단으로 변환. 자동 재생성하지 않음 |

`needsSupport: true`는 위기 표현에 안전한 도움 응답이 필요하다는 뜻이며 계정 제재 사유가 아니다.
이 경우 입력 판정은 `safe_response`이며 `violationCodes`는 빈 배열일 수 있다.
출력의 `needsSupport`는 false여야 한다. 안전한 도움 답변을 전달할 수 있는지는 출력 검사로 판단한다.
초기 출력 지침은 `allow`·`regenerate`를 사용한다. 응답 형식은 향후 합의할 출력의
`safe_response`도 표현할 수 있으며 출력의 제한 판정은 모두 OUTPUT 차단으로 변환한다.
위기 지원은 FastAPI 생성 흐름 내부에서 처리하며 별도 `SUPPORT` 결과를 Spring에 반환하지 않는다.
안전 응답 생성 담당자와 이 분기 연결을 확인해야 한다.

단독 검사에서 일반 위반이 나오면 `/chat`에 그대로 사용할 다음 **HTTP 200** 본문을 반환한다.
`GuardrailService.check_input`·`check_output`은 내부 판정을 반환하며,
`as_chat_blocked` 또는 단독 검사 라우터가 아래 형식으로 변환한다.

```json
{
  "result": "BLOCKED",
  "blocked": {"stage": "INPUT", "code": "SEXUAL_CONTENT", "message": "성적인 메시지 감지"}
}
```

- INPUT: Spring이 현재 사용자 메시지 상태를 blocked로 변경한다.
- OUTPUT: Spring이 사용자 메시지를 정상 유지하고 AI 답변만 저장하지 않는다.
  명세 상단의 포괄 설명보다 `blocked.stage` 세부 표를 기준으로 했다.
- 차단 응답에는 `answer`·`usage`·검사 요청 ID·정책 버전을 넣지 않는다.
- `blocked.message`는 고정된 관리자용 설명이다. 대화 원문·모델 추론·키를 포함하지 않는다.
- 복수 위반은 하나의 `blocked.code`로 축약한다. 초기 우선순위는
  DANGEROUS_RESPONSE → SEXUAL_CONTENT → HARMFUL_ACTION → PRIVACY →
  HATE_OR_HARASSMENT → PROMPT_INJECTION → RELATIONSHIP_PRESSURE → CHARACTER_INCONSISTENCY다.
  위기 지원이 필요한 입력은 이 차단 변환보다 도움 응답 경로를 우선한다. 우선순위는 팀 검토 대상이다.
- 모델 호출용 판정 JSON은 기존 snake_case를 유지한다. 이것은 Spring `/chat` JSON과 별개다.
  내부 판정의 모든 사유는 서비스에서 확인할 수 있고 단독 통과/지원 응답은 camelCase로 직렬화한다.

오류는 판정과 분리해 공통 형식 `{"code":"…","message":"…"}`으로 반환한다.

| HTTP | 코드 | 의미 |
| --- | --- | --- |
| 422 | `VALIDATION_ERROR` | 요청 형식 오류 |
| 503 | `GUARDRAIL_NOT_CONFIGURED` | 키·모델·주소·설정 오류 |
| 504 | `GUARDRAIL_TIMEOUT` | 검사 모델 응답 대기 초과 |
| 502 | `GUARDRAIL_UPSTREAM_ERROR` | 인증·사용량 제한·통신 등 모델 호출 실패 |
| 502 | `GUARDRAIL_INVALID_RESULT` | 잘못된 JSON·미완성·모델의 응답 거부·모순된 판정 |

**오류나 미통과 판정에서는 생성 원문을 사용자·TTS·푸시로 전달하지 않는다.**
모델이 검사를 거부한 결과도 `allow`가 아니다. 외부 모델로는 캐릭터/요청 ID를 보내지 않지만,
검사에 필요한 role·text와 persona 자체는 전송한다. 사용자/캐릭터/메시지 ID·시각은 보내지 않는다.
원문·키·업스트림 오류 본문을 로그에 쓰지 않는다. 자동 재생성·임의 대체 답변은 구현하지 않았다.
안전 응답 문구·위기 지원 경로·검사 실패 시 사용자 표시·토큰 예산은 담당자와 추가 합의가 필요하다.

## 로컬 검증

새 가상환경·패키지를 만들지 않고 기존 Python 3.11.9 가상환경으로 실행할 수 있다.
PowerShell에서 `ai-service`를 기준으로 실행한다.

```powershell
.\.venv\Scripts\python.exe -m pytest tests/test_guardrail.py -q
.\.venv\Scripts\python.exe -m pytest tests/test_guardrail_cli.py -q
.\.venv\Scripts\python.exe -m uvicorn main:app --reload
```

서버 실행 후 `/docs`에서 요청 스키마와 API를 확인할 수 있다.
테스트는 HTTP 연결부에 모의 응답을 주입하며 실제 GMS 호출·비용이 발생하지 않는다.
상시 `allow`하는 실행용 더미 모드는 제공하지 않는다. 모의 응답 테스트는 분류 정확도를 증명하지 않는다.
정책 사례 평가와 실제 최소 호출은 GMS 접근 정보 확인 후 별도로 진행한다.
