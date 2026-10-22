# GitLab·Jenkins 연결 [S15P31C109-116]

- 기준: 2026-10-22, 최신 dev 2cd82b6(115번 MR !40 병합) 및 115번 최종 기록 55dcb36. 116번 브랜치에서 두 이력을 통합하며 115번 브랜치는 변경하지 않는다.
- GitLab 저장소 인증·기존 테스트는 [115번 README](../ci/README.md)를 재사용한다. 전체 설계는 [CI/CD 설계](cicd-pipeline-design.md), 실행 안내는 [68번 문서](service-runbook.md)를 따른다.

## 기존 완료와 이번 변경

| 항목 | 근거·상태 |
| --- | --- |
| 저장소 읽기·체크아웃 | 기존 peachtalk-ci-115 수동 잡에서 검증. 이미지 빌드 포함 테스트·Finished: SUCCESS도 사장님 확인 후 dev에 병합됨. 읽기용 Credential 유지 |
| BE·AI 및 정리 | 기존 Jenkins #1 성공, 실패/정상 Abort 후 정리 검증. 최신 dev 코드의 재실행 성공과 구분 |
| GitLab 플러그인 | 사장님 설치 완료 보고 |
| 결과 보고 API 연결 | 결과 보고용 API token Credential gitlab-peachtalk-status, 연결 이름 gitlab-peachtalk-status. 재입력 후 Test Connection 성공·저장 보고 |
| 잡 연결 | peachtalk-ci-115에서 위 GitLab connection 선택·저장 완료 보고 |
| Jenkinsfile | checkout scm의 GIT_COMMIT과 실제 HEAD 일치 확인 후 running. 기존 always 정리·JUnit·산출물 수집 이후 cleanup에서 최종 상태 보고 추가 |
| 실제 상태 전송 | 성공·실패·정상 Abort의 Jenkins 결과와 GitLab Passed/Failed/Canceled를 사장님이 확인. 성공·중단 실행 링크 연결도 확인. 아래 증거/한계 참고 |

## 상태·소스 식별

- GitLab Plugin의 updateGitlabCommitStatus는 SCM 메타데이터를 기반으로 보고한다. 현재 단일 저장소 checkout scm 이후에만 실행하고, 실행 중 다른 브랜치를 체크아웃하지 않는다. 별도 저장소·merge checkout을 추가하면 매핑을 다시 검증한다.
- SUCCESS → success, ABORTED → canceled, FAILURE/UNSTABLE 등 → failed. 정리 실패나 JUnit 결과로 빌드가 실패/불안정이면 성공으로 보고하지 않는다.
- Jenkinsfile은 connection 이름만 참조하며 토큰 값은 Jenkins Credentials에 둔다. GitLab 상태 context는 jenkins/<JOB_NAME>, 링크는 플러그인의 Jenkins build URL을 사용한다.
- disableConcurrentBuilds는 기존 잡 단위 직렬화를 유지한다. 다른 job의 상태 context는 분리되며 다른 SHA의 결과가 최신 SHA를 덮지 않는다. 같은 SHA를 병렬 검증하는 별도 잡에서 동일 context를 사용하지 않는다.
- 체크아웃 이전 실패는 확인된 SHA가 없어 상태를 보내지 않는다. running 이후 프로세스 강제 종료·네트워크 장애에는 상태가 남을 수 있다. 자동 복구 완료를 보장하지 않는다.
- 플러그인 API 오류는 콘솔에만 기록되고 빌드가 성공할 수 있으므로 Finished: SUCCESS만으로 전송 성공을 판정하지 않는다. 콘솔의 Failed to update GitLab commit status / No GitLab connection configured와 GitLab 실제 표시를 함께 확인한다.

## 수동 검증 방법과 실제 운영 선택

1. 사장님 확정: 기존 peachtalk-ci-115 잡 하나를 재사용한다. 115번 빌드 4개는 영구 보관했고 Branch Specifier만 */chore/S15P31C109-116-gitlab-status로 변경했다. Script Path Jenkinsfile·저장소 읽기 Credentials는 유지한다. 새 116번 잡은 만들지 않았다.
2. GitLab connection은 gitlab-peachtalk-status, BUILD_SERVICE_IMAGES는 false로 두고 수동 빌드한다. 자동 트리거는 켜지 않는다.
3. 콘솔 Checkout 커밋·.ci-state/source-sha.txt·GitLab status가 같은 SHA인지 확인한다. GitLab status의 실행 링크가 해당 Jenkins 빌드로 연결되는지 확인한다.
4. 성공 후 Replay로만 실패/정상 Abort를 재검증하고 failed/canceled가 같은 실행 SHA와 연결되는지 확인한다. 검증용 error/sleep을 저장소 Jenkinsfile에 커밋하지 않는다. 구체적인 Replay 수정은 기존 115번 방법을 재사용한다.
5. 결과에는 빌드 번호·SHA·Jenkins 결과·GitLab context/상태·링크·보고 오류 유무를 기록한다. 실제 키나 토큰은 기록하지 않는다.
6. 잡 이름이 그대로여서 GitLab context는 jenkins/peachtalk-ci-115다. 번호 115가 표시돼도 이번 소스는 116번 브랜치다. EC2 연결 후 사용할 별도 아이템은 그 단계에서 구성하며 이번에 만들지 않는다.

## 수동 결과 보고 검증 결과 (2026-10-22)

