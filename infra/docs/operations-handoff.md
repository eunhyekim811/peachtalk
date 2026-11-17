# 운영 배포 및 검증 인계 (S15P31C109-178)

2026-11-13 기준. 문서 대조에 사용한 dev는 `22767bc`다. 아래 운영 결과는 기존 기록의 실행 시점을 기준으로 한다. 인수 범위와 완료 기준은 [Jira 178번](https://ssafy.atlassian.net/browse/S15P31C109-178)을 따른다.

## 파이프라인 재구축 전 인계

| 범위 | 확보한 기록 |
| --- | --- |
| 서비스와 관리자 웹 배포 | 11월 12일 `868c310417fd7ffbc323b6cca46cdd853d9eaca4`의 dev-ci #135가 성공한 뒤 ec2-ci #33이 자동 실행돼 성공했다. API·AI·Batch 실행 이미지의 ID와 커밋 라벨을 대조했고, AI 이미지로 기억 워커 10개를 확인했다. 내부·외부 API 헬스와 AI DB 헬스가 통과했고, 관리자 HTML의 HTTPS 응답과 서버 파일 해시가 일치했다. 이미지 ID와 릴리스 정보는 #33의 `.ci-state/production-release.json`에 보관됐다. [dev-ci #135](https://k15c109.p.ssafy.io/job/peachtalk-dev-ci/135/) · [ec2-ci #33](https://k15c109.p.ssafy.io/job/peachtalk-ec2-ci/33/) |
| 마이그레이션과 복원 | #31 실패 때 스키마 변경이 없는 것을 확인하고 이전 이미지로 복구했다. !268 수정 이후 기존 운영 권한으로 Alembic `0005 (head)`를 확인했다. PostgreSQL의 별도 격리 복원 증거와 Redis AOF 복원 계획은 [157번 백업·복구 절차](db-redis-backup-restore.md)에 있다. [MR !268](https://lab.ssafy.com/s15-final/S15P31C109/-/merge_requests/268) |
| CI 실패·중단 | 시험용 Push 웹훅의 실패·취소가 GitLab 상태와 해당 Jenkins 빌드 링크로 이어졌으며, 테스트 컨테이너·네트워크·볼륨 잔존이 모두 0이었다. [Jira 182번](https://ssafy.atlassian.net/browse/S15P31C109-182) |
| 실제 앱 연동 | APK v9에서 로그인·채팅·재로그인·푸시 수신·대화방 이동을 확인했다. APK v7에서 프로필·배경 이미지 저장 및 앱 표시를 확인했고, 삭제는 운영 API와 S3 객체 조회로 검증했다. Batch 단건 선제발화는 AI 생성·메시지 저장·FCM 발송과 기기에서의 알림 수신 기록을 구분해 참고한다. [APK v9 검증 및 Batch 인수 기록](https://ssafy.atlassian.net/browse/S15P31C109-174) · [회원 이미지 검증](https://ssafy.atlassian.net/browse/S15P31C109-175) |

확인된 배포 흐름은 `dev 병합 → GitLab 웹훅 → dev-ci 검사·이미지/관리자 웹 빌드 → ec2-ci 배포·검증`이었다. 사용자 요청은 `HTTPS → Nginx → 서비스`로 들어간다. 단일 EC2의 순차 교체는 API·AI 중단을 동반한다.

- **로그와 버전 조회**는 GitLab 커밋에서 Jenkins 실행을 찾아 dev-ci 원본 빌드 번호와 SHA를 확인한 뒤, ec2-ci 콘솔과 `production-release.json`의 이미지 ID·관리자 릴리스를 실제 서비스와 대조한다. 서비스별 점검 명령은 [실행·재배포 안내](service-runbook.md)를 참고한다.
- **재실행과 복구**는 실행 중인 배포와 Batch 잡을 먼저 확인하고 배포 잠금·현재 Compose 설정을 보존한다. 실패 위치와 마이그레이션 변경 여부에 따라 이전 이미지 복구 가능 여부를 판단한다. DB 복원 시험은 별도 대상으로 진행한다. [서버 자동 배포 절차](../ci/server-auto-deployment.md) · [백업·복구 절차](db-redis-backup-restore.md)
- **APK 요청**은 최종 성공 배포 기록과 실제 운영 SHA가 일치하는지 먼저 확인하고, 해당 커밋에서 PC로 수동 빌드·서명한다. 빌드 번호·SHA·파일 해시와 실기기 결과를 따로 남긴다. [APK 빌드 절차](../ci/server-auto-deployment.md#apk-요청을-받았을-때)

## 후속 확인

| 항목 | 확인할 결과 |
| --- | --- |
| 재구축된 파이프라인 | 실제 GitLab 이벤트의 SHA와 Jenkins 체크아웃이 일치하고, 같은 이벤트가 중복 실행되지 않는지 확인한다. 성공한 원본 빌드의 산출물과 운영 이미지·관리자 릴리스가 일치하는지 대조한다. 실패·취소 상태 전파 및 테스트 자원 정리도 새 환경에서 확인한다. Jenkins 잡·로그 링크·재실행 경로는 실제 결과에 맞춰 갱신한다. [Jira 180번](https://ssafy.atlassian.net/browse/S15P31C109-180) |
| Batch 복구 | 복구 수정이 실행 이미지에 포함됐는지 대조한 뒤 중복 방지·종료·재시작 결과를 확인한다. #33의 정상 기동과 FCM 설정 유지 기록은 이 시험과 구분한다. [Jira 174번](https://ssafy.atlassian.net/browse/S15P31C109-174) |
| TTS와 BGM | TTS 합성 → S3 WAV 저장 → 인증 조회 → 호환 APK 재생 결과를 확인한다. BGM은 3곡의 S3 해시, 인증·비인증·Range 응답을 확인하고 APK 제작·실기기 재생 보류를 별도로 기록한다. [Jira 176번](https://ssafy.atlassian.net/browse/S15P31C109-176) · [Jira 383번](https://ssafy.atlassian.net/browse/S15P31C109-383) |
| 백업 운영 입력 | 정기 백업 주체·보관 위치·기간과 Redis 운영 백업 범위를 확인한다. Redis 격리 복원은 실행 후 결과를 연결한다. [157번 백업·복구 절차](db-redis-backup-restore.md) |

재구축 후 검증 결과를 추가할 때는 실행일·커밋·이미지·빌드 링크·기대 및 실제 결과·미검증 범위·다음 조치를 남긴다. 인증정보, 실제 환경값, 백업 원문은 인계 자료에서 제외한다.
