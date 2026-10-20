# BE 서비스 실행 정보 인수 기록

- 관련 Jira: S15P31C109-62 / 후속 구성: S15P31C109-67
- 확인일: 2026-10-20, 저장소 기준: origin/dev 25f295c (S15P31C109-108 병합 포함)
- 근거: 사용자 전달 BE 담당자 답변, Docker 실행 확정 및 최신 dev 코드 정적 검토
- 범위: 현재 확보한 실행 정보 정리. 빌드·기동·기능 테스트는 수행하지 않았다.

## 1. 확인된 정보

| 항목 | 확인 내용 |
|---|---|
| Java | 21 ([pom.xml](../../backend/pom.xml)에서 확인). 상세 이미지·패치 버전은 컨테이너 구성 시 확인 |
| Spring Boot | 4.1.1 (pom.xml의 parent에서 담당자 전달값과 일치 확인) |
| Maven | 3.9.15. mvnw·mvnw.cmd 및 [.mvn/wrapper/maven-wrapper.properties](../../backend/.mvn/wrapper/maven-wrapper.properties)의 distributionUrl 확인 |
| Spring 포트 | 8080, context-path /api ([application.properties](../../backend/src/main/resources/application.properties)에서 확인) |
| PostgreSQL 포트 | 기존 컨테이너 내부 5432. 같은 Compose 네트워크에서 db:5432 사용 |
| 개발 실행 방향 | Spring도 Docker로 실행하고 기존 Redis·PostgreSQL에 연결하는 방향으로 확정. 실제 구성·연결은 67번에서 검증 |
| Redis 연결 | 같은 Compose 네트워크의 redis:6379 사용. 이 방식에는 PC 접속용 Redis 포트 추가가 필요하지 않음 |

## 2. 기존 DB·Redis 준비 상태

근거: [로컬 Compose](../compose.local.yaml), [실행 안내](../README.md).

- 프로젝트 이름 peachtalk-local, DB·Redis 컨테이너와 개별 데이터 볼륨이 구성되어 있다.
- Redis 7.4는 로컬 검증값이며 AOF·/data 볼륨·PING 헬스체크를 사용한다. 호스트 포트와 인증은 미설정이다.
- Redis 정상 재시작 후 테스트 값 유지까지 확인된 상태다. Spring 연결·토큰 업무 기능은 아직 검증하지 않았다.
- 이전 BE 답변 기준 Redis는 로그인 토큰 및 로그아웃·탈퇴·차단 토큰 블랙리스트 용도이며 보존을 희망한다. 대화 횟수 카운터는 미정이다.
- 위 로컬 설정을 공용 서버의 최종 인증·보존 정책으로 확정한 것은 아니다.

## 3. 아직 받을 내용

| 항목 | 현재 상태·다음 처리 |
|---|---|
| BE 코드·실행 README | backend/ 초기 코드·pom.xml·Wrapper·기본 설정을 수령했다. backend/README.md는 아직 없으며 담당자가 설정 완료 후 공유 예정 |
| 빌드·실행 명세 | Maven Wrapper 및 Spring Boot Maven 플러그인 존재 확인. 담당자 실행 안내·프로파일·산출물 실행 절차는 README 수령 후 확인. 이번 작업에서 빌드하지 않음 |
| 연결 설정 | 현재 pom.xml에는 DB·Redis 클라이언트 의존성이 없으며 application.properties에도 연결 설정이 없다. 담당자 구현·환경변수명 수령 후 반영. 비밀값은 기록하지 않음 |
| 배치 실행 방식 | 답변 미수령. 현재 아키텍처는 별도 Spring Batch 서버를 표시하지만 실제 구현·실행 단위는 BE 담당자 확인 후 구성 |
| 상태 확인 | [HealthController](../../backend/src/main/java/com/peachfive/peachtalk/common/HealthController.java)에서 GET /api/health → HTTP 200, status: UP 확인. DB 확인은 S15P31C109-110 후속으로 명시돼 있으며 현재 서버 응답 확인용이다. 실제 호출은 미수행 |

이미 답변받은 버전·포트·Docker 실행 여부는 반복 질문하지 않는다. README 수령 후 부족한 실행 필수 정보만 확인한다.

## 4. 역할과 후속 작업

- 62번: 현재 수령한 정보는 기록 완료. BE 초기 코드는 수령했고 README·필수 연결 설정 인수는 남아 있으며 티켓 전체 완료를 의미하지 않는다.
- 67번: 인프라 담당이 수령한 실행 명세로 Dockerfile·.dockerignore·Compose를 작성하고 빌드·연결을 검증한다.
- BE 담당: 애플리케이션·Redis 클라이언트·토큰 로직·스키마·마이그레이션·기능 테스트를 담당한다. 인프라에서 임의 구현하지 않는다.
- 이번 변경은 문서만 포함하며 기존 Compose·데이터 볼륨·Redis 포트를 변경하지 않는다.
