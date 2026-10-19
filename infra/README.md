# 로컬 Nginx 실행 검증

앱·백엔드 없이 Docker Compose 실행 환경을 확인하는 사전 검증용 구성이다.
실제 PeachTalk 서비스 배포 설정과는 구분한다.

- 관련 Jira: https://ssafy.atlassian.net/browse/S15P31C109-10
- 최초 검증일: 2026-10-12:
    개인 브랜치의 `infra-demo/` 구성을 팀 공유용 `infra/`로 옮겼다. 현재는 Nginx 사전 검증 구성이며, 실제 서비스 인프라는 후속 작업으로 확장한다.

## 사전 조건

- Docker Desktop이 설치되어 있고 Linux 컨테이너 엔진이 실행 중이어야 한다.
- 아래 명령은 저장소 최상위 폴더의 Git Bash에서 실행한다.
- PC의 18080 포트를 다른 프로그램이 사용하지 않아야 한다.

## 구성

- 서비스 이름: `web`
- 이미지: `nginx:stable-alpine`
- 접속 주소: http://127.0.0.1:18080/
- 포트 연결: PC의 `127.0.0.1:18080` → 컨테이너의 `80`

`127.0.0.1`로 제한하므로 해당 PC에서만 접속할 수 있다.
팀원은 같은 파일을 사용해 각자의 PC에서 별도 컨테이너를 실행한다.

## 설정 검사

```bash
docker compose -f ./infra/compose.yaml config
```

설정의 문법과 해석 결과를 확인한다.
이 명령만으로 컨테이너가 실행되지는 않는다.

## 실행

```bash
docker compose -f ./infra/compose.yaml up -d
```

처음 실행할 때는 이미지 다운로드를 위한 인터넷 연결이 필요하다.
컨테이너는 백그라운드에서 실행된다.

브라우저에서 http://127.0.0.1:18080/ 에 접속한다.
`Welcome to nginx!`가 표시되면 HTTP 접속에 성공한 것이다.

## 상태 및 로그 확인

```bash
docker compose -f ./infra/compose.yaml ps
docker compose -f ./infra/compose.yaml logs --tail=50 web
```

`ps`로 실행 상태와 포트를 확인하고, `logs`로 Nginx 로그를 확인한다.

## 재시작

```bash
docker compose -f ./infra/compose.yaml restart web
```

재시작 후 브라우저를 새로고침해 기본 페이지가 다시 표시되는지 확인한다.
이 명령은 기존 컨테이너를 재시작하며 Compose 설정 변경을 반영하는 용도는 아니다.

## 테스트 종료

```bash
docker compose -f ./infra/compose.yaml down
```

이 구성의 컨테이너와 기본 네트워크를 정리한다.
다운로드한 이미지는 로컬에 남는다.

다시 실행하려면 `up -d` 명령을 사용한다.

## 검증 결과

2026-10-12 로컬 환경에서 다음 항목을 확인했다.

- Docker 엔진 연결 성공
- `hello-world` 이미지 다운로드 및 컨테이너 실행 성공
- Compose 설정 검사 성공
- Nginx 이미지 다운로드 및 컨테이너 실행 성공
- 브라우저에서 `Welcome to nginx!` 표시
- Nginx 재시작 후 브라우저 재접속 성공

팀원 PC에서의 재현과 아래 로그 확인 명령·종료 절차는 별도 검증이 필요하다.

## 문제 해결

### Compose 파일을 찾지 못하는 경우

저장소 최상위 폴더에서 실행 중인지 확인한다.
Git Bash에서는 다음처럼 슬래시(`/`)로 경로를 작성한다.

```bash
docker compose -f ./infra/compose.yaml config
```

### Docker 엔진에 연결하지 못하는 경우

Docker Desktop을 실행하고 엔진 시작이 완료될 때까지 기다린다.

```bash
docker info --format '{{.ServerVersion}}'
```

### 브라우저 접속이 안 되는 경우

컨테이너 상태와 로그를 확인한다.

```bash
docker compose -f ./infra/compose.yaml ps
docker compose -f ./infra/compose.yaml logs --tail=50 web
```

컨테이너가 실행 중인지, 포트가 `127.0.0.1:18080`에 연결됐는지 확인한다.
실행 시 포트 충돌 오류가 발생했다면 18080 포트를 사용하는 프로그램을 확인한다.

## 범위와 후속 작업

현재 구성은 각자 PC에서 실행하는 Nginx 사전 검증 환경이다.

다음 항목은 포함하지 않는다.

- 공동 개발 서버
- HTTPS 및 인증서
- Spring·FastAPI·PostgreSQL·Batch 연결
- TTS·S3·FCM 연동
- GitLab CI/CD
- APK 빌드·내부 배포

실제 서비스 구성은 팀의 실행 규격을 확인한 뒤 별도로 구축한다.
이 파일이 `dev`에 반영되어도 실제 서비스 인프라가 구축된 것은 아니다.

## 로컬 PostgreSQL·Redis 검증 환경

서버용 최종 설정이 아닌 로컬 검증용 구성이다.
버전은 팀 최종 확정 전이며, DB 계정은 로컬 테스트 전용이다.
Redis는 인증 미설정 상태이므로 공용 서버에 그대로 사용하지 않는다.

### 실행

Docker Desktop 실행 후 저장소 최상위의 Git Bash에서 수행한다.

```bash
docker compose -f ./infra/compose.local.yaml config --quiet
docker compose -f ./infra/compose.local.yaml up -d
docker compose -f ./infra/compose.local.yaml ps
```

이 파일은 PostgreSQL과 Redis만 실행한다. Nginx는 포함하지 않는다.

### 연결

- PostgreSQL: PC에서 `127.0.0.1:5432`로 접속
- 포트 변경: 실행 시 `DB_PORT` 지정 및 앱의 DB 접속 포트도 변경
- Redis: 호스트 포트 미공개
- 같은 Compose 네트워크의 컨테이너에서는 `db:5432`, `redis:6379` 사용
- PC에서 직접 실행하는 Spring은 현재 설정으로 Redis에 바로 접속할 수 없음

### 검증 결과

- PostgreSQL 17.11 접속·상태 검사 정상
- pgvector 0.8.7 사용 가능, 확장은 아직 활성화하지 않음
- PostgreSQL 재시작 후 SQL 접속 정상
- Redis 상태 검사와 PING 응답 정상
- Redis 테스트 키 저장 후 정상 재시작했을 때 값 유지 확인
- 검증용 Redis 키 삭제 완료

AI 스키마와 pgvector 활성화는 AI 담당자의 마이그레이션 절차를 따른다.
AI 마이그레이션·Spring 연결·토큰 기능·비정상 종료 시 보존은 미검증이다.

### 종료와 데이터 보존

```bash
docker compose -f ./infra/compose.local.yaml down
```

일반 종료에서는 데이터 볼륨이 유지된다.
`down -v`는 데이터 볼륨까지 삭제하므로 일반 종료에 사용하지 않는다.

### 프로젝트 분리

이 구성은 `name: peachtalk-local`을 사용해 기존 Nginx 구성과
Compose 프로젝트를 분리한다.

고정 `container_name`을 사용하지 않으며, 컨테이너 이름은 Compose가 생성한다.
서비스에 명령을 실행할 때는 `docker compose ... exec db` 또는
`docker compose ... exec redis`를 사용한다.

프로젝트 이름 변경으로 새 데이터 볼륨을 사용한다.
이전 `infra` 프로젝트의 데이터는 자동 이전되지 않으며,
기존 볼륨은 별도로 삭제하지 않았다.