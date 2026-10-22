# PostgreSQL·pgvector·Redis 실행 요건 인수

- Jira: S15P31C109-64 / 통합 인수 목록: S15P31C109-66
- 확인일: 2026-10-22. dev 기준: 5e44ab7. 로컬 통합 구성 근거: [67번 MR !48](https://lab.ssafy.com/s15-final/S15P31C109/-/merge_requests/48), a425077.
- 상태: 로컬 실행 요건 확보, 서버 정책 일부 미확정. EC2는 수령했으나 서버 설정은 사전 작업 정리 후 착수한다.
- 이 문서는 출처와 인수 상태만 취합한다. SQL·마이그레이션·Redis 클라이언트/토큰 로직은 작성하거나 실행하지 않는다.

## 확보한 실행 요건

| 항목 | 인수 내용 | 출처·상태 |
| --- | --- | --- |
| PostgreSQL 이미지 | pgvector/pgvector:0.8.7-pg17, 컨테이너 5432. 실제 로컬 확인 버전 PostgreSQL 17.11·pgvector 0.8.7 사용 가능 | [Compose](../compose.local.yaml), AI 제공 검증값. 팀 최종 서버 이미지 확정과 구분 |
| PostgreSQL 저장 | named volume peachtalk-db-data → /var/lib/postgresql/data. 프로젝트 peachtalk-local | Compose. down은 볼륨 유지, down -v는 삭제. 이전 infra 프로젝트 볼륨은 별도이며 자동 이전 안 됨 |
| Redis 이미지·연결 | redis:7.4, Spring 사용. 내부 redis:6379, 호스트 포트 미공개 | Compose·담당자 답변·MR !48. 로컬 검증값이며 서버 최종 정책은 별도 |
| Redis 용도 | 로그인 토큰 저장, 로그아웃·탈퇴·차단 토큰 블랙리스트. 대화 횟수 카운터는 미정 | BE 담당자 답변 확보. 업무 구현은 BE |
| Redis 저장 | AOF(--appendonly yes), named volume peachtalk-redis-data → /data | Compose. BE는 재시작 후 보존 희망, 예상 데이터량 작음. 정상 재시작 값 유지·검증 키 삭제 확인. 장애 시 무손실 보장은 아님 |
| 계정·환경변수 | BE: DB_HOST/DB_PORT/DB_NAME/DB_USERNAME/DB_PASSWORD, REDIS_HOST/REDIS_PORT. AI: DATABASE_URL | [BE 예시](../../backend/.env.example), [BE 설정](../../backend/src/main/resources/application-local.properties), [AI 예시](../../ai-service/.env.example). 실제 비밀값 미기록 |
| 스키마 소유 | public은 Spring 메인 API·Batch, ai는 FastAPI. FastAPI는 public을 읽지 않음 | [아키텍처 v3](../../docs/architecture/architecture_latest.md). 담당자 답변과 설정 확보, 동일 내용 재질문 불필요 |
| BE 초기화 | 별도 수동 초기화 없음. Spring 시작 시 Flyway가 public의 담당자 SQL 적용. ddl-auto=validate, clean-disabled=true | [공통 설정](../../backend/src/main/resources/application.properties), [실행 안내](../../backend/docs/local-db-setup.md), BE 답변 |
| BE SQL 최신 상태 | V1 회원·약관, V2 구독·결제 관련 테이블, V3 플랜 seed 파일 추가됨 | [마이그레이션 폴더](../../backend/src/main/resources/db/migration/). 5e44ab7 정적 확인. 새 SQL을 이 작업에서 실행하지 않음 |
| AI 초기화 | AI 담당자가 작성한 alembic upgrade head / alembic current 사용. env.py가 ai schema 준비, 0001이 vector 확장, 0002가 memory 테이블 생성 | [AI README](../../ai-service/README.md), [env.py](../../ai-service/alembic/env.py), [versions](../../ai-service/alembic/versions/). 인프라가 업무 SQL을 다시 만들지 않음 |
| 확장 권한 | CREATE EXTENSION vector와 schema/table 생성 권한 필요 | 담당자 마이그레이션 코드 근거. 현재 로컬 테스트 계정 권한과 서버용 최소 권한 분리를 구분 |

## 이미 검증한 범위와 한계

- 67번 로컬 사용자 결과: DB·Redis·AI healthy, BE Up, Redis PONG. AI/BE 이미지 빌드·기동과 기본 HTTP 응답 확인.
- AI /health/db는 HTTP 200·status ok지만 pgvector null·ai_schema false였다. 해당 로컬 DB에 담당자 마이그레이션 미적용 상태이며 전체 AI 기능 성공으로 표시하지 않는다.
- BE의 이전 Flyway 성공과 Jenkins #1 테스트는 새 V1~V3 추가 전 코드에 대한 결과다. 최신 SQL 적용 완료와 구분한다. 최신 코드 실행 검증은 67/115 후속에서 수행한다.
- Redis PONG은 Redis 서버 응답이다. Spring Redis 클라이언트·토큰 기능 성공을 뜻하지 않는다. Spring은 지연 연결하여 시작 로그만으로 판정하지 않는다.
- 로컬 계정·인증 미설정 Redis를 운영 설정으로 사용하지 않는다. 서버별 사용자·권한·인증은 후속 서버 구성에서 합의 후 적용한다.

## 미확정 요건 — 지금 전달할 내용과 서버 작업으로 넘길 내용

| 시점 | 필요한 정보 | 담당·처리 |
| --- | --- | --- |
| BE의 Redis 로직 확정 시 | 토큰 TTL·키 규칙, Redis 장애/데이터 유실 시 로그인·블랙리스트 처리 요구. 카운터가 이번 대상인지 | 기존 답변에 없는 부분만 요청. 미정이면 미정으로 기록하며 컨테이너 재구축 선행 조건으로 만들지 않음 |
| 서버 자원 점검 후 | Redis 최대 메모리·제거 정책·AOF 세부 조건, DB 서비스별 계정/확장 설치 권한 | 인프라가 실제 자원과 BE 보존/실패 요구를 바탕으로 제안·합의. BE에게 인프라 파일 구현을 요구하지 않음 |
| 서버 운영 조건 정리 시 | 백업 대상·보관 기간·허용 데이터 손실/복구 목표, 담당자 제공 데이터 정상 판정 방법 | 서버 저장·비용·권한에 맞춰 협의. 현재 확정된 백업·복구 절차가 있다고 표시하지 않음 |

백업·복구는 정상 재시작 보존 검증과 다르다. 이번 티켓에서 신규 복구용 테이블·초기화 SQL을 작성하지 않는다. 실제 백업/복구 실행은 승인된 대상·보관 위치·복구 기준을 확보한 후 별도 검증한다.

## 기존 문서 불일치

- backend/docs/local-db-setup.md의 public 최종 확인 필요·SQL 없음 설명은 담당자 답변과 최신 V1~V3 추가 이전 상태다. public 사용 여부를 다시 묻지 않는다.
- 같은 문서의 Redis 호스트 포트 공개 전제는 PC 직접 실행 예시다. Spring Docker 실행 합의·MR !48에서는 내부 redis:6379를 사용한다.
- AI README의 public 읽기 허용은 아키텍처 v3보다 오래된 설명이다. 최신 MD의 public 접근 금지를 따른다.
- AI README의 compose.yaml 참조는 !48의 파일 제거 이후 compose.local.yaml로 담당자 안내 갱신이 필요하다.
- 기능 담당자 문서는 이 작업에서 덮어쓰지 않고 위 차이만 기록한다.

## 완료 판단

64번은 버전·초기화·계정·볼륨 등 실행 요건 인수 티켓이며 실제 서버 배포 완료를 요구하지 않는다. 확보 항목과 정책 미정 항목을 위처럼 구분했다. 미확정 Redis 업무 요구·서버 정책은 대기로 남기며 임의 확정하지 않는다. 티켓 완료·dev 병합·Jira 상태 변경은 이번 문서 작성만으로 자동 처리하지 않는다.
