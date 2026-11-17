# 마이그레이션 자동 처리 범위와 MR 사전 검사

관련 작업: S15P31C109-400. SQL 판정 기준은 `infra/ci/migration_compatibility.py`의 `additive-schema-rehearsal-v2`다. MR 검사는 같은 모듈을 호출한다. V24 같은 특정 버전 번호를 예외로 승인하지 않는다.

## 처리 단계

1. **MR 사전 검사:** `peachtalk-migration-check`가 인증된 GitLab MR 웹훅의 MR 번호와 커밋 SHA를 받는다. 고정된 신뢰 코드로 MR head와 최신 dev의 공통 조상 이후 변경을 읽는다. MR 내부의 Python·Jenkinsfile은 실행하지 않는다. 실패하면 `jenkins/migration-policy` 상태와 Jenkins 산출물에 파일명·이유를 남긴다.
2. **dev 빌드:** Jenkinsfile의 `Migration policy preflight`가 병합 커밋과 첫 부모를 비교한다. 미지원 변경은 DB 준비·애플리케이션 테스트·이미지 빌드 전에 차단한다. 이 단계는 해당 Jenkinsfile이 dev에 리뷰·병합된 뒤 적용된다.
3. **배포 전 호환성 시험:** 운영 public 구조와 Flyway 이력만 폐기용 DB로 복제한다. 실제 구·신 API/Batch 이미지로 기존 구조·합성 행·기존 이력 보존, 로그인·채팅·숨김·복구 동작을 확인한다. 운영 회원/대화 데이터를 복사하지 않고 외부 어댑터는 fake다.
4. **승인·배포:** 이미지 ID·DB 이력·기존 이미지·검증 증거 해시가 맞을 때만 배포한다. 조건이 달라지면 다시 시험한다. 숨김을 무시하는 V22로 복구하지 않는 정책은 [기존 복구 정책](migration-recovery.md) 그대로다.

MR 통과는 SQL 정책 적합성 확인이며 SQL 실행 성공·전체 업무 기능·운영 규모의 잠금/성능을 보장하지 않는다. MR 생성·업데이트 웹훅 수신 후 Jenkins 대기열에서 실행한다. 정기 조회·cron·SCM polling은 사용하지 않는다. 이 잡은 배포 잡을 트리거하지 않는다.

## 자동 검증 대상

| 변경 | 범위 |
|---|---|
| 새 테이블 | public 스키마, 명시적 컬럼 정의. 여러 테이블·여러 SQL 문장·여러 신규 파일 가능 |
| 새 테이블의 제약조건 | PK, UNIQUE, FK, NOT NULL, 제한된 CHECK |
| 새 테이블의 기본값 | 문자열·숫자·NULL·불리언 리터럴, now(), CURRENT_TIMESTAMP, identity |
| 기존 테이블의 컬럼 추가 | nullable·기본값 없음. 새 컬럼의 FK 가능. 여러 ADD COLUMN 가능 |
| 인덱스 | 일반 컬럼 목록. UNIQUE 인덱스는 이번 마이그레이션 묶음에서 만든 테이블에만 가능 |
| 타입 | smallint, integer/int, bigint, text, boolean, uuid, json/jsonb, date, timestamp/timestamptz, varchar, numeric/decimal, real, double precision, bytea |
| CHECK | 컬럼·리터럴 비교, IN, IS [NOT] NULL, LIKE, AND/OR, 괄호. 임의 함수·서브쿼리·형변환 제외 |
| 표기 | 따옴표 없는 식별자, public 생략 가능, 대소문자 무관, `--` 행 주석, 문장 끝 세미콜론 필수 |

## 자동 처리하지 않는 변경

- 이미 존재하는 Flyway 파일 수정·삭제·이름 변경. 새 파일을 추가해야 한다.
- 최신 dev와 중복되는 정규화 버전(예: V25와 V25_0), dev보다 낮은 신규 버전, repeatable 또는 중첩 경로의 SQL.
- 기존 컬럼 삭제·타입 변경·이름 변경, 기존 테이블의 NOT NULL/DEFAULT/UNIQUE 추가, 데이터 UPDATE/DELETE/INSERT.
- 함수·트리거·임의 실행문·CREATE TABLE AS/LIKE·표현식/부분 인덱스·FK CASCADE 등 미지원 문법.
- 따옴표 식별자·블록 주석·미지원 타입/표현식. SQL 문법 오류라는 뜻이 아니라 현재 자동 검증 범위 밖이라는 뜻이다.
- AI Alembic 버전 파일 변경. 별도 호환성 검증이 필요하다. 이 저장소는 Flyway/Alembic을 사용하며 Liquibase·Prisma 검사기를 추가한 것은 아니다.

