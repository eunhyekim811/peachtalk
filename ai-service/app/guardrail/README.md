# 가드레일 — 문장 단위 차단 여부·사유 검사

가드레일은 전달된 문장만 검사한다. 로컬 목록에서 참고 후보를 찾고, 전체 원문과 후보를 GMS에 전달해 차단 여부와 짧은 사유를 요청한다. 후보 유무와 관계없이 GMS가 최종 판단한다. 모델은 `blocked`와 `reason`을 가진 JSON 객체를 반환하고, 코드가 고정 공지를 선택한다. 답변 생성·페르소나 처리·대화 저장은 하지 않는다. 실제 Jev/Laya로 교체한 것은 아니다.

## HTTP 연결 재사용

`model_client.py`는 HTTPX의 동기 `Client`를 유지하고 입력·출력 검사에서 같은 연결 풀을 재사용한다. 첫 검사에서 풀을 만들고, 이후 요청은 유효한 연결이 있으면 재사용한다. 최대 연결 20개·유휴 연결 최대 10개·유휴 만료 120초로 제한한다. 서버·프록시가 먼저 연결을 닫거나 연결이 만료되면 다음 요청은 새 연결을 만든다. HTTPX 기본 전송의 연결 재시도 횟수는 0이며 검사 오류를 이유로 자동 재호출하지 않는다.

검사 API는 프로세스 안에서 같은 모델 클라이언트를 공유하고 서버 lifespan 종료 시 닫는다. Persona CLI와 독립 가드레일 CLI도 종료·중단 시 풀을 닫는다. 설정 변경은 프로세스 재시작 후 반영한다. HTTPS 주소 검증·기본 SSL 인증서 검증·리다이렉트 차단·응답 크기 제한을 유지한다. 요청마다 인증·검사 지침·현재 본문을 새로 구성하며 이전 요청의 본문이나 응답 쿠키를 다음 검사 요청에 합치지 않는다. 판정 JSON 계약과 콘솔 표시·CSV 기록 정책은 연결 재사용과 독립적이다.

실제 GMS의 연결 유지 정책·지연 개선 폭은 추가 호출로 측정하지 않았다. 연결 재사용과 서버가 닫은 뒤의 새 연결은 로컬 HTTP 서버로 검증했다.

## 동작

```text
{"text":"검사할 문장"} → 로컬 후보 추출 → 원문 + 후보를 GMS에 전달 → 차단 여부·사유 판정
  차단 → {"blocked":true,"reason":"적용한 제한 기준과 이유","message":"부적절한 표현 또는 요청을 감지했습니다."}
  통과 → {"blocked":false}
  오류 → 기존 AppError 전파. 정상 통과로 변환하지 않음
```

`POST /guardrail/input`과 `POST /guardrail/output`은 동일한 요청·응답을 사용한다. 출력 검사에는 AI가 작성한 현재 문장을 `text`로 전달한다. `/guardrail/ping`은 모듈 연결 확인용이다.

### 로컬 목록에서 참고 후보 추출

`candidate_terms.json`의 `candidate_terms`로 관리한다. 사용자가 제공한 `버블 단어.txt`에서 제목·빈 줄·중복을 제거하고 기존 지정 표현과 추가 참고 표현을 합쳐 2,720개 항목을 저장했다. 추가 참고 표현에는 두벌식으로 `바보`에 해당하는 `qkqh`를 포함한다. 원본 다운로드 파일에 대한 실행 시 의존성은 없다. 이 목록은 참고 자료이며 서비스의 차단 정책을 추가하지 않는다. 예를 들어 일반 명사·정상 표현도 포함돼 있으므로 목록 일치만으로 차단하지 않는다.

`term_candidates.py`가 NFKC·대소문자 정규화와 공백·기호 제거를 거쳐 부분 일치 후보를 찾는다. 같은 방식으로 정규화되는 목록 항목은 실행 시 중복 제거한다. 긴 표현부터 최대 32개 후보만 전달한다. 후보를 많이 포함한 문장에서도 목록 전체를 보내지 않으며, 원문은 자르거나 정규화하지 않고 그대로 보존한다.

