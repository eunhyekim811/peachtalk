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

## Jira 원문 대조 — 미수령 항목과 서버 구현 범위

| 시점 | 필요한 정보 | 담당·처리 |
| --- | --- | --- |
| Jira의 Redis 요건 확인 | TTL·키 규칙·오류 시 동작은 Jira Redis 요건에 명시돼 있으나 답변·최신 dev 코드에서 확인되지 않음 | BE 확인 대기. 토큰 기능 구현·성공 검증 자체를 64번 완료 조건으로 요구하지 않음. 카운터는 기존 답변대로 미정이며 확정을 새 완료 조건으로 추가하지 않음 |
| 서버 자원 점검 후 | Redis 최대 메모리·제거 정책·AOF 세부 조건, DB 서비스별 계정/확장 설치 권한 | 인프라가 실제 자원과 BE 보존/실패 요구를 바탕으로 제안·합의. BE에게 인프라 파일 구현을 요구하지 않음 |
| Jira 작업 내용의 백업·복구 검증 방법 | 저장소에서 인수된 방법을 확인하지 못함. 정상 재시작 값 유지 결과만 확보 | 검증 방법 인수는 미수령으로 기록. 보관 기간·RPO/RTO·비용 합의·실제 운영 복구 실험을 이번 티켓의 새 완료 조건으로 추가하지 않음 |

백업·복구는 정상 재시작 보존 검증과 다르다. 이번 티켓에서 신규 복구용 테이블·초기화 SQL을 작성하지 않는다. 실제 백업/복구 실행은 승인된 대상·보관 위치·복구 기준을 확보한 후 별도 검증한다.

## BE 답변 전 인프라 준비 [2026-10-22]

기존 Compose·환경변수 목록은 위 자료를 재사용한다. 아래는 Jira 64번의 계정 권한·보존·백업/복구 검증 방법을 준비하는 안이며 승인·적용·실행 완료를 뜻하지 않는다. 서버 접속·Compose 변경·계정 생성은 하지 않았다.

### 계정·인증·자원 설정 준비

| 항목 | 기존 자료로 확인한 것 | 준비안과 적용 전 확인 |
| --- | --- | --- |
| PostgreSQL 권한 | Flyway public, Alembic ai 및 vector 설치가 필요. 현재 로컬 계정은 공통 테스트 계정 | 서버에서는 초기화/마이그레이션 권한과 앱 실행 권한의 분리 가능성을 검토한다. 담당자 SQL을 읽어 필요한 권한을 대조하되 업무 스키마·GRANT SQL을 임의 작성하지 않는다. 최종 계정·권한은 미확정 |
| Redis 인증 입력 | BE 설정에는 host/port만 있고 인증 환경변수는 없음 | 인증을 적용하려면 BE가 사용할 인증 설정 입력과 서버 설정을 맞춰야 한다. 임의로 REDIS_PASSWORD가 지원된다고 문서화하거나 서버 인증만 먼저 켜지 않는다. 이 확인은 추후 질문 취합에 포함 |
| 내부 통신 | !48은 Docker Spring → redis:6379, DB → db:5432 | 서버 구성에서도 내부 연결 방향을 재사용한다. 실제 포트·네트워크 적용은 67번 및 서버 구성에서 검증. 64번에서 Compose를 중복 작성하지 않음 |
| Redis 지속성·메모리 | AOF와 /data 볼륨, 보존 희망·소규모 예상만 확보 | 현재 설정을 기준안으로 남긴다. EC2 가용 메모리·서비스별 사용량을 확인하기 전 maxmemory 수치·제거 정책을 확정하지 않는다. 토큰 데이터 제거 허용 여부는 BE 오류/유실 처리 답변과 함께 판단 |
| 비밀값 | 로컬 DB 테스트 계정과 인증 없는 Redis | 실제 서버 비밀값은 Git·MR·로그에 저장하지 않는다. 적용 방식은 서버 구성에서 결정하며 여기에는 필요한 설정 항목만 기록 |

### 백업·복구 검증 방법 준비안 — 미실행

공식 문서에 따른 인프라 제안이며 담당자가 제공하거나 승인한 운영 절차와 구분한다. 64번은 검증 방법을 정리하고 인수하는 범위이며 실제 운영 복구 성공을 새 완료 조건으로 추가하지 않는다.

| 대상 | 준비한 방법 | 검증 순서·기록할 결과 |
| --- | --- | --- |
| PostgreSQL | 동일 PostgreSQL 17 계열의 pg_dump custom 형식(-Fc)과 pg_restore 사용안. public·ai를 포함한 DB 전체와 필요한 역할/소유권 조건을 함께 검토 | ① 대상·버전·마이그레이션 버전과 스키마/테이블별 건수 기록 ② 덤프 생성·종료 코드 확인 ③ pg_restore 목록 확인 ④ 같은 pgvector 이미지의 별도 빈 DB/볼륨에 복원 ⑤ 스키마·vector 확장·Flyway/Alembic 버전·건수 대조. 목록 조회만으로 복원 성공이라 하지 않음 |
| Redis 7.4 | AOF 보존 설정은 유지. 별도 검증용 인스턴스를 정상 종료한 뒤 /data 전체를 일관된 상태로 복사해 새 볼륨에서 복원하는 검증안 | ① 테스트 키와 값·만료시각 기록 ② 정상 종료 후 /data 전체 보관 ③ 동일 이미지·AOF 설정의 격리 인스턴스에서 복원 ④ PONG·값·남은 TTL 확인. 재시작 보존과 별도 백업에서 복원 성공을 구분 |

