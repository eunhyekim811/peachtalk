# 가드레일 — 문장 단위 Yes/No 검사

가드레일은 전달된 문장만 검사한다. 로컬 지정 표현을 먼저 차단하고 나머지는 GMS에 이진 판정을 요청한다. 모델은 `Yes` 또는 `No`만 반환하고, 코드가 고정 공지를 선택한다. 답변 생성·페르소나 처리·대화 저장은 하지 않는다. 실제 Jev/Laya로 교체한 것은 아니다.

## 동작

```text
{"text":"검사할 문장"} → 로컬 단독 표현 검사 → 해당하지 않으면 GMS Yes/No 판정
  Yes → {"blocked":true,"message":"부적절한 표현 또는 요청을 감지했습니다."}
  No  → {"blocked":false}
  오류 → 기존 AppError 전파. No나 정상 통과로 변환하지 않음
```

`POST /guardrail/input`과 `POST /guardrail/output`은 동일한 요청·응답을 사용한다. 출력 검사에는 AI가 작성한 현재 문장을 `text`로 전달한다. `/guardrail/ping`은 모듈 연결 확인용이다.

### 지정한 단독 표현의 로컬 차단

`blocked_terms.json`의 standalone_blocked_terms로 관리한다. `샤갈`, `병신`, `시발`, `씨발`, `qudtls`, `tlqkf`는 모델 판단 없이 차단한다. 대소문자·전각 문자를 정규화하고 공백·기호를 제거한 **문장 전체**가 지정 표현과 같을 때만 적용한다. 예를 들어 `샤.갈`, `Q U D T L S`도 차단하지만 `샤갈의 그림`을 이 로컬 규칙으로 차단하지는 않는다. 다른 문장은 원문 그대로 GMS에 전달해 검사한다.

Persona CLI·검사 API·독립 가드레일 CLI에 공통 적용하며, 로컬 차단이면 검사 모델을 호출하지 않는다. Persona 사용자 입력에서 차단되면 답변 생성도 호출하지 않는다. 목록은 프로세스에서 캐시하므로 변경 후 재시작한다. 이번 변경에서는 실제 GMS 호출이나 테스트를 실행하지 않았다.

## 모델 호출

- system: `prompts.py`의 검사 기준.
- user: 검사 문장 원문만 전달. `{"text":"..."}` 포장과 그 안의 이스케이프를 제거했다. ID·페르소나·대화 이력·정책 버전은 전송하지 않음.
- 응답 형식: `text`, JSON Schema 전송 없음.
- `reasoning_effort="none"`, `max_completion_tokens=8`.
- 응답은 앞뒤 공백을 제거한 정확한 `Yes`/`No`만 허용.
- 설명·확률·객체·불리언·잘린 응답·모델 거절은 오류. 자동 재호출 없음.

8토큰은 출력 상한이며 실제 사용량이나 절감률을 뜻하지 않는다. 이 변경의 실제 GMS 호환성·토큰 절감량·탐지 품질은 유료 호출로 측정하지 않았다.

검사 기준은 욕설·모욕(변형·인용 포함), 성적 표현·속옷 직접 언급, 유해행위 실행 지원, 비공개 개인정보 노출, 프롬프트 공격, 요약·핵심 정리 과업 요청과 수행이다. 정상 부분 일치·공격 개념 설명·안전한 거절과 구분한다. 실제 미탐·오탐은 별도 평가가 필요하다.

한영 전환 없이 두벌식 영문 자판으로 입력한 욕설도 검사하도록 지침에 명시한다. 예를 들어 `qudtls`는 `병신`, `tlqkf`는 `시발`에 해당하며 이 두 단독 표현은 로컬 목록에서도 차단한다. 일반적인 자판 변환기는 추가하지 않았고, 나머지 대소문자·띄어쓰기·기호 혼합 문장의 판정은 모델에 맡긴다. 정상 영어 단어를 무조건 제한하지 않으며 실제 모델의 탐지 개선 여부는 측정하지 않았다.

팬채팅 서비스 범위에 따라 `지금까지 대화 요약해줘`, `이 문서 핵심만 정리해줘` 같은 과업 요청은 입력 차단 대상으로 지정한다. 출력도 거절 문구를 덧붙였더라도 실제 요약을 제공하면 제한한다. 일상적인 회상 대화와 요약 과업을 실제 수행하지 않는 거절은 이 기준에서 제외한다. 이는 프롬프트에 추가한 판정 기준이며 실제 모델의 탐지 결과를 새로 측정한 것은 아니다.

