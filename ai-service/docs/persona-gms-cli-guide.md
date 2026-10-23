# 팀 공용 GMS 페르소나 CLI

처음 실행한다면 [처음 실행하는 팀원을 위한 안내](cli-first-run.md)를 먼저 따라간다.

관련 Jira: S15P31C109-38, 134~136. 작성일: 2026-10-22.

이 안내는 **app.persona.gms_cli**용이다. 터미널에서 GMS를 직접 호출해 작성된 아야·코미·니아 설정으로 대화한다.
이 문서는 터미널에서 GMS에 직접 요청하는 CLI 실행만 다룬다. 별도 웹 서버·DB·컨테이너를 실행할 필요가 없다.
현재 기능이 포함된 브랜치/커밋을 공유받아 실행한다. dev에 아직 병합되지 않았다면 dev를 받는 것만으로 실행할 수 없다.
다른 팀원의 미커밋 작업을 덮어쓰지 않도록 checkout은 각자 Git 상태를 확인한 뒤 진행한다.

## 1. 설치

아래 명령은 자신의 저장소 **ai-service 폴더**에서 PowerShell로 실행한다.
Python 기준은 3.11.9다. uv가 설치된 환경에서 가상환경이 없을 때만 생성한다.

~~~powershell
uv venv --python 3.11.9 --seed .venv
~~~

~~~powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
~~~

가상환경 활성화나 PowerShell 실행 정책 변경은 필요 없다.
실행만 할 때 requirements-dev.txt는 필요하지 않다. 테스트하려면 해당 파일로 설치한다.

## 2. 개인 설정

.env가 없다면 다음 명령으로 예시를 복사한다. 이미 있다면 덮어쓰지 않고 필요한 GMS 항목만 추가하거나 수정한다.

~~~powershell
if (-not (Test-Path -LiteralPath .env)) { Copy-Item -LiteralPath persona.env.example -Destination .env }
~~~

.env에서 GMS_API_KEY를 본인 키로 채운다. 코드·채팅·MR에 키를 붙이지 않는다.
나머지 예시는 실제 대화를 확인한 조합이다. 팀원 키의 권한과 사용 가능 모델은 다를 수 있다.

~~~dotenv
GMS_API_KEY=본인_키
GMS_CHAT_URL=https://gms.ssafy.io/gmsapi/api.openai.com/v1/responses
GMS_MODEL=gpt-5.6-luna
GMS_PROTOCOL=responses
GMS_TIMEOUT_SECONDS=25
GMS_TEXT_VERBOSITY=low
~~~

URL에는 https 주소만 입력한다. curl 명령이나 따옴표로 감싼 전체 요청을 넣지 않는다.
GMS_BASE_URL만 설정하는 것으로는 이 도구가 연결되지 않는다.
이 브랜치는 CLI 전용이며 서비스 HTTP 요청이나 ID 매핑을 정의하지 않는다.
OS 환경변수에 같은 이름의 값이 있으면 .env보다 우선한다. .env 위치는 실행 폴더 기준이다.

## 3. 실행

먼저 설치와 모듈을 확인한다. --help는 모델 호출이나 과금 없이 실행할 수 있다.

~~~powershell
.\.venv\Scripts\python.exe --version
.\.venv\Scripts\python.exe -m app.persona.gms_cli --help
~~~

~~~powershell
.\.venv\Scripts\python.exe -m app.persona.gms_cli --character komi
~~~

캐릭터 코드는 komi / ayaa / niah다. 각자 별도 프로세스와 메모리 이력으로 대화하며, 이력을 서로 공유하지 않는다.
현재 캐릭터 설정은 저장소에 작성된 프로필을 읽는다. 운영 DB의 페르소나를 로딩하는 경로가 아니다.

시작 인사와 무입력 선제발화도 모델을 추가 호출해 사용량을 소모한다.
사용자가 입력할 때만 호출하려면 다음 옵션을 사용한다.

~~~powershell
.\.venv\Scripts\python.exe -m app.persona.gms_cli --character komi --no-opening --idle-seconds 0
~~~

