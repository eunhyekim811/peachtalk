# PeachTalk AI Service

장기기억·페르소나·가드레일 등 AI 기능을 제공하는 FastAPI 서버다.

- 관련 Jira: https://ssafy.atlassian.net/browse/S15P31C109-28
- 현재 범위: 로컬 실행과 상태 확인(`GET /health`)
- DB 연결·AI 기능·Docker 배포 설정은 아직 포함하지 않는다.

## 사전 조건

- Python 3.11 이상
- 아래 명령은 `ai-service/` 폴더의 Git Bash에서 실행한다.

## 처음 한 번: 가상환경과 의존성 설치

```bash
python -m venv .venv
source .venv/Scripts/activate
pip install -r requirements.txt
```

macOS·Linux에서는 `source .venv/bin/activate`를 사용한다.  
활성화되면 프롬프트 앞에 `(.venv)`가 표시된다.

## 실행

```bash
source .venv/Scripts/activate
fastapi dev main.py
```

`dev`는 코드 저장 시 자동으로 다시 시작하는 개발 모드다. 종료는 `Ctrl + C`.

## 확인

| 주소 | 기대 결과 |
| --- | --- |
| http://127.0.0.1:8000/health | `{"status":"ok"}` |
| http://127.0.0.1:8000/docs | API 문서 화면(Swagger UI) |

## 의존성 추가 시

새 라이브러리를 설치하면 `requirements.txt`에 버전을 고정해 추가하고 같은 MR에 포함한다.