| 시나리오 | Jenkins·정리 결과 | GitLab·실행 링크 | 근거 |
| --- | --- | --- | --- |
| 정상 실행 | Finished: SUCCESS | Passed, 링크가 방금 성공한 Jenkins 빌드로 연결됨 | 사장님 보고와 첨부 화면. GitLab pipeline #236977·커밋 4097b5bb 표시 확인 |
| Replay 의도적 실패 | Finished: FAILURE, BE·AI 건너뜀, cleanup 정리 | Failed 확인. 실패 빌드 실행 링크는 브랜치 링크와 혼동이 있어 별도 확인 완료로 기록하지 않음 | 사장님 보고. 검증용 error는 Replay에만 적용 |
| Replay 정상 중단 | Finished: ABORTED, cleanup 수행 | Canceled, 링크가 이번 중단 Jenkins 빌드로 연결됨 | 사장님 보고. 제공 콘솔에서 CI 프로젝트 daf0ab8db04532af8b08의 DB·Redis 컨테이너 및 네트워크 Removed 확인 |

- Jenkins 빌드 번호·전체 콘솔·실패/중단의 실제 SHA 원문·성공 실행의 running 전환은 미수령이다. 과거 빌드 번호나 임의 값을 넣지 않는다.
- 같은 커밋·context의 Replay는 상태가 Passed → Failed → Canceled로 바뀔 수 있다. 이는 새 커밋 검증 결과가 아니라 동일 소스의 시험 결과 갱신이다. 저장소 Jenkinsfile에는 error/sleep을 넣지 않았다.
- GitLab의 브랜치/커밋 목록 링크와 외부 검증 작업의 Jenkins 실행 링크를 구분했다. 성공·중단 링크 연결은 사장님 확인으로 확보했다.
- 수동 결과 보고는 성공·실패·정상 중단 상태 매핑을 확인했다. API Test Connection만 성공한 단계보다 진전됐지만 웹훅 자동 실행·중복 방지 검증까지 완료된 것은 아니다.
- 이번 결과 기록은 문서 변경뿐이다. 새 문서 커밋에 이전 커밋의 실행 결과가 자동 승계된다고 보장하지 않는다.

## 웹훅·트리거는 별도 검증 대기

- 현재 localhost Jenkins는 GitLab이 접근 가능한 수신 주소가 아니다. PC 외부 공개·터널·방화벽 변경을 하지 않는다. '/project' endpoint 인증은 체크 유지 상태를 사장님이 확인했다.
- 설계 대상: dev 대상 MR 생성/업데이트 검증, dev push는 병합 커밋 검증. 같은 MR source push와 MR hook의 중복 빌드를 방지하고 문서 전용 변경/그 외 브랜치 처리 기준을 적용한다.
- 현재 고정 브랜치 수동 잡은 이벤트별 커밋 checkout을 구현하지 않았다. 자동 트리거를 먼저 켜면 이벤트 SHA와 다른 115/116 코드가 실행될 수 있어 켜지 않는다. 이벤트 SHA 검증 가드만으로 자동 checkout 구현이 완료된 것은 아니다.
- 수신 주소 확보 후 인증 secret·Push/MR 필터·정확한 event SHA checkout·중복 방지와 실제 이벤트 실행을 구성한다. 웹훅 주소·secret 원문은 저장소에 기록하지 않는다.
- 연결·상태 보고 코드만으로 116번 전체 완료 처리하지 않는다. Jira 기준의 테스트 이벤트 수신·실행·중복/결과 검증까지 필요하다. dev 병합·Jira 상태 변경·서버 배포는 하지 않았다.

근거: [GitLab Plugin 공식 안내](https://plugins.jenkins.io/gitlab-plugin/), [Pipeline steps](https://www.jenkins.io/doc/pipeline/steps/gitlab-plugin/), [Jenkins post 조건](https://www.jenkins.io/doc/book/pipeline/syntax/#post).

## Jira 완료 판단과 남은 작업

- 완료된 범위: 저장소 읽기 인증 재사용, API 보고 인증·잡 connection, 수동 상태 보고와 성공/실패/정상 Abort 확인. 현재 기록은 사장님 실행 결과 기준이다.
- Jira 116번은 Push/MR 트리거 조건·이벤트 수신·잡 실행·중복 실행 방지까지 요구한다. localhost 수신 주소 미확보 상태에서 수동 빌드로 이를 대체 완료 처리하지 않는다.
- 남은 핵심: GitLab이 접근할 승인된 Jenkins 수신 경로, 웹훅 인증 secret·이벤트/브랜치 필터, 이벤트의 정확한 SHA checkout, Push/MR 중복 방지, 실제 테스트 이벤트의 SHA·상태·링크 검증.
- 실패 실행 링크와 running 상태는 다음 실제 이벤트 검증 시 함께 확인할 세부 항목이며 별도 신규 실험을 요구하지 않는다.
- EC2 서비스 배포 성공은 이번 티켓의 완료 조건으로 추가하지 않는다. PC를 외부 공개하거나 네트워크/인증을 임의 변경하지 않는다.
- 결론: 수동 결과 보고 검증 완료, 116번 전체는 진행 중/웹훅 검증 대기. MR Draft 유지. 팀 리뷰·dev 병합 및 전체 기준 확인 전 Jira 완료 처리하지 않는다. 이번에 Jira 상태는 변경하지 않았다.
