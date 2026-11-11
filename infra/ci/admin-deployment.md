# 관리자 웹: dev-ci 빌드 → ec2-ci 수동 배포 (S15P31C109-160)

## 잡 역할과 실행 순서

1. `dev` 병합 시 기존 웹훅이 `peachtalk-dev-ci`를 실행한다. BE·AI 검사, 관리자 웹 테스트·린트·빌드 후 산출물을 Jenkins에 보관한다. 운영에는 게시하지 않는다.
2. 필요한 운영 API를 먼저 반영하고 웹과의 호환성을 운영자가 확인한다. 파이프라인은 API 호환성이나 APK 배포 완료를 자동 판정하지 않는다.
3. dev-ci의 최종 SUCCESS를 확인하고 `peachtalk-ec2-ci`를 직접 실행한다. `DEPLOY_ADMIN_WEB`와 `ADMIN_API_VERIFIED` 체크박스는 제거했다. `BUILD_SERVICE_IMAGES`는 dev-ci 전용이며 ec2-ci에서는 끈다(켜면 오류).
4. ec2-ci는 최신 완료·성공한 dev-ci 빌드의 manifest와 tar를 Copy Artifact로 가져온다. 소스 checkout은 검증·배포 스크립트를 읽기 위한 것이며, BE·AI·관리자 웹 재검사/재빌드나 테스트 DB 생성은 하지 않는다.
5. 가져온 산출물의 생산 잡·빌드 번호·커밋·압축파일 SHA-256·내부 파일 SHA-256·HTML 자산 참조를 확인한다. checkout한 최신 dev와 다르면 실패하며 오래된 성공 산출물로 대체 배포하지 않는다.
6. 배포 후 HTTPS 리다이렉트, HTML/JS/CSS 해시, 하위 경로, 캐시, 없는 자산 404를 검증한다. `admin-result.json`의 `DEPLOY_PASSED` 및 운영 로그인·데이터 조회를 확인한다.

최신 dev-ci가 아직 진행 중이거나 실패했거나 산출물이 삭제된 경우 ec2-ci는 배포하지 않는다. dev-ci가 성공한 뒤 ec2-ci를 다시 실행한다. `SKIPPED_STALE`도 ec2-ci 실패로 보고하므로 SUCCESS가 미배포로 오해되지 않는다.

## 화면과 GitLab 결과

- dev-ci: 기존 검사 단계와 `Admin web checks and build`.
- ec2-ci: `Fetch successful dev-ci artifacts` → `Verify and restore admin artifact` → `Deploy and verify admin web`. 검사·빌드 단계는 건너뛴 것으로 표시된다.
- ec2-ci 설명과 로그에 원본 dev-ci 빌드 번호·커밋을 기록하고 Jenkins fingerprint로 산출물 관계를 남긴다.
- GitLab은 기존 `jenkins/peachtalk-dev-ci`, `jenkins/peachtalk-ec2-ci` 커밋 상태를 각각 유지한다. checkout과 산출물 SHA가 같아야 게시하며 실패는 해당 ec2-ci 상태에 반영한다.

## 설치와 첫 적용

Jenkins 공식 Copy Artifact 플러그인이 필요하다. Production 모드를 유지하고 dev-ci의 `copyArtifactPermission`은 `peachtalk-ec2-ci`만 지정한다. 익명 조회나 인증정보 추가는 필요 없다. `lastSuccessful(stable: true)`로 완료된 SUCCESS 빌드만 선택한다.

MR 병합 후 **새 Jenkinsfile로 dev-ci가 한 번 성공한 뒤** ec2-ci를 실행한다. 이전 형식의 manifest는 생산 빌드/압축파일 해시가 없어 거절한다. 잡 화면의 이전 체크박스는 새 파이프라인 첫 실행 때 제거되며 코드에서는 사용하지 않는다. ec2-ci 실행은 운영 배포 요청이므로 단순 확인 목적으로 실행하지 않는다. 웹훅/upstream/Replay로 ec2-ci를 실행하면 배포를 거절한다. dev-ci에서 ec2-ci를 자동 호출하는 연결은 추가하지 않는다.

## 배포 보호와 범위

- 기존 `/srv/peachtalk/www/.admin-deploy.lock`으로 배포를 직렬화한다. 인증된 원격 dev SHA를 게시 준비 전·후 확인한다.
- 고유 `releases/admin-<sha>-<임의값>`을 준비하고 `/srv/peachtalk/www/admin` 링크를 원자적으로 교체한다. 이전 해시 자산을 보존한다.
- HTTPS 검증 실패 시 이전 링크로 복구한다. 중단 기록이 남으면 다음 배포에서 복구한다. 릴리스는 자동 삭제하지 않는다.
- 압축 해제는 경로 이탈·중복 파일·심볼릭/하드 링크·특수 파일·과도한 크기를 거절하고 검증 완료 전 운영 파일에 접근하지 않는다.
- 관리자 웹 정적 파일만 게시한다. APK 기존 빌드·배포, 메인 API·AI·Batch 배포, nginx·DB·방화벽은 변경하지 않는다.
- 기존 native `peachtalk-ci` 에이전트와 nginx를 사용한다. 웹 루트와 releases의 기존 root:peachtalk-ci/2775 권한을 유지한다. Jenkins 산출물 보관 정책(최근 5개 빌드)은 유지한다.

## 검증

Linux에서 `python3.11 -m unittest discover -s infra/ci -p 'test_deploy_admin.py'` 실행. 정상 산출물 복원, 다른 커밋·빌드 거절, 압축/내부 파일 변조 거절, 경로 이탈·링크·중복 거절, 오래된 dev 차단, 배포 후 검증 실패 복구와 자산 보존을 검사한다. 운영 전환 검증은 MR 리뷰·병합 후 dev-ci 성공, 수동 ec2-ci 실행으로 한다.

Copy Artifact의 결과 환경변수는 현재 Pipeline 실행에서 null이 될 수 있어 사용하지 않는다. includeBuildNumberInTargetPath로 생성된 숫자 폴더에서 원본 빌드 번호를 읽고 manifest의 producer_build와 대조한다. 폴더가 없거나 여러 개이거나 링크이면 실패한다.