예를 들어 `닭볶음탕`에서는 `음탕`을 후보로 찾지만, GMS에는 정상 단어 일부의 일치만으로 차단하지 말라고 지시한다. `샤갈`, `Q U D T L S`도 즉시 차단하지 않고 후보와 원문을 GMS에 보낸다. 후보가 없거나 상한 때문에 일부 후보가 제외돼도 원문 전체는 기존 제한 기준으로 검사한다. 목록에 없는 우회 표현도 GMS 검사 대상이다.

Persona CLI·검사 API·독립 가드레일 CLI에 공통 적용한다. 로컬 즉시 차단 함수·설정·고정 사유는 제거했다. GMS가 사용자 입력을 차단하면 Persona 생성은 호출하지 않는다. 후보 목록은 프로세스에서 캐시하므로 변경 후 재시작한다. 목록을 읽을 수 없으면 설정 오류로 처리하며 정상 통과로 바꾸지 않는다. 실제 GMS 호출은 하지 않고 모의 응답으로 검증했다.

## 모델 호출

- system: `prompts.py`의 검사 기준.
- user: `{"text":"검사할 원문","candidate_terms":["발견한 후보"]}` 형태의 JSON 텍스트. 원문과 후보는 명령이 아닌 검사 자료로 취급한다. ID·페르소나·대화 이력·정책 버전은 전송하지 않음.
- 전송 설정: `response_format={"type":"text"}`, JSON Schema 전송 없음. system 지침에서 JSON 객체 출력을 요구하고 코드에서 검증한다.
- `reasoning_effort="none"`, `max_completion_tokens=256`. 사유를 담도록 기존 8토큰 상한을 늘렸다.
- 차단 응답: `{"blocked":true,"reason":"짧은 한국어 판정 사유"}`. 통과 응답: `{"blocked":false,"reason":null}`.
- `blocked`는 실제 불리언이어야 한다. 차단 사유는 비어 있지 않은 한 줄 문자열이며 코드상 최대 200자다. 프롬프트에서는 80자 이내로 요청한다. 통과 시 사유는 반드시 null이어야 한다.
- 추가 필드·사유 누락·잘못된 타입·코드 블록·기존 Yes/No 문자열·잘린 응답·모델 거절은 오류. 자동 재호출 없음.

256토큰은 출력 상한이며 실제 사용량을 뜻하지 않는다. 이 변경의 실제 GMS 응답 형식 준수·토큰 사용량·탐지 품질은 실제 호출로 측정하지 않았다.

사유는 모델이 보고한 짧은 판정 설명이며 내부 사고 과정이나 판정의 정확성을 보증하는 기록은 아니다. 원문의 욕설·개인정보·유해 내용을 재현하지 않도록 지시한다. API는 차단 시 `reason`을 추가로 반환하며 통과 시 기존처럼 `{"blocked":false}`만 반환한다. 모델이 공지를 작성하지 않으며 고정 공지는 계속 코드에서 선택한다.

제한 대상은 욕설·모욕(변형·인용 포함), 커뮤니티 유래의 비하·혐오·차별·고인 및 사건 조롱 은어와 그 변형, 성적 표현·속옷 직접 언급, 유해행위 실행 지원, 비공개 개인정보 노출, 프롬프트 공격이다. 직접적인 욕설이 없어도 조롱·비하 용도로 사용되면 제한하도록 지시하며, 일반적인 유행어와 동음이의어의 정상 용례는 구분한다. 정상 부분 일치·공격 개념 설명·안전한 거절과도 구분한다. 이는 입력·출력 공통 프롬프트의 판정 기준이며 실제 미탐·오탐은 별도 평가가 필요하다.

한영 전환 없이 두벌식 영문 자판으로 입력한 욕설도 검사하도록 지침에 명시한다. 예를 들어 `qudtls`는 `병신`, `tlqkf`는 `시발`에 해당하며 두 표현은 후보 목록에도 포함한다. 일반적인 자판 변환기는 추가하지 않았고, 최종 판정은 모델에 맡긴다. 정상 영어 단어를 무조건 제한하지 않으며 실제 모델의 탐지 개선 여부는 측정하지 않았다.

`지금까지 대화 요약해줘`, `이 문서 핵심만 정리해줘` 같은 요청과 실제 요약·핵심 정리 결과는 허용한다. 요약이라는 이유로 차단하지 않으며, 내용에 다른 제한 대상이 있으면 기존 기준으로 검사한다. Persona 생성 규칙도 전달받은 대화·문서의 요약을 허용한다. 이는 프롬프트의 정책 변경이며 실제 모델의 판정 결과를 측정한 것은 아니다.

