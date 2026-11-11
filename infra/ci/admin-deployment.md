# 관리자 웹 자동 배포 (S15P31C109-160)

두 운영 CI 잡 `peachtalk-dev-ci`(기존 dev Push 웹훅)와 `peachtalk-ec2-ci`(기존 수동 실행)는 같은 루트 Jenkinsfile을 사용한다. 이 변경은 기존 트리거와 소스 checkout을 유지한다. `BUILD_SERVICE_IMAGES=false`여도 관리자 웹은 검사·빌드·배포한다. 다른 잡에서는 검사·빌드만 수행한다.

## 실행 순서

1. 기존 BE·AI 테스트와 선택적 이미지 빌드 후 Node 24 Alpine 컨테이너에서 관리자 웹 `npm ci`, 테스트, 린트, 빌드를 실행한다. 컨테이너는 에이전트 UID/GID로 실행하고 비밀 환경변수를 전달하지 않는다.
2. 소스 SHA, 산출물 SHA-256 목록과 tar 파일을 `.ci-state/admin-*`에 남긴다.
3. Jenkins post의 always 정리·JUnit 판정까지 성공한 경우에만 배포한다. 실패·불안정·취소 상태에서는 운영 웹을 교체하지 않는다.
4. 두 잡이 공유하는 `/srv/peachtalk/www/.admin-deploy.lock`으로 배포를 직렬화한다. 기존 읽기 전용 SCM Credentials `gitlab-peachtalk-read`로 원격 dev HEAD를 조회한다. 검사한 소스가 최신 dev와 다르면 `SKIPPED_STALE`로 기록하고 교체하지 않는다. 파일 준비 뒤에도 다시 확인한다.
5. `releases/admin-<sha>-<임의값>`에 파일을 준비하고 `/srv/peachtalk/www/admin` 심볼릭 링크를 원자적으로 교체한다. 기존 해시 자산도 보존해 이전 HTML을 연 브라우저의 후속 자산 요청을 지원한다. 릴리스와 누적 자산은 자동 삭제하지 않는다.
6. HTTPS 리다이렉트·HTML 및 JS/CSS 해시·캐시·하위 경로·없는 자산 404를 확인한다. 실패하면 기존 링크로 복구한다. SIGTERM은 복구를 시도하고, 강제 종료로 pending 기록이 남으면 다음 배포에서 이전 링크를 복원한 뒤 진행한다.
7. 결과 JSON·빌드 tar·manifest를 Jenkins 산출물로 남기고 기존 GitLab 상태 보고에 반영한다. `DEPLOY_PASSED`만 실제 배포 성공이다. `SKIPPED_STALE`은 배포 성공이 아니다.

## 서버 준비

기존 EC2의 native `peachtalk-ci` 에이전트와 호스트 nginx를 사용한다. Node나 SSH 키를 서버에 추가 설치하지 않는다. `/srv/peachtalk/www`와 그 아래 `releases` 디렉터리만 `root:peachtalk-ci`, 모드 `2775`로 준비한다. 기존 릴리스 파일 소유권은 유지한다. 에이전트가 웹 배포 디렉터리에서 릴리스 생성·링크 교체를 할 수 있도록 하는 범위이며 `/home`, nginx 구성, API/DB 설정에는 권한을 부여하지 않는다.

nginx는 인수 자료의 `/admin`·`/admin/assets` 설정을 이미 사용해야 한다. 정적 파일 링크 교체에는 nginx reload가 필요 없다. 다른 호스트의 같은 라벨 에이전트에서는 사용하지 않는다. 배포 경로와 HTTPS 검사 대상이 같은 서버라는 조건이 필요하다.

## 범위와 한계

- 관리자 웹 정적 파일만 자동 배포한다. 메인 API·DB·AI·Batch와 APK는 이 단계에서 배포하지 않는다. 새 관리자 API가 필요한 변경은 해당 API를 먼저 배포해야 한다.
- 기존 `/api` 프록시·방화벽·계정·데이터는 수정하지 않는다. 로그인·업무 API 통합 검증을 정적 파일 HTTP 검사로 대신하지 않는다.
- 원격 dev가 최종 확인 이후 다시 변경될 수 있다. 배포 잠금은 두 잡의 링크 교체를 직렬화하며, 최신 변경은 다음 성공 빌드에서 반영한다.
- 자동 배포 코드의 운영 활성화는 팀 규칙에 따른 MR 리뷰·dev 병합 뒤 두 잡의 실제 실행 결과로 확인한다.
- 별도 Mattermost 메시지·웹훅을 추가하지 않는다. 기존 GitLab/Jira 알림과 실제 배포 결과 알림은 구분한다.

## 검증

Linux에서 `python3.11 -m unittest discover -s infra/ci -p 'test_deploy_admin.py'`로 오래된 빌드 차단, 복사 중 dev 변경, 해시 불일치·심볼릭 링크·예상 외 파일 거절, HTTPS 실패 복구, 중단 후 복구, 이전 자산 유지·충돌을 검증한다. `bash infra/ci/admin_web.sh build`로 실제 Node 빌드를 확인한다.
