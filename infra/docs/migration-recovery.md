# 마이그레이션 검증과 숨김 유지 복구

관련 작업: S15P31C109-400. 운영 적용은 고정한 배포 코드 SHA와 서버 게이트 해시를 함께 맞춘다.

## V22 → V23 최초 도입

- V23은 `characters.hidden_at TIMESTAMPTZ` nullable 컬럼 추가다. 운영 public 스키마와 Flyway 이력만 내부망 시험 DB에 복제하며 운영 회원·대화 행과 운영 비밀 설정은 복제하지 않는다.
- 구·신 API의 로그인·캐릭터·채팅, 신 API 숨김/404/목록 제외/재시작/숨김 해제, 실제 Batch의 숨긴 캐릭터 발송 계획 취소를 검증한다. 외부 AI·결제·메일·푸시는 fake이고 Docker 네트워크는 internal이다.
- 실행 이미지 ID, 운영 Flyway/Alembic 이력, 기존 이미지 ID와 검증 증거 해시에 승인 파일을 결합한다. 실패한 검증은 승인하지 않는다.
- 최초 숨김 도입은 `visibility_bootstrap_source_sha`로 지정한 정확한 소스에 한해 허용한다. V22의 DB 호환성과 숨김 기능 보존은 구분한다.
- **Nginx 전환 전 실패:** V22 요청 경로와 기존 소비자를 복구한다. DB의 추가 컬럼은 삭제하지 않는다.
- **전환 시도부터:** 사용자 숨김 요청이 발생했을 수 있으므로 V22 자동 복구를 금지한다. `visibility-cutover.json`을 reload 전에 기록하며 Nginx 전환 함수도 구 upstream을 복원하지 않는다. 실패하면 upstream을 비활성화하고 구·신 API와 관련 Batch/maintenance를 중지한다. `pending.json`을 보존하고 수정 배포로 복구한다. 정상 배포에는 이 차단을 실행하지 않는다.
- 신규 API 전환·소비자 기동·외부 헬스 확인 후 관리자 웹을 게시하고 Jenkins 최종 SUCCESS 및 production-release.json까지 대조한다.

## 후속 배포

`automatic_nullable_migrations: true`, `compatibility_redis: <현재 Redis 컨테이너>`를 서버 root 전용 runtime.json에 설정한다. 승인 기록이 없는 이미지에 대해서는 스키마 변경이 없어도 숨김 검증을 수행한다. 복구 대상 API와 Batch가 숨김을 유지하는 경우에만 이전 버전으로 자동 복구한다.

자동 SQL 허용 범위는 기본값·제약조건·추가 문장이 없는 단일 nullable 컬럼 추가다. 삭제·이름 변경·NOT NULL·데이터 변경·AI Alembic 변경 등은 계속 별도 검토 대상으로 차단한다. 이 시험은 모든 업무 기능이나 운영 데이터 규모에서의 성능을 증명하지 않는다.

## 확인

- Linux 단위/회귀 테스트 63개 통과. 전환 전 후보 헬스 실패 시 경로 보존, 전환 후 외부 헬스 실패 시 V22 upstream 미복원, Nginx 실패 시에도 API/Batch 중지, 승인 실패/운영 이력 변경 거절 포함.
- 실제 이미지 격리 검증 결과와 운영 배포 결과는 서버의 비공개 증거 및 Jenkins 산출물로 확인한다. 준비된 코드나 승인 파일 존재만으로 최종 배포 성공을 판단하지 않는다.
- 구버전 승인 해시·Jenkins config.xml은 변경 전에 보관한다. 숨김 사용 이후 이전 배포 코드로 설정만 되돌려 V22를 재기동하면 안 된다.
