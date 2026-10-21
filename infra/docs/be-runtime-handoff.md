# BE 서비스 실행 정보 인수 기록

- Jira: S15P31C109-62 / 후속: S15P31C109-67
- 확인일: 2026-10-21 / 소스 기준: dev 6a824ed (아키텍처 v3)
- 근거: BE 담당자 답변과 저장소 정적 검토. 이번 문서 작업에서 빌드·서비스 실행은 하지 않았다.

## 1. 메인 API 정보 확보 완료

| 항목 | 인수 내용·근거 |
|---|---|
| 코드·빌드 | backend/, Java 21·Spring Boot 4.1.1, Maven Wrapper 3.9.15. [pom.xml](../../backend/pom.xml), [.mvn/wrapper/maven-wrapper.properties](../../backend/.mvn/wrapper/maven-wrapper.properties) |
| 실행·테스트 | backend/에서 ./mvnw spring-boot:run / ./mvnw test. [실행 안내](../../backend/docs/local-db-setup.md), MR !37에서 확인. 앱 전체 테스트는 DB 필요 |
| 프로파일·포트 | 기본 local, 8080, context-path /api. [application.properties](../../backend/src/main/resources/application.properties) |
| 설정 주입 | [backend/.env.example](../../backend/.env.example) 및 [application-local.properties](../../backend/src/main/resources/application-local.properties). OS 환경변수로 주입 가능 |
| DB 변수 | DB_HOST, DB_PORT, DB_NAME, DB_USERNAME, DB_PASSWORD |
| Redis 변수 | REDIS_HOST, REDIS_PORT |
| Docker 연결 방향 | Spring도 Docker로 실행. 같은 Compose 네트워크에서 DB_HOST=db, DB_PORT=5432, REDIS_HOST=redis, REDIS_PORT=6379. Redis 호스트 포트 추가 불필요 |

현재 .env.example의 localhost는 PC 직접 실행 예시다. 컨테이너에서는 위 내부 주소로 주입한다. 실제 비밀값은 문서·Git에 기록하지 않는다.

## 2. 초기화·스키마·확인 방법 인수 완료

- 담당자 답변: 별도 수동 초기화 없음. Spring 시작 시 Flyway가 제공된 SQL을 public 스키마에 적용하며 Redis는 초기화 불필요.
- Spring의 public/Flyway 관리는 설정 및 담당자 답변으로 확인했다. AI는 ai/Alembic을 사용한다. 아키텍처 v3 기준 public은 Spring·Batch만 읽고 쓰며 FastAPI는 public을 읽지 않는다. 페르소나·대화 이력은 Spring이 FastAPI 요청으로 전달한다. 실행 문서의 'public 최종 확인 필요'는 답변 이전 문구로 구분하며 같은 질문을 반복하지 않는다.
- 현재 backend/src/main/resources/db/migration/에는 .gitkeep만 있다. 아직 업무 SQL이 없으므로 업무 테이블 생성 완료로 표시하지 않는다. 추가 SQL은 담당자 산출물을 그대로 사용한다.
- GET /api/health의 status UP은 서버 생존 확인이다. DB·Redis 연결 성공을 보장하지 않는다.
- DB 시작 로그와 public.flyway_schema_history는 DB/Flyway 동작 근거다. 해당 이력 테이블만으로 모든 업무 테이블 생성 완료를 판단하지 않는다.
- Redis는 지연 연결하므로 Spring 시작 로그만으로 검증하지 않는다. 실제 Spring Redis 접속 확인은 67번에서 수행하고, 인프라 PING과 토큰 기능 검증을 구분한다.
- 현재 구성·격리된 CI 테스트 준비를 위해 테이블 목록이나 Flyway 초기화를 추가로 질문할 필요 없다. 실제 오류·상충 근거가 생기면 먼저 저장소와 결과를 대조한다.

## 3. 남은 외부 인수: 별도 Batch

최신 아키텍처 MD는 별도 Spring Batch 서버의 선제발화 계획 생성·저장, FastAPI 메시지 생성 요청, FCM 푸시 발송을 명시한다. 분리 여부를 다시 질문하지 않는다.

- 양호님 답변 대기: 코드 위치·실행 명령/프로파일·자동 예약 또는 외부 호출 조건·필수 환경변수.
- 담당자가 README·.env.example·MR로 공유하면 먼저 읽고 없는 필수 정보만 확인한다.
- Batch 준비가 끝나기 전 메인 API·AI 테스트용 Jenkinsfile 작성까지 중단할 필요는 없다.

## 4. 역할·완료 범위

62번은 메인 API 입력 정보 확보, Batch 인수 대기 상태다. 티켓 전체 완료나 상태 자동 변경은 하지 않는다.
인프라는 67번 Dockerfile·Compose 및 115번 격리된 테스트 환경을 구성·검증한다. 앱·SQL·업무 테스트를 임의 변경하지 않는다.