- PostgreSQL 덤프는 단일 DB 대상이며 서버 역할·테이블스페이스 전체를 포함하는 것으로 취급하지 않는다. 필요한 계정/소유권 조건은 복원 전 별도로 확인한다.
- Redis 7 이상 AOF는 여러 파일과 manifest로 구성될 수 있으므로 단일 appendonly.aof 파일만 복사하지 않는다. 이 준비안은 검증용 인스턴스의 정지 복사를 선택한 것이며 운영 무중단 백업 정책을 확정한 것이 아니다. Redis 8의 BACKUP 명령을 7.4에 적용하지 않는다.
- 복원 대상은 원본과 다른 프로젝트·포트·새 볼륨으로 분리한다. 원본 볼륨 덮어쓰기·down -v·FLUSHALL은 검증 절차에 포함하지 않는다.
- 덤프·AOF에는 사용자 데이터나 토큰이 들어갈 수 있으므로 저장소에 커밋하지 않는다. 실제 저장 위치·접근 권한은 실행 전에 확인한다.
- 기록 양식: 실행일 / 원본·복원 대상 식별 / 이미지·버전 / 방법 / 종료 코드 / 전후 비교 / 판정 / 한계. 현재 결과는 모두 미실행이다.
- 기능 데이터 정상 판정은 담당자 자료를 사용한다. 여기서 새 업무 테이블·토큰 로직을 만들지 않는다.

근거: [PostgreSQL 17 pg_dump](https://www.postgresql.org/docs/17/app-pgdump.html), [pg_restore](https://www.postgresql.org/docs/17/app-pgrestore.html), [Redis persistence](https://redis.io/docs/latest/management/persistence/). Redis 문서는 최신 버전 설명을 포함하므로 현재 제안 이미지 7.4에 없는 기능을 제외한다.

### 미수령 질문 취합 상태

- BE 답변 대기 항목(TTL·키 규칙·오류/유실 시 처리)은 기존 목록을 유지한다.
- Redis 인증 적용에 필요한 BE 설정 입력 지원 여부는 현재 host/port만 있다는 코드 근거와 함께 추후 다른 티켓 질문에 합쳐 전달한다. 지금 개별 문의하지 않는다.
- Batch는 이미 문의한 상태이므로 이 질문 묶음에서 제외한다. 실제 메시지 전송·Jira 수정은 하지 않았다.

## 기존 문서 불일치

- backend/docs/local-db-setup.md의 public 최종 확인 필요·SQL 없음 설명은 담당자 답변과 최신 V1~V3 추가 이전 상태다. public 사용 여부를 다시 묻지 않는다.
- 같은 문서의 Redis 호스트 포트 공개 전제는 PC 직접 실행 예시다. Spring Docker 실행 합의·MR !48에서는 내부 redis:6379를 사용한다.
- AI README의 public 읽기 허용은 아키텍처 v3보다 오래된 설명이다. 최신 MD의 public 접근 금지를 따른다.
- AI README의 compose.yaml 참조는 !48의 파일 제거 이후 compose.local.yaml로 담당자 안내 갱신이 필요하다.
- 기능 담당자 문서는 이 작업에서 덮어쓰지 않고 위 차이만 기록한다.

## 완료 판단 — Jira S15P31C109-64 원문 기준

- 완료 기준 원문: "DB 책임자와 버전·이미지·담당자 제공 초기화 명령·계정·볼륨 요건을 확인하고 인수한다. 스키마·초기화 명령을 임의 작성하지 않으며 미수령 시 대기로 남긴다."
- 작업 내용에는 백업·복구 검증 방법, Redis 요건에는 TTL·키 규칙·오류 시 동작과 승인된 이미지·계정/인증·지속성·메모리 정책 기록이 명시돼 있다. 이 항목들은 Jira 근거가 있으므로 임의 삭제하지 않는다.
- 현재 로컬 실행용 버전·이미지·초기화 명령·계정·볼륨·보존 설정은 확보했다. 서버 최종 이미지·계정/인증·메모리 정책은 승인 완료로 표시하지 않는다.
- Redis 업무 요건 일부와 백업·복구 검증 방법은 미수령이다. 따라서 티켓 전체 완료를 확정할 근거는 아직 부족하다. 로컬 컨테이너 작업은 계속 진행 가능하며, 해당 업무 로직 구현을 인프라에서 대신하지 않는다.
- 제거한 추가 조건: 카운터 기능 확정, 토큰 기능 구현·성공 검증, RPO/RTO·보관 기간 확정, 실제 운영 복구 실험을 64번의 필수 완료 조건으로 요구하지 않는다. 서버 배포와 전체 기능 통합도 이번 완료 조건이 아니다.
- MR !49는 위 미수령 항목을 명시한 Draft로 유지한다. Jira 상태는 현재 진행 중이며 변경하지 않았다. 팀 규칙상 리뷰·dev 병합·완료 기준 확인 후 완료 처리한다.
