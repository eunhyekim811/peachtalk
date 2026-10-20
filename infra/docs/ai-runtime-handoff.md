# AI 서비스 실행 정보 인수 기록

- 관련 Jira: S15P31C109-63
- 확인일: 2026-10-20
- 확인 기준 커밋: 3787268
- 대상: ai-service/
- 목적: Dockerfile·Compose 작성에 필요한 실행 정보와 미확정 항목 정리
- 확인 방식: 저장소 문서·코드 정적 검토
- 실행·빌드·테스트는 이번 작업에서 수행하지 않음

## 1. 저장소에서 확인한 실행 정보

| 항목 | 확인 내용 | 근거 |
|---|---|---|
| 서비스 | FastAPI AI 서비스 | ai-service/README.md |
| 진입점 | main.py의 app 객체 | ai-service/main.py |
| Python 조건 | 3.11 이상, 정확한 배포 버전은 미지정 | ai-service/README.md |
| 실행 의존성 | requirements.txt | ai-service/requirements.txt |
| 개발·테스트 의존성 | requirements-dev.txt | ai-service/requirements-dev.txt |
| 개발 실행 명령 | fastapi dev main.py | ai-service/README.md |
| 개발 접속 포트 | 8000 | ai-service/README.md |
| 프로세스 상태 확인 | GET /health | ai-service/main.py |
| DB 상태 조회 | GET /health/db | ai-service/main.py, app/core/db.py |
| 마이그레이션 | alembic upgrade head | ai-service/README.md |
| 마이그레이션 상태 확인 | alembic current | ai-service/README.md |
| Dockerfile | 확인 기준 현재 없음 | ai-service/ 파일 목록 |

### 실행 의존성

requirements.txt에 다음이 지정되어 있다.

- fastapi[standard]==0.143.2
- pydantic-settings==2.16.0
- sqlalchemy==2.1.5
- psycopg[binary]==3.3.6
- alembic==1.20.0

버전 변경은 AI 담당자와 협의하며 인프라 편의로 임의 변경하지 않는다.

## 2. 환경변수

| 변수 | 현재 확인 내용 |
|---|---|
| APP_ENV | local / dev / prod 구분, 기본값 local |
| DATABASE_URL | PostgreSQL 연결 문자열. 미설정 시 DB 기능은 503 응답 |
| GMS_API_KEY | 선택 설정 항목 존재. 실제 연동 시 사용 여부·필수 조건 확인 필요 |
| GMS_BASE_URL | 선택 설정 항목 존재. 실제 연동 주소 확인 필요 |

실제 비밀번호·API 키·접속 문자열은 이 문서에 기록하지 않는다.

.env.example의 localhost 주소는 PC에서 직접 실행하는 환경의 예시다.
FastAPI를 컨테이너로 실행할 경우 같은 네트워크의 DB 서비스 이름을
사용하도록 환경별 DATABASE_URL을 구성해야 한다.

## 3. 상태 확인과 오류 해석

### GET /health

현재 코드는 status와 실행 환경을 반환한다.
DB·외부 LLM·TTS 연결까지 정상이라는 의미는 아니다.

### GET /health/db

DB 접속 후 다음 정보를 조회한다.

- PostgreSQL 버전
- 활성화된 pgvector 버전
- ai 스키마 존재 여부

DB 접속에 성공하더라도 pgvector가 비활성화되어 있으면 null,
ai 스키마가 없으면 false가 반환될 수 있다.
HTTP 200 또는 status: ok만으로 마이그레이션 완료를 판단하지 않는다.

### DB 관련 오류

- DATABASE_URL 미설정: 503, DB_NOT_CONFIGURED
- DB 접속 실패: 503, DB_UNAVAILABLE
- DB 연결 제한시간: 3초 설정
- 공통 오류 응답은 code와 message를 최상위에 반환

```json
{
  "code": "DB_UNAVAILABLE",
  "message": "오류 설명"
}
```

오류 응답 변경은 S15P31C109-105 관련 변경을 기준으로 한다.

## 4. 로컬 DB와 마이그레이션

- 인프라 DB 실행 파일: infra/compose.local.yaml
- 이미지: pgvector/pgvector:0.8.7-pg17
- 위 이미지는 현재 로컬 검증값이며 최종 배포 버전은 별도 확인한다.
- ai 스키마와 Alembic 버전 테이블은 AI 측에서 관리한다.
- 마이그레이션 작성·내용 검증은 AI 담당자 범위다.
- 현재 협업 기준상 마이그레이션 실행은 AI 담당자가 수행한다.
- 배포 시 실행 주체·시점·실패 처리 절차는 추가 확인한다.
- public 스키마 접근 권한은 BE·AI 합의와 실제 DB 권한 설정을 확인한다.

AI README에는 아직 ../infra/compose.yaml이 안내되어 있다.
로컬 DB 파일인 ../infra/compose.local.yaml과 경로가 다르므로
AI 담당자에게 실행 안내 정정을 전달할 필요가 있다.

## 5. 미확정 항목과 담당자 확인 사항

| 항목 | 현재 상태 | 확인할 내용 |
|---|---|---|
| 배포 Python 버전 | 3.11 이상만 명시 | Docker 이미지에 사용할 정확한 버전 |
| 배포 실행 명령 | 개발 명령만 문서화 | 개발 자동 재시작을 제외한 명령·바인딩 주소·포트 |
| 프로세스 수 | 미지정 | 초기 워커 수와 DB 연결·메모리 영향 |
| OS 패키지 | 추가 요구를 확인하지 못함 | 필요한 시스템 라이브러리 존재 여부 |
| 모델 파일 | 필수 파일을 확인하지 못함 | 다운로드·마운트 대상과 보관 위치 |
| GPU | 필수 요구를 확인하지 못함 | 이번 배포에 필요한지, 검토 결과 |
| 자원 | 수치 미확정 | CPU·메모리·디스크 요구와 예상 동시 처리 |
| 외부 서비스 | GMS 설정 항목 존재 | 실제 호출 대상·환경변수·접근 권한 |
| 마이그레이션 운영 | 실행 방법 존재 | 배포 시 실행 주체·시점·실패 처리 |
| 로그·종료 | 배포 규칙 미확정 | 로그 출력 방식·타임아웃·정상 종료 주의사항 |

저장소에 요구가 없다는 사실만으로 GPU·추가 패키지·모델 파일이
불필요하다고 확정하지 않는다. 담당자 답변 후 상태를 갱신한다.

## 6. 역할 경계와 후속 작업

| 담당 | 범위 |
|---|---|
| 인프라 | 실행 정보 취합, 배포 설정 제안, Dockerfile·Compose 작성 및 환경 검증 |
| AI | 의존성·실행 요구 확정, 모델·기능 코드·마이그레이션·기능 테스트 |
| 공동 확인 | 외부 연결·배포 자원·상태 확인·마이그레이션 실행 절차 |

- 63번: 확인된 정보와 미확정 항목을 정리하고 담당자 답변을 인수한다.
- 67번: 확정된 실행 명세를 기준으로 Dockerfile·Compose를 구성·검증한다.
- EC2 미수령 상태에서도 실행 정보 정리는 진행할 수 있다.
- 필수 정보 미확정 시 관련 배포 준비는 대기로 기록한다.
- 이 문서 작성만으로 AI 배포 준비 전체 완료를 선언하지 않는다.