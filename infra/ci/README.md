# Jenkins 검증 파이프라인 (115번)

관련 Jira: S15P31C109-115. 기준 dev: 6a824ed, 아키텍처 v3. 설계는 [114번 문서](../docs/cicd-pipeline-design.md)를 따른다.

## 현재 구현 범위

`Checkout → 환경·Compose 검사 → 격리된 DB·Redis → BE 테스트 → AI 테스트 → 선택적 이미지 빌드`를 Jenkins stage로 표시한다.
JUnit 결과와 소스 SHA를 보관하고 성공·실패·취소 후 이 빌드의 CI 프로젝트만 정리한다.
62번의 Batch 답변을 기다리더라도 메인 API·AI 검증은 준비할 수 있다.

실제 Jenkins 잡 실행은 아직 미검증이다. Jenkins 컨트롤러를 설치하거나 임의 주소로 연결하지 않는다.
GitLab 상태·실행 링크 보고는 116번에서 채택 플러그인/API와 정확한 커밋 SHA로 연결한다. 현재 보고가 구현됐다는 뜻은 아니다.
이미지 push·EC2 배포·자격증명 주입·Batch 실행은 포함하지 않는다. 115번 전체 완료는 실제 잡 검증과 남은 이미지 빌드 연결을 확인한 뒤 판단한다.

## 에이전트 준비 조건

- `peachtalk-ci` 라벨의 전용 native Linux 에이전트. Java 21, Python 3.11.9(venv/pip 포함), Bash·Git·sha256sum·awk.
- 같은 호스트의 Linux Docker Engine(unix socket), Compose v2의 `up --wait --wait-timeout` 지원.
- 에이전트와 Docker가 같은 loopback을 사용해야 한다. 원격 daemon/소켓만 공유한 컨테이너형 에이전트는 현재 구성에서 지원하지 않는다.
- Pipeline Declarative·Git·JUnit 및 사용하는 SCM 잡 플러그인. `checkout scm`을 위해 Pipeline from SCM/Multibranch 설정이 필요하다.
- Maven Wrapper 배포본·Python 패키지·컨테이너 레지스트리에 접근 가능한 네트워크.
- 운영/개발 계정·API 키·실제 .env를 두지 않는다. 신뢰하지 않는 MR 코드를 Docker 권한이 있는 공용 에이전트에 실행하지 않는다. 초기에는 팀 내부 신뢰된 브랜치만 수동 검증한다.

`deleteDir()`는 Jenkins가 할당한 해당 잡 workspace만 초기화한다. 운영 데이터나 수동 작업 파일을 Jenkins workspace에 보관하지 않는다.
소스는 `checkout scm`이 선택한 커밋을 사용하고 `.ci-state/source-sha.txt`에 기록한다. 중간에 dev 최신 HEAD를 다시 체크아웃하지 않는다.
`disableConcurrentBuilds()`는 이 잡의 동시 실행만 막는다. 실제 환경 배포 직렬화는 배포 구현 때 별도로 구성한다.

## 테스트 DB와 초기화

[CI Compose](compose.yaml)는 local/prod와 독립 실행한다. 프로젝트는 Jenkins URL·잡 이름·빌드 번호의 해시로 구분하며 고정 container_name이나 공유 named volume을 사용하지 않는다.
DB·Redis PC 접속 포트는 loopback의 임의 빈 포트로 할당한다. 스크립트가 실제 포트를 조회하므로 개발용 5432·6379와 충돌하지 않는다.
DB 데이터는 tmpfs이며 종료 시 폐기된다. 비밀번호는 CI에서만 쓰는 공개 테스트 값이다.

- BE: 담당자 설정대로 테스트 컨텍스트 시작 시 Flyway 실행. public 소유 SQL은 수정하지 않으며 현재 업무 SQL이 없는 상태도 정상 입력이다.
- AI: 기존 담당자 Alembic 명령을 **폐기되는 CI DB에만** 적용한 뒤 pytest 실행. 개발·공용 DB에는 적용하지 않는다. SQL·테스트를 새로 만들거나 수정하지 않는다.
- Redis PING은 CI 서버 준비 확인이며 Spring Redis 클라이언트·토큰 업무 로직 성공을 뜻하지 않는다.
- pytest가 skip한 테스트는 Jenkins 보고서에서 그대로 확인한다. 보고서 생성 자체가 전체 기능 통합 성공을 뜻하지 않는다.

