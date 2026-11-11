# 관리자 웹 자동 검사·빌드와 수동 배포 (S15P31C109-160)

두 운영 CI 잡 `peachtalk-dev-ci`(기존 dev Push 웹훅)와 `peachtalk-ec2-ci`(기존 수동 실행)는 같은 루트 Jenkinsfile을 사용한다. 이 변경은 기존 트리거와 소스 checkout을 유지한다. `BUILD_SERVICE_IMAGES=false`여도 관리자 웹은 검사·빌드한다. 운영 게시는 기본으로 비활성화하며, 두 잡의 사용자 수동 실행에서만 API 반영 확인 후 선택할 수 있다. 다른 잡에서는 검사·빌드만 수행한다.

## 수동 게시 선택

- `DEPLOY_ADMIN_WEB=false`(기본): 검사·빌드·산출물 보관까지만 수행한다. dev Push 웹훅은 이 경로를 사용한다.
- API 담당자의 배포 결과와 이번 웹이 호출하는 운영 API의 호환성을 확인한 뒤 Jenkins **Build with Parameters**에서 `DEPLOY_ADMIN_WEB=true`, `ADMIN_API_VERIFIED=true`를 함께 선택한다. API 확인은 운영자의 확인이며 코드가 호환성을 자동 판정했다는 뜻이 아니다.
- 게시 요청에 사용자 수동 실행 원인(UserIdCause)이 없거나 다른 원인이 섞이면 시작 단계에서 실패한다. 웹훅·upstream·Replay 실행은 게시할 수 없다. API 확인만 선택하고 게시를 선택하지 않으면 빌드만 한다.
- `peachtalk-ec2-ci`는 기존 `*/dev` checkout을 사용하므로 수동 게시에 권장한다. `peachtalk-dev-ci`에서 수동 실행할 경우 기존 SCM 입력 `gitlabAfter`에 최신 dev SHA가 필요하다. checkout과 배포 직전 원격 dev 확인을 모두 통과해야 한다.
- 최초 MR 병합 후 일반 빌드를 한 번 실행해야 새 파라미터가 잡 화면에 등록될 수 있다. 이 최초 실행은 배포 선택값이 없어 게시하지 않는다.

## 실행 순서

1. 기존 BE·AI 테스트와 선택적 이미지 빌드 후 Node 24 Alpine 컨테이너에서 관리자 웹 `npm ci`, 테스트, 린트, 빌드를 실행한다. 컨테이너는 에이전트 UID/GID로 실행하고 비밀 환경변수를 전달하지 않는다.
2. 소스 SHA, 산출물 SHA-256 목록과 tar 파일을 `.ci-state/admin-*`에 남긴다.
3. 수동 게시와 API 반영 확인을 모두 선택하고 Jenkins post의 always 정리·JUnit 판정까지 성공한 경우에만 배포한다. 기본 실행, 실패·불안정·취소 상태에서는 운영 웹을 교체하지 않는다.
4. 두 잡이 공유하는 `/srv/peachtalk/www/.admin-deploy.lock`으로 배포를 직렬화한다. 기존 읽기 전용 SCM Credentials `gitlab-peachtalk-read`로 원격 dev HEAD를 조회한다. 검사한 소스가 최신 dev와 다르면 `SKIPPED_STALE`로 기록하고 교체하지 않는다. 파일 준비 뒤에도 다시 확인한다.
5. `releases/admin-<sha>-<임의값>`에 파일을 준비하고 `/srv/peachtalk/www/admin` 심볼릭 링크를 원자적으로 교체한다. 기존 해시 자산도 보존해 이전 HTML을 연 브라우저의 후속 자산 요청을 지원한다. 릴리스와 누적 자산은 자동 삭제하지 않는다.
6. HTTPS 리다이렉트·HTML 및 JS/CSS 해시·캐시·하위 경로·없는 자산 404를 확인한다. 실패하면 기존 링크로 복구한다. SIGTERM은 복구를 시도하고, 강제 종료로 pending 기록이 남으면 다음 배포에서 이전 링크를 복원한 뒤 진행한다.
7. 결과 JSON·빌드 tar·manifest를 Jenkins 산출물로 남기고 기존 GitLab 상태 보고에 반영한다. `DEPLOY_PASSED`만 실제 배포 성공이다. `SKIPPED_STALE`은 배포 성공이 아니다.

## 서버 준비

기존 EC2의 native `peachtalk-ci` 에이전트와 호스트 nginx를 사용한다. Node나 SSH 키를 서버에 추가 설치하지 않는다. `/srv/peachtalk/www`와 그 아래 `releases` 디렉터리만 `root:peachtalk-ci`, 모드 `2775`로 준비한다. 기존 릴리스 파일 소유권은 유지한다. 에이전트가 웹 배포 디렉터리에서 릴리스 생성·링크 교체를 할 수 있도록 하는 범위이며 `/home`, nginx 구성, API/DB 설정에는 권한을 부여하지 않는다.

nginx는 인수 자료의 `/admin`·`/admin/assets` 설정을 이미 사용해야 한다. 정적 파일 링크 교체에는 nginx reload가 필요 없다. 다른 호스트의 같은 라벨 에이전트에서는 사용하지 않는다. 배포 경로와 HTTPS 검사 대상이 같은 서버라는 조건이 필요하다.

## 범위와 한계

- 수동 선택한 관리자 웹 정적 파일만 게시한다. 메인 API·DB·AI·Batch와 APK는 이 단계에서 배포하지 않는다. 새 관리자 API가 필요한 변경은 해당 API를 먼저 배포해야 한다.
- 기존 `/api` 프록시·방화벽·계정·데이터는 수정하지 않는다. 로그인·업무 API 통합 검증을 정적 파일 HTTP 검사로 대신하지 않는다.
- 원격 dev가 최종 확인 이후 다시 변경될 수 있다. 배포 잠금은 두 잡의 링크 교체를 직렬화하며, 다음 변경을 게시하려면 다시 API 확인과 수동 게시 선택이 필요하다.
- 자동 검사·빌드 및 선택적 게시 코드의 운영 반영은 팀 규칙에 따른 MR 리뷰·dev 병합 뒤 두 잡의 실제 실행 결과로 확인한다.
- 별도 Mattermost 메시지·웹훅을 추가하지 않는다. 기존 GitLab/Jira 알림과 실제 배포 결과 알림은 구분한다.

## 검증

Linux에서 `python3.11 -m unittest discover -s infra/ci -p 'test_deploy_admin.py'`로 오래된 빌드 차단, 복사 중 dev 변경, 해시 불일치·심볼릭 링크·예상 외 파일 거절, HTTPS 실패 복구, 중단 후 복구, 이전 자산 유지·충돌을 검증한다. `bash infra/ci/admin_web.sh build`로 실제 Node 빌드를 확인한다.