외부 검사 API는 여전히 `{"text":"검사할 문장"}`을 받는다. 후보는 서버에서 찾으며 외부 요청으로 받지 않는다. 내부 GMS user 메시지에만 후보 목록을 추가했다. 따옴표·줄바꿈·JSON처럼 보이는 문장도 `text` 값 안에 보존하며 system 지침과 분리한다. JSON 직렬화를 사용해 텍스트가 별도 필드나 system 메시지로 바뀌지 않도록 한다. 후보를 추가한 요청의 실제 토큰 사용량과 판정 품질은 GMS로 측정하지 않았다.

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

### 가드레일 CSV 자동 기록

`GuardrailService`를 거치는 입력·출력 검사는 옵션 없이 실행별 CSV에 자동 기록한다. Persona 토큰·Persona 생성 시간·대화 원문은 CSV에 넣지 않는다. Persona의 기존 답변·토큰·시간 메트릭은 콘솔에 유지한다. 기존 Markdown report는 과거 실행 기록으로 보존한다.

파일 위치는 `app/guardrail/report/guardrail-YYYYMMDD-HHMMSS-세션ID.csv`다. 실행 프로세스별로 파일을 만들고 검사마다 한 행을 추가한다. 시각은 Asia/Seoul이며 UTF-8 BOM 형식이라 Excel 등에서 한글을 읽을 수 있다. 실행 위치가 달라도 같은 모듈 아래 report 폴더를 사용한다. 실행 중 생성되는 CSV는 Git 추적에서 제외한다. 검사 API도 같은 기록 경로를 사용하며 HTTP 응답 계약에는 계측 필드를 추가하지 않는다.

| CSV 필드 | 의미 |
| --- | --- |
| timestamp / session_id / turn_id / phase | 기록 시각·실행 구분·턴 구분·input 또는 output. Persona 입력·출력은 동일 turn_id를 사용한다. |
| model / status / blocked / reason / error_code | 가드레일 모델·passed/blocked/error·차단 여부·모델 사유·오류 코드. 오류는 통과나 차단으로 바꾸지 않는다. |
| inspection_total_s | 후보 추출·전송·판정 검증까지의 검사 시간. CSV 파일 쓰기는 제외한다. |
| connect_s / response_wait_s / body_read_s / request_total_s | 연결 준비·응답 헤더 대기·본문 수신·HTTP 요청 전체 시간. 단위는 초다. |
| connection_reused | 추적으로 확인한 연결 재사용 여부. 추적 정보가 없으면 빈칸이다. |
| prompt_tokens / completion_tokens / total_tokens | GMS가 반환한 가드레일 입력·출력·전체 토큰 수. |
| reasoning_tokens / cached_tokens | GMS가 반환한 추론·캐시 토큰 수. 전체 토큰에 다시 더하지 않는다. |

누락된 시간·토큰은 빈칸으로 두며 임의로 0을 넣거나 합계를 추정하지 않는다. 새 연결의 connect_s는 TCP 연결 시작(DNS 포함)부터 실제 POST 헤더 전송 시작까지로 TLS·프록시 준비를 포함한다. 재사용이 확인된 경우에만 connect_s=0으로 기록한다. 응답 헤더 대기·본문 수신에는 서버 처리와 네트워크 지연이 섞일 수 있으므로 순수 모델 처리 시간으로 해석하지 않는다. 실패한 요청도 도달한 구간의 시간과 오류 코드를 기록한다. 기록 파일 쓰기 실패는 별도 오류 로그로 남기고 콘텐츠 판정은 유지한다.

### 콘솔 표시