## 67번 이미지 입력 대기

기본 `BUILD_SERVICE_IMAGES=false`. 사용자가 활성화하면 `infra/docker/ai/Dockerfile`, `infra/docker/backend/Dockerfile` 및 local Compose의 `ai`·`backend` build 정의가 있어야 한다. 없으면 실패하며 성공으로 건너뛰지 않는다.
명칭이 67번에서 달라지면 검증·빌드 대상을 함께 맞춘다. 별도 docker build/run 대신 Compose build를 재사용한다.
현재 SHA는 기록하지만 레지스트리용 SHA 태그·digest와 push 권한은 이미지 저장소 확정 후 구현한다.

## 실제 검증 순서

1. Jenkins 환경 확보 후 Declarative linter에서 Jenkinsfile 검증. 전용 에이전트에서 수동 실행한다.
2. BE/AI 결과·skip 목록·source SHA가 기대한 커밋과 일치하는지 확인한다.
3. 테스트 실패 시 후속 이미지 단계가 실행되지 않고, 종료 시 CI 컨테이너가 정리되는지 확인한다.
4. 서로 다른 빌드·로컬 DB의 포트/프로젝트가 분리되는지 확인한다. 중단·daemon 장애로 정리가 실패하면 `.ci-state/ci-services.txt`와 정확한 CI 프로젝트를 확인해 관리자가 정리한다.
5. 67번 입력이 준비되면 이미지 옵션 활성화 후 빌드 결과를 확인한다. 이 단계 전까지 이미지 검증 완료로 처리하지 않는다.

현재 가능한 검증은 Bash 문법·Compose 구성 검사·소스 대조다. Jenkins 전용 DSL은 일반 Groovy 구문 검사만으로 검증 완료라고 하지 않는다.

공식 근거: [Jenkins Pipeline 문법](https://www.jenkins.io/doc/book/pipeline/syntax/), [JUnit 결과](https://www.jenkins.io/doc/pipeline/steps/junit/), [Compose up](https://docs.docker.com/reference/cli/docker/compose/up/).

## 아키텍처 v3 적용 (2026-10-21)

- public은 Spring·Batch, ai는 FastAPI만 읽고 쓴다. FastAPI가 public을 조회하는 테스트·설정을 인프라에서 추가하지 않는다. 페르소나·대화 이력은 메인 API 요청으로 전달한다.
- CI는 임시 DB의 공통 테스트 계정으로 담당자 테스트를 실행한다. 이 테스트 성공은 서비스별 DB 계정 권한·스키마 접근 차단 검증을 의미하지 않는다. 서버용 권한은 별도 설정·검증한다.
- AI 입력·출력 안전성과 차단 판단은 FastAPI, 이용 정책·메시지 상태 저장은 Spring 책임이다. 해당 업무 테스트는 담당자 산출물을 사용한다.
- 현재 채팅 흐름에서 TTS·S3는 후속이다. 단위·DB 테스트 단계에 실제 GMS·TTS·S3 키를 요구하거나 제공하지 않는다. 향후 외부 연동 테스트는 별도 자격증명·격리 조건을 확보한 뒤 구성한다.
- 기억 추출·저장은 응답 후 비동기다. /health와 단일 채팅 응답만으로 비동기 처리 완료를 주장하지 않는다. 기능 완료 검증은 담당자 테스트로 확인한다.
- 별도 Batch 실행 정보는 계속 인수 대기다. Jenkins 테스트 준비 때문에 실행 방식을 임의 구현하지 않는다.


## WSL 수동 검증 결과 (2026-10-21)

사용자 실행으로 preflight, CI DB·Redis 준비, BE BUILD SUCCESS, AI pytest passed 및 cleanup을 확인했다. Python 실행 바로가기 경로로 venv를 생성할 때 ensurepip가 실패하여, 실제 설치 경로를 해석한 Python으로 생성하도록 수정했다. uv 설치 자체는 CI 필수 조건이 아니다. Jenkins 잡·리포트 수집·실패 경로 및 이미지 빌드는 아직 검증 전이다.
