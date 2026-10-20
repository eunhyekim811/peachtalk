# AI 서비스 실행 정보 인수 기록

- 관련 Jira: S15P31C109-63 / 후속 구성: S15P31C109-67
- 확인일: 2026-10-20, 소스 확인 기준: 3787268
- 목적: 컨테이너 실행 준비에 필요한 정보와 추후 확인할 사항을 구분한다.
- 확인 방식: 저장소 정적 검토. 이번 문서 작업에서 빌드·실행·기능 테스트는 하지 않았다.

## 1. 지금 필요한 실행 정보

| 항목 | 저장소에서 확인한 내용 | 근거 |
|---|---|---|
| Python·의존성 | Python 3.11 이상, 실행용 requirements.txt 사용. 정확한 이미지 버전은 미확정 | [AI README](../../ai-service/README.md), [의존성](../../ai-service/requirements.txt) |
| 진입점·개발 실행 | ai-service/의 main.py:app, fastapi dev main.py, 개발 포트 8000 | [main.py](../../ai-service/main.py), AI README |
| 환경변수 | APP_ENV(기본 local), DATABASE_URL, GMS_API_KEY, GMS_BASE_URL | [설정 코드](../../ai-service/app/core/config.py), [.env.example](../../ai-service/.env.example) |
| 상태 확인 | GET /health는 프로세스 확인용. GET /health/db는 DB 연결·pgvector·ai 스키마 상태 조회용 | main.py, [DB 코드](../../ai-service/app/core/db.py) |

- DATABASE_URL이 없어도 서버는 뜨지만 DB 기능은 503을 반환한다. 외부 API 설정은 해당 기능 연동 전에 실제 사용 조건과 값을 확보한다.
- 컨테이너 간 DB 연결은 localhost 대신 같은 Compose 네트워크의 DB 서비스 이름을 사용한다. 실제 키·비밀번호·접속 문자열은 문서에 기록하지 않는다.
- /health 성공은 DB·LLM·TTS 정상 동작을 보장하지 않는다. /health/db의 HTTP 200만으로 마이그레이션 완료를 판단하지 않고 pgvector와 ai_schema 값도 확인한다.

### AI 담당자에게 지금 확인할 내용

1. Docker용 Python 버전의 선호나 호환성 제약이 있는가?
2. requirements.txt 외에 실행에 반드시 필요한 모델 파일·GPU·OS 패키지가 있는가?

답변 전에도 저장소 기준으로 Dockerfile·Compose 초안을 준비할 수 있다. 다만 추가 요구가 없다고 임의 확정하지 않으며, 관련 실행 검증 전에 확인한다.
배포용 실행 명령·바인딩 주소·포트·초기 워커 수는 인프라에서 제안하고 검증한다. 개발용 자동 재시작 명령을 배포 명령으로 그대로 사용하지 않는다.

## 2. 나중에 확인할 항목과 시점

| 항목 | 확인 시점·처리 방향 |
|---|---|
| 정확한 Python 이미지·배포 명령 | 67번 컨테이너 구성 시 제안·호환성 확인 후 기록 |
| DB 마이그레이션 | 실제 DB 기능 연동 전 AI 담당자가 제공한 alembic upgrade head / alembic current로 적용·상태 확인. 현재 실행 주체는 AI 담당자이며 배포 시점·실패 대응은 실제 배포 전에 협의 |
| LLM·TTS·S3 연결 | 해당 기능 통합 전 실제 제공자·필수 설정·접근 권한 확보 |
| CPU·메모리·디스크·워커 조정 | 최초 실행 환경에서 관찰하고 조정. 필수 최소 사양이나 GPU 요구가 있으면 실행 전에 반영 |
| 로그·정상 종료·타임아웃 | 최초 실행 시 기본 동작을 확인하고, 특별한 요구가 있거나 실제 배포를 준비할 때 구체화 |
| AI README의 DB 경로 | 현재 ../infra/compose.yaml 안내와 실제 로컬 DB 파일 ../infra/compose.local.yaml이 다름. AI 담당자에게 정정 전달 |

이 표의 모든 항목이 확정될 때까지 컨테이너 준비 전체를 중단할 필요는 없다. 해당 단계에 필요한 정보가 없을 때 그 연결·검증만 대기로 남긴다.

## 3. 역할과 완료 판단

- 인프라: Dockerfile·.dockerignore·Compose·실행 설정을 작성하고 환경을 검증한다(67번).
- AI: 애플리케이션·모델·업무 스키마·마이그레이션·기능 테스트를 담당한다. 인프라에서 임의 변경하지 않는다.
- 63번은 기존 실행 정보와 필수 추가 요구를 인수하는 작업이다. 위 후속 운영 항목 전체의 확정을 완료 조건으로 삼지 않는다.
- 문서 정리는 완료했으나 필수 추가 요구에 대한 담당자 답변은 아직 미수령이다. 티켓 완료 여부는 실제 인수 결과와 Jira 완료 기준으로 판단한다.
