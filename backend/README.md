# 피치톡 메인 API 서버 (backend)

Spring Boot 메인 API 서버. 회원·인증, 채팅, 구독·결제를 담당하고(관리자 API는 예정) PostgreSQL `public` 스키마를 읽고 쓴다.
전체 구성은 [docs/architecture/architecture_latest.md](../docs/architecture/architecture_latest.md) 참고.

| 항목 | 값 |
| --- | --- |
| Java | 21 |
| Spring Boot | 4.1.1 |
| 빌드 | Maven 멀티모듈 (`./mvnw`, 아래 "모듈 구조") |
| DB | PostgreSQL + JPA + Flyway (V1~V10), Redis (Refresh Token·채팅 잠금) |
| 기본 경로 | `/api` (헬스체크: `GET /api/health`) |

로컬 실행 절차는 [docs/local-db-setup.md](docs/local-db-setup.md) 참고.

## 모듈 구조

선제발화 배치 서버를 별도 Spring Boot 서버로 띄우기 위해 Maven 멀티모듈로 나눴다 (S15P31C109-266). 명령은 `backend/`에서 그대로 친다 (`./mvnw test`, `./mvnw package`). 부모가 자식을 의존 순서대로 빌드한다.

```text
backend/
├── pom.xml      부모. packaging=pom, 모듈 목록, 버전(properties·BOM)만. 의존성은 자식 각자
├── common/      api·batch가 같이 쓰는 테이블의 엔티티·리포지토리 (user·character·chat). 라이브러리 jar
├── api/         메인 API 서버. 지금까지의 src 전부 + Flyway 마이그레이션 + 테스트. 실행 jar (api/target/*.jar)
└── batch/       선제발화 배치 서버 (예정)
```

- `common`에 두는 기준: **두 서버가 같이 쓰는 테이블만.** 한쪽만 쓰는 것(구독·결제는 api만)은 그 서버 모듈에 둔다. 배치가 필요해지면 그때 옮긴다 (패키지는 같고 폴더만 이동).
- 엔티티는 다른 영역을 객체가 아닌 ID(`Long`)로 참조하므로 영역 단위로 나눌 수 있다.
- `common`은 `spring-boot-starter-data-jpa`와 PostgreSQL 드라이버만 의존한다. `spring-boot-maven-plugin`은 main 클래스가 있는 `api`에만 둔다.
- Flyway 마이그레이션은 `api`에만 있다 (스키마 주인은 메인 API). 배치는 스키마를 만들지 않고 쓰기만 한다.
- `.env`는 `api/.env`에 둔다 (`application-local.properties`와 테스트가 작업 폴더 기준으로 읽는다).

## 패키지 구조

기준 패키지는 `com.peachfive.peachtalk`. **기능(도메인)별로 패키지를 나누고, 각 기능 안을 계층별로 한 번 더 나눈다.**
나중에 배치 서버(선제발화)를 분리할 때 기능 패키지 단위로 옮기기 쉽게 하기 위한 구조다.

아래 트리는 폴더를 이렇게 잡으라는 **예시**다. 여기 적힌 파일을 만들라는 뜻이 아니며, 다른 기능 패키지도 `chat/`과 같은 패턴을 따른다.

```text
com.peachfive.peachtalk
├── PeachtalkApplication.java
├── common/          공용. config(설정 클래스) · exception(공통 오류 처리) · response(공통 응답 규격) · security(JWT 인증) · storage(이미지 저장소 fake/S3)
├── user/            회원·인증 (김은혜)                      ...
├── subscription/    플랜·구독·결제·저장 카드 (김은혜). config(빌링키 암호화)·exception을 추가로 둠
├── character/       캐릭터·페르소나 조회 (관리자가 등록, 채팅이 읽음)   ...
├── chat/            대화·메시지 저장·이력·FastAPI 연계 (오양호)
│   ├── controller/ChatController.java
│   ├── service/ChatService.java
│   ├── service/AiClient.java              FastAPI 호출
│   ├── repository/MessageRepository.java
│   ├── entity/Message.java
│   ├── dto/SendMessageRequest.java
│   └── dto/AiChatResponse.java
└── admin/           관리자 API (오양호, 예정)              ...
```

각 기능 패키지 안은 아래 다섯 하위 패키지로 나누고, 처음엔 필요한 것만 만들고 파일이 생길 때 추가한다. 기능 전용 설정·예외가 필요하면 `config`·`exception`을 더 둔다 (`subscription/` 참고).

| 하위 패키지 | 두는 것 | 규칙 |
| --- | --- | --- |
| `controller` | `@RestController` | HTTP 요청을 받아 검증·변환만 하고 로직은 service에 위임 |
| `service` | `@Service` | 비즈니스 로직과 트랜잭션 경계. 외부 API 호출 클라이언트(예: FastAPI)도 여기 |
| `repository` | JPA `Repository` 인터페이스 | DB 접근 |
| `entity` | `@Entity` | DB 테이블과 1:1인 클래스 |
| `dto` | 요청·응답 record/class | 엔티티를 그대로 밖에 내보내지 않기 위한 것 |

## 오류 응답

오류는 `{"code", "message"}` 두 필드로 응답한다 (앱·FastAPI와 합의, S15P31C109-105). 기능 코드는 `throw new BusinessException(ErrorCode.X)`만 하고, 응답 변환은 `common/exception/GlobalExceptionHandler`가 맡는다. 새 오류는 `ErrorCode`에 대문자 스네이크 케이스로 한 줄 추가한다.

## 환경변수

이름과 설명은 [api/.env.example](api/.env.example)에 있다 (`api/.env`로 복사). 로컬(`local` 프로필)은 복사만 해도 뜨지만, 서버 프로필에서는 **`JWT_PRIVATE_KEY`·`JWT_PUBLIC_KEY`·`BILLING_KEY_SECRET`이 비어 있으면 앱이 시작하지 않는다.** 실제 FastAPI와 연결하려면 `AI_CLIENT=fastapi`, 토스 결제는 `PAYMENT_GATEWAY=toss`와 `TOSS_SECRET_KEY`가 필요하다.
