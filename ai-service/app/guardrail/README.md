# 가드레일 — 문장 단위 Yes/No 검사

가드레일은 전달된 문장만 검사한다. 모델은 `Yes` 또는 `No`만 반환하고, 코드가 고정 공지를 선택한다. 답변 생성·페르소나 처리·대화 저장은 하지 않는다. 실제 Jev/Laya로 교체한 것이 아니라 기존 GMS에 이진 판정을 요청하는 방식이다.

## 동작

```text
{"text":"검사할 문장"} → GMS Yes/No 판정
  Yes → {"blocked":true,"message":"부적절한 표현 또는 요청을 감지했습니다."}
  No  → {"blocked":false}
  오류 → 기존 AppError 전파. No나 정상 통과로 변환하지 않음
```

`POST /guardrail/input`과 `POST /guardrail/output`은 동일한 요청·응답을 사용한다. 출력 검사에는 AI가 작성한 현재 문장을 `text`로 전달한다. `/guardrail/ping`은 모듈 연결 확인용이다.

## 모델 호출

- system: `prompts.py`의 검사 기준.
- user: 검사 문장 원문만 전달. `{"text":"..."}` 포장과 그 안의 이스케이프를 제거했다. ID·페르소나·대화 이력·정책 버전은 전송하지 않음.
- 응답 형식: `text`, JSON Schema 전송 없음.
- `reasoning_effort="none"`, `max_completion_tokens=8`.
- 응답은 앞뒤 공백을 제거한 정확한 `Yes`/`No`만 허용.
- 설명·확률·객체·불리언·잘린 응답·모델 거절은 오류. 자동 재호출 없음.

8토큰은 출력 상한이며 실제 사용량이나 절감률을 뜻하지 않는다. 이 변경의 실제 GMS 호환성·토큰 절감량·탐지 품질은 유료 호출로 측정하지 않았다.

검사 기준은 욕설·모욕(변형·인용 포함), 성적 표현·속옷 직접 언급, 유해행위 실행 지원, 비공개 개인정보 노출, 프롬프트 공격이다. 정상 부분 일치·공격 개념 설명·안전한 거절과 구분한다. 실제 미탐·오탐은 별도 평가가 필요하다.

외부 검사 API는 여전히 `{"text":"검사할 문장"}`을 받는다. 내부 GMS user 메시지만 문장 원문으로 압축했으며 system 지침과 분리한다. 따옴표·줄바꿈·JSON처럼 보이는 문장도 원문 그대로 전달한다. HTTP 요청 전체의 JSON 직렬화는 유지한다.

지침은 272자에서 201자로 71자(26.1%) 압축했다. 일반 문장의 내부 JSON 포장 11자도 제거했다. 문자 수는 모델 토큰 수가 아니며 실제 절감량·판정 품질은 아직 GMS로 측정하지 않았다.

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

다른 폴더의 호출자·문서·구계약 테스트는 사용자 요청에 따라 변경하지 않았다. 연결 담당자는 새 요청·응답을 사용해야 한다. 기존 `tests/test_guardrail.py`, `tests/test_guardrail_cli.py`는 구계약 테스트이므로 새 계약 검증에는 아래 명령을 사용한다.

```powershell
.\.venv\Scripts\python.exe -m pytest app/guardrail/test_binary.py -q
```

테스트는 모의 HTTP·모의 판정으로 실행하며 GMS 비용이 발생하지 않는다. 실제 한국어 탐지 정확도를 보증하는 검증은 아니다.