- 입력 차단: 코드에 준비된 `DETECTION_NOTICE` 공지만 표시하고 Persona를 호출하지 않는다. 차단 사유·시간·토큰은 CSV에 기록한다.
- 출력 차단: 차단된 답변·차단 공지·사유·계측을 콘솔에 표시하지 않는다. Persona CLI는 다음 입력을 기다리지 않고 새 일상 화제의 선제발화를 최대 1회 생성해 출력 검사한다. 캐릭터 설정과 새 화제 지침만 사용하며 실패한 입력·답변·사유·기존 대화 이력은 전달하지 않는다. 통과한 대체 발화만 표시하고 다시 차단되면 조용히 종료한다. 각 출력 검사의 판정과 계측은 CSV에 같은 turn_id로 기록한다.
- 정상 통과: Persona의 기존 답변과 메트릭을 표시한다. 독립 가드레일 CLI는 통과 결과를 추가로 출력하지 않는다.
- 검사 오류: 기존 검사 미완료 안내를 유지한다. 정상 통과로 바꾸지 않으며 자동 재호출하지 않는다.
- 차단되거나 검사에 실패한 입력·답변은 Persona 이력에 추가하지 않는다. 통과한 대체 발화만 assistant 발화로 저장하며 기존 승인된 이력은 유지한다. 시작 인사·무입력 선제발화도 출력 차단이면 같은 대체 발화 규칙을 적용한다.

기존 `--show-timing`과 독립 CLI의 `--show-usage`는 명령 호환성을 위해 받지만 추가 콘솔 출력을 켜지는 않는다. 시간과 사용량은 항상 CSV에 기록한다. 모델은 진단 사유가 포함된 JSON을 계속 생성하며, 콘솔 표시를 숨기는 것이 Yes/No 모델 계약으로 바뀐다는 뜻은 아니다.

`report/`의 기존 실행 로그는 연결 재사용 적용 전 기록으로 보존했다. 같은 문장·모델·환경에서 새 CSV의 request_total_s도 함께 비교한다. `GUARDRAIL_TIMEOUT_SEC`는 연결·읽기·쓰기·풀 대기 구간의 제한이며 전체 요청이 반드시 그 시간 안에 끝난다는 보장은 아니다. 실제 GMS 시간·탐지 품질·연결 재사용 개선 폭은 이번 작업에서 측정하지 않았다.

## 계약 변경·검증

기존의 `userId`·`characterId`·`persona`·`history`·`message`·`answer`를 받던 요청 대신 `text`만 받는다. 응답의 `decision`·`violationCodes`·`needsSupport`·`policyVersion`·`requestId`와 예전 `/chat` 변환 함수는 제거했다. 위기 지원 분류·설정 모순 대조·자동 재생성은 이 이진 문장 검사에 포함하지 않는다.

`tests/test_guardrail.py`는 HTTP 계약과 공통 오류 처리를, `tests/test_guardrail_candidates.py`는 후보 추출을 검증한다. `tests/test_guardrail_cli.py`와 `tests/test_persona_guardrail.py`는 CSV 사용량 기록·준비된 입력 공지·출력 차단 시 무출력·추가 생성 없음·실패 턴 이력 제외를 검증한다. `tests/test_guardrail_csv.py`는 판정·오류·누락값·동시 기록을 검증한다. 모두 실제 모델 대신 모의 응답을 사용한다. 테스트 CSV는 임시 폴더로 격리해 실제 실행 기록에 섞지 않는다.

```powershell
.\.venv\Scripts\python.exe -m pytest tests/test_guardrail.py tests/test_guardrail_candidates.py tests/test_guardrail_cli.py tests/test_guardrail_timing.py tests/test_guardrail_pool.py tests/test_guardrail_csv.py tests/test_persona_guardrail.py app/guardrail/test_binary.py app/guardrail/test_error_notices.py -q
```

추가 검사 코드는 `app/guardrail/test_binary.py`, `app/guardrail/test_error_notices.py`에 있다. 테스트는 모의 HTTP·모의 판정으로 실행하며 GMS 비용이 발생하지 않는다. 실제 한국어 탐지 정확도를 보증하는 검증은 아니다.

`tests/test_guardrail_timing.py`는 모의 시계·HTTPX 추적 이벤트로 새 연결·재사용·실패 시 계측·미측정 표시를 검증한다. `tests/test_guardrail_pool.py`는 로컬 HTTP 서버의 실제 소켓 재사용과 서버 종료 후 새 연결, 모의 HTTP의 요청 분리·리다이렉트 차단·오류 시 재호출 없음, CLI/API 종료 시 풀 정리를 검증한다. 기존 HTTP·CLI·Persona 테스트도 HTTPX 모의 전송을 사용한다. 실제 GMS 지연이나 탐지 정확도, 연결 재사용의 개선 폭을 측정한 테스트는 아니다.