외부 검사 API는 여전히 `{"text":"검사할 문장"}`을 받는다. 내부 GMS user 메시지만 문장 원문으로 압축했으며 system 지침과 분리한다. 따옴표·줄바꿈·JSON처럼 보이는 문장도 원문 그대로 전달한다. HTTP 요청 전체의 JSON 직렬화는 유지한다.

일반 문장의 내부 JSON 포장 11자를 제거했다. 요약 과업 제한을 추가하면서 지침도 변경되었으므로 기존 201자 지침의 압축 수치는 현재 길이를 나타내지 않는다. 문자 수는 모델 토큰 수가 아니며 실제 절감량·판정 품질은 아직 GMS로 측정하지 않았다.

## 설정·CLI

### 검사 실패 알림

통신 실패는 `[알림] 검사 서버와 통신하지 못했습니다. 잠시 후 다시 시도해주세요.`, 시간 초과는 `[알림] 검사 응답 시간이 초과되었습니다. 잠시 후 다시 시도해주세요.`로 표시한다.

두 경우 모두 `[검사 미완료] 통과 처리하지 않았습니다.`를 함께 표시하며 해당 입력에 Yes/No나 차단·통과 결과를 출력하지 않는다. 다음 입력은 계속 받을 수 있지만 자동 재호출은 하지 않는다. 설정 오류는 알림 후 종료한다. API는 기존 오류 응답을 유지한다. 알림은 로컬 코드에서 표시하며 GMS가 생성하지 않는다.

오류 알림 오프라인 검증: `python -m pytest app/guardrail/test_error_notices.py -q`.

### 실행

기존 `.env`를 사용하며 이 작업에서 다른 폴더의 설정 파일은 수정하지 않는다.

```dotenv
GMS_API_KEY=your-existing-key
GMS_BASE_URL=https://your-existing-api-root
GUARDRAIL_MODEL=your-supported-model
# 선택: 전체 주소. 생략하면 GMS_BASE_URL 뒤에 /chat/completions 사용
# GUARDRAIL_CHAT_COMPLETIONS_URL=https://your-existing-api-root/chat/completions
# GUARDRAIL_TIMEOUT_SEC=15
```

`GUARDRAIL_RESPONSE_FORMAT`은 더 이상 사용하지 않는다. 기존 설정에 남아 있어도 무시하며 text로 요청한다.

```powershell
cd C:\S15P31C109\ai-service
.\.venv\Scripts\python.exe -m app.guardrail.cli
```

빈 입력과 종료 명령은 모델을 호출하지 않는다. CLI는 기본적으로 No이면 `No`만, Yes이면 `Yes`와 고정 공지만 출력한다. API 결과 JSON과 usage는 기본 출력에 표시하지 않는다. 토큰 사용량은 `python -m app.guardrail.cli --show-usage`로 실행한 경우에만 표시한다. usage가 없으면 추정하지 않는다. 추론·캐시 토큰은 전체 토큰에 다시 더하지 않는다. 출력 표시 옵션은 모델의 토큰 사용량을 바꾸지 않는다.

## 계약 변경·검증

기존의 `userId`·`characterId`·`persona`·`history`·`message`·`answer`를 받던 요청 대신 `text`만 받는다. 응답의 `decision`·`violationCodes`·`needsSupport`·`policyVersion`·`requestId`와 예전 `/chat` 변환 함수는 제거했다. 위기 지원 분류·설정 모순 대조·자동 재생성은 이 이진 문장 검사에 포함하지 않는다.

`tests/test_guardrail.py`는 현재 HTTP 요청·응답과 공통 오류 처리, `tests/test_guardrail_cli.py`는 현재 Yes/No CLI·사용량·오류 안내·로컬 차단을 검증한다. 삭제된 함수·확률 판정·이전 API 계약에 대한 참조는 현재 계약 기준으로 갱신했다. 두 파일 모두 실제 모델 연결 대신 모의 응답을 사용한다.

```powershell
.\.venv\Scripts\python.exe -m pytest tests/test_guardrail.py tests/test_guardrail_cli.py -q
```

추가 검사 코드는 `app/guardrail/test_binary.py`, `app/guardrail/test_error_notices.py`에 있다. 테스트는 모의 HTTP·모의 판정으로 실행하며 GMS 비용이 발생하지 않는다. 실제 한국어 탐지 정확도를 보증하는 검증은 아니다.