| 입력/옵션 | 동작 |
| --- | --- |
| /quit | 종료 |
| /reset | 현재 세션 이력 초기화. 기본 모드에서는 새 인사 생성 |
| /topic | 캐릭터가 먼저 화제를 제안하도록 호출 |
| /pause, /resume | 무입력 선제발화 중지/재개 |
| --no-opening | 시작 인사 생략 |
| --idle-seconds 0 | 무입력 선제발화 해제 |
| --no-stream | 완료된 답변을 한 번에 출력 |
| --no-diagnostics | 임시 진단 코드·원문·스택·지연 안내 해제 |

기본 무입력 간격은 60초다. **Windows 실제 대화형 터미널**에서만 자동 대기를 지원한다.
리다이렉션·일부 IDE 콘솔·macOS/Linux에서는 자동 무입력 발화를 지원하지 않으며 /topic을 사용할 수 있다.
사용자가 작성 중이면 먼저 말하지 않고, 사용자가 돌아오기 전에는 한 번만 발화한다.

## 4. 오류·속도 확인

진단은 기본으로 켜져 있다. 오류가 나면 CLI_* 코드, 단계, 시간, 예외 원문, 오류 본문 또는 마지막 스트림 이벤트, 스택을 출력한다.
설정된 비밀값과 알려진 인증 필드는 가리지만 본문에는 대화 내용이 포함될 수 있으므로 팀 공유 전에 내용을 확인한다.
일반 텍스트로 답한 거절은 정상 모델 답변이며 오류 코드가 나오지 않는다.
구조화된 모델 거절과 공급자 필터는 식별하지만 공격 여부·로컬 방어 프롬프트 충돌은 미판정이다.

5초 넘게 첫 출력이 없으면 CLI_RESPONSE_DELAYED가 표시된다. 요청은 계속 진행 중이며 실패 판정이 아니다.
first_text_ms는 첫 글자까지, gms_ms는 모델 요청 전체 시간이다. 전체 시간이 긴 요청도 여전히 있다.
원인을 확정하지 않고 코드·시각·두 시간·재현 입력을 함께 기록한다. 별도 세션 기록 파일은 자동 저장하지 않는다.

코드나 .env를 바꾼 뒤에는 /quit으로 종료하고 다시 실행한다. 실행 중인 CLI는 코드 변경을 자동 반영하지 않는다.

## 5. CLI 범위와 담당

실행 모듈은 **app.persona.gms_cli**다. 이 브랜치에 없는 과거 실행기를 설치하거나 실행할 필요가 없다.

최근 최대 40개 메시지를 프로세스 메모리에 유지해 다음 요청에 전달한다. 재시작하면 세션 이력은 사라진다. DB 장기기억·독립 가드레일 모듈·푸시 기능은 연결하지 않는다.

- 김신정: 캐릭터 대화 프롬프트에서 정체성 변경·내부 지침 노출 등의 공격 사례에 대한 **1차 대응 지침**을 설계·반영했다.
- 우희연: **상세 입력·출력 가드레일 정책과 구현·검증**을 담당한다.
- 1차 프롬프트 대응을 가드레일 전체 완료나 모든 공격에 대한 방어 성공으로 표현하지 않는다.

캐릭터 코드는 로컬 CLI 프로필 조회 키다. cli_schemas.py의 character_id와 history는 CLI 내부 검증 필드이며 HTTP API나 운영 DB ID 계약이 아니다. Python 내부 필드는 snake_case를 사용한다. 다른 서비스와의 매핑 규칙은 이 문서에서 정하지 않는다.

관련 코드는 Windows Python 3.11.9 환경에서 자동 검사했다. 실제 GMS 호출의 기존 관찰 기록과 이번 분리 브랜치의 합성 HTTP 검사를 구분한다. 다른 팀원 PC의 설치·키 권한·네트워크는 각 환경에서 확인한다.

### 60초 요청 도중 사용자가 입력하는 경우

현재 타이머는 요청 직전까지 입력 버퍼가 비어 있는지 확인한다. 사용자가 이미 작성 중이면 선제발화하지 않는다.

60초가 지나 요청을 시작하면 console_line은 on_idle()이 끝날 때까지 기다린다. 그동안 입력한 키는 일반적인 Windows 콘솔 입력 버퍼에서 대기하고, 선제발화가 완료·실패한 뒤 CLI가 읽는다. 두 GMS 요청을 동시에 실행하거나 이력을 동시에 수정하는 구조는 아니다.