미지원 변경은 운영 배포를 반복 실행하거나 `repair`, 이력 삭제, 승인 파일 임의 작성으로 통과시키지 않는다. MR에서 영향·이전 버전 호환성·복구 방식·검증 증거를 검토한다. 반복적으로 필요한 안전한 SQL 형태라면 **공통 판정 코드·긍정/부정 테스트·이 문서**를 함께 보완하고 MR 검사 고정 코드와 운영 게이트에 같은 정책을 적용한다. 특정 V번호만 우회하지 않는다.

## 로컬 및 CI 재현

```bash
python3 infra/ci/check_migration_policy.py --repo . --target <dev의_40자리_SHA> --head <MR의_40자리_SHA>
python3 -m unittest discover -s infra/ci -p test_migration_policy.py
python3 -m unittest discover -s infra/ci -p test_mr_migrations.py
```

종료 코드 0은 POLICY_PASSED, 1은 REVIEW_REQUIRED 또는 COMPARISON_FAILED다. `.ci-state/migration-policy.json`에 정책 해시·source/target/base SHA·파일별 판정이 남는다. 비교 커밋이 없으면 통과시키지 않고 정확한 Git 이력을 먼저 가져오게 한다.

## 운영 연결과 권한

- `Jenkinsfile.migration-check`를 **검증한 코드 SHA**에 고정한다. 후보 MR의 스크립트를 불러오지 않는다. 기존 GitLab API 자격증명을 Jenkins `gitlabApiToken` 바인딩으로 사용하고 로그·Git 설정에 저장하지 않는다.
- GitLab 사용자 김채원 계정에서 Webhooks 추가·수정 권한을 확인했다. Jenkins API 연결 토큰의 Developer 권한과 구분한다. MR 전용 웹훅만 추가하고 기존 dev Push 웹훅은 유지한다. 오래된 MR 이벤트는 SKIPPED_STALE로 기록한다. 검사 도중 MR/dev가 바뀌면 성공 처리하지 않고 웹훅 재전송 또는 정확한 MR 번호·SHA의 수동 재검사를 안내한다.
- 현재 동일 프로젝트의 dev 대상 MR을 검사한다. 외부 fork MR은 별도 상태 게시 권한 구성이 필요하다.
- **병합 조건:** 2026-11-17 사용자 요청으로 `only_allow_merge_if_pipeline_succeeds=true`, `allow_merge_on_skipped_pipeline=false`를 설정했다. 실패·실행 중·성공 결과 없음은 병합을 허용하지 않는다. 프로젝트 전체 설정이므로 dev 외 대상 MR도 성공 파이프라인이 필요하다. 현재 웹훅 검사 범위는 동일 프로젝트의 dev 대상 MR이다. 다른 CI를 추가하면 최신 MR 파이프라인에 이 검사가 포함되는지 다시 검증한다.
- 검증 MR !312에서 미지원 SELECT 파일 → Jenkins #4 실패 → `ci_must_pass` 및 화면 `Merge blocked: 1 check failed`, 파일 제거 → #5 성공 → `mergeable`을 확인했다. 검증 MR은 병합하지 않고 닫았다.
- 잡 생성·수정 시에는 기존 잡/토큰/웹훅을 덮어쓰지 않고, 운영 배포 잡과 별도로 유지한다. MR 검사는 DB와 운영 배포 권한을 사용하지 않는다.

공식 연결 근거: [Jenkins GitLab 상태 게시](https://www.jenkins.io/doc/pipeline/steps/gitlab-plugin/), [GitLab API 토큰 바인딩](https://www.jenkins.io/doc/pipeline/steps/credentials-binding/).

### Jenkins MR update settings

Use `triggerOnMergeRequest=true`, `triggerOpenMergeRequestOnPush=source`, and `triggerOnPush=false`. The `never` setting rejects updates to open MRs even when the webhook is received. Select only Merge request events in GitLab.

Install `infra/jenkins/init.groovy.d/migration-mr-queue.groovy` as a Jenkins startup script. For this checker job only, it removes candidate RevisionParameterAction overrides to retain the trusted checker SHA, and uses MR IID plus SHA as queue identity. Validate changes with `infra/jenkins/test_migration_queue.groovy` in the Jenkins classloader.