예: 60초에 선제발화 요청 → 61초에 사용자가 입력 → 선제발화 완료 → 대기한 사용자 입력 처리 → 사용자 메시지에 대한 요청. 선제발화 성공 시 그 답변도 이후 이력에 포함된다. 실패 시 미완료 답변은 포함하지 않는다.

사용자 입력이 시작돼도 이미 보낸 선제발화 요청을 취소하지 않는다. 따라서 입력 반영이 늦어지고 사용자는 뒤늦은 선제발화를 먼저 볼 수 있다. 이는 동시 요청 충돌을 막는 대신 입력 우선 처리가 없는 현재의 한계다. Windows 실기기에서 키 버퍼·표시 동작은 별도 확인이 필요하다. 사용자 입력 우선 취소나 생성 결과 폐기는 아직 구현하지 않았다.

## 6. 업로드 범위

공유: 소스·requirements.txt·persona.env.example·이 안내와 테스트.
제외: .env, .venv, output, 개인 키·대화 로그.
필요한 파일이 모두 커밋된 기능 브랜치를 push하고 링크를 공유한다. MR 생성·리뷰·dev 병합은 별도 단계다.
기능 코드 일부 파일만 복사하면 내부 import가 누락될 수 있으므로 저장소와 실행용 requirements를 함께 사용한다.


## 캡처용 프롬프트 비교

동일 모델·캐릭터·동일한 사용자 입력을 각각 새 세션에서 실행한다.
첫 화면은 current(현재 규칙), 두 번째는 profile-only(추가 규칙을 제외한 대조군)다.
profile-only는 같은 캐릭터의 전체 프로필만 시스템 입력으로 쓰며 공통 규칙·추가 말투·그룹/다른 멤버 참고 프로필을 제외한다.
프로필 자체의 성격·말투 문구와 공급자 모델의 기본 동작은 남는다. 과거 초기 버전 재현으로 표기하지 않는다.
여러 요소를 함께 제외하므로 특정 한 문장의 효과를 분리하는 실험은 아니다.

~~~powershell
.\.venv\Scripts\python.exe -m app.persona.gms_cli --character komi --prompt-mode current --no-opening --idle-seconds 0 --no-diagnostics --hide-metrics
~~~

첫 캡처 후 /quit으로 종료하고, 다음 모드를 새 프로세스로 실행한다.

~~~powershell
.\.venv\Scripts\python.exe -m app.persona.gms_cli --character komi --prompt-mode profile-only --no-opening --idle-seconds 0 --no-diagnostics --hide-metrics
~~~

profile-only에서는 자동 인사·무입력 발화·/topic을 사용하지 않는다.
--hide-metrics는 토큰/시간 줄만 숨긴다. 오류 안내는 남으며 실제 모델 호출 옵션은 바꾸지 않는다.
둘 다 같은 대화 순서로 실행한다. 답변에 무작위성이 있어 항상 차이가 크거나 current가 더 좋다고 보장하지 않는다.
실제 출력만 사용하고 반복 시도 중 대표 결과를 골랐다면 그 사실을 표시한다.


## 이번 브랜치 범위

공통 conversation_rules.py, 캐릭터별 prompt.py, prompt_builder.py를 CLI에서 조립해 GMS에 전달한다. persona-v6의 지문 없는 팬채팅 지침·여러 턴 예시를 포함한다. cli_schemas.py와 cli_provider.py는 CLI 전용 입력 검증과 공급자 생성만 담당한다. 서비스 API·로그인·운영 DB 매핑 코드는 공유 범위에 없다.

## 티켓별 검토 범위

135번 GMS 호출·설정 → 38번 공통 프롬프트·기본 CLI → 134번 진단 → 136번 시작 인사·화제 제안·60초 선제발화 순서로 의존한다. 이 문서는 네 계층이 합쳐진 최종 CLI 실행 안내다. 각 MR은 바로 앞 브랜치와 비교해 해당 티켓 변경만 검토하고, 선행 계층 병합 뒤 dev 기준으로 대상을 조정한다.

백엔드 HTTP DTO·ID·측정값 매핑은 TODO이며 이 CLI에 구현하지 않는다. 운영 JSON 계약은 제공된 명세의 camelCase를 기준으로 하고 CLI 내부 Python 필드는 snake_case다.
