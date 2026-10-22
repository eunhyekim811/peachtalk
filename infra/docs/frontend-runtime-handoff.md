# 프론트엔드 배포 입력 인수 [S15P31C109-65]

- 확인일: 2026-10-22. 소스 기준: dev 5e44ab7, frontend/ 마지막 변경 1962948.
- Jira: [S15P31C109-65](https://ssafy.atlassian.net/browse/S15P31C109-65). 현재 진행 중. 인프라는 산출물 제공 환경·서버 주소 전달을 맡으며 FE 화면·라우팅·API 클라이언트는 구현하지 않는다.
- 66번의 전체 서비스 목록은 [MR !50](https://lab.ssafy.com/s15-final/S15P31C109/-/merge_requests/50)을 재사용한다. 이 문서는 65번 관리자 웹/모바일 배포 입력의 출처와 부족한 내용만 정리한다.
- 이번 확인은 정적 검토다. 앱 빌드·실행·주소 변경·서버 접속·Nginx 구성은 하지 않았다.

## 확보한 정보 — 재질문하지 않을 항목

| 항목 | 기존 자료로 확인한 내용 | 출처 |
| --- | --- | --- |
| 모바일 코드·도구 | frontend/, Node.js 22.13 이상, Expo ~57.0.0·React Native 0.86.3·React 19.2.3 | [실행 안내](../../frontend/docs/README.md), [package.json](../../frontend/package.json), package-lock.json |
| 개발 실행 | frontend/에서 npm.cmd ci, npm.cmd run start, 다른 네트워크는 npx.cmd expo start --tunnel, Android 개발 실행 npm.cmd run android | 실행 안내. 개발 서버 실행이며 관리자 정적 빌드 명령이 아님 |
| 검사 | npm.cmd run typecheck, package.json의 doctor | 실행 안내·package.json. 이 작업에서 실행하지 않음 |
| 모바일 API 주소 입력 | EXPO_PUBLIC_API_BASE_URL을 apiConfig.ts가 읽으며 기본 예시는 https://api.example.com/api | [.env.example](../../frontend/.env.example), [apiConfig.ts](../../frontend/src/services/apiConfig.ts). 예시 도메인은 실제 서버 주소가 아님 |
| URL 경로 | Base URL에 /api 포함, API 계약의 개별 경로는 /api를 제외한 상대 경로 | [API 계약 2절](../../frontend/docs/api/API_CONTRACT.md). /api를 중복 붙이지 않도록 기존 계약을 사용 |
| 공개 변수 | .env.example은 앱에 포함되는 공개 변수라고 명시하며 비밀값 입력 금지 | .env.example. 앱에 DB·Redis·GMS 키를 전달하지 않음 |
| 현재 API 연동 상태 | useMock=true, authService 등 HTTP 호출은 주석 예시. useMock=false만으로 실제 연동되지 않음 | [연동 가이드](../../frontend/docs/api/API_INTEGRATION_GUIDE.md), apiConfig.ts·authService.ts. FE 구현 상태이며 인프라가 대신 수정하지 않음 |
| 관리자 웹 방향 | React 정적 파일을 Nginx /admin으로 제공, 관리자 웹은 메인 API 호출 | [최신 아키텍처 v3](../../docs/architecture/architecture_latest.md). 빌드 결과 인수와 구분 |
| 담당 범위 | FE 골조 우희연, 관리자 페이지 오양호. 각 기능 담당자가 필요한 화면 작성 | [팀 담당표](../../docs/team.md). 관리자 자료는 해당 담당자 기준으로 취합 |

## 저장소에서 확보하지 못한 배포 입력

| Jira 요구 | 현재 상태 | 담당·다음 처리 |
| --- | --- | --- |
| 관리자 웹 제공 범위 | 이번 최초 배포 포함/후속 제외 합의 미수령 | 관리자 웹 담당자에게 포함 여부 확인. 후속이면 제외 합의를 기록하며 임의 제외하지 않음 |
| 관리자 웹 코드·빌드 절차·산출물 | 최신 dev 트리와 현재 원격 브랜치 목록에서 별도 관리자 코드/빌드 산출물 안내를 확인하지 못함. frontend/package.json에는 웹 정적 빌드 명령 없음 | 제공 시 코드 경로·커밋·도구/빌드 명령·산출물 폴더를 인수. 저장소 미확인만으로 미구현이라 단정하지 않음 |
| /admin 배포·라우팅 | 아키텍처의 경로 방향만 확보. 정적 자원 기준 경로·하위 화면 직접 접속/새로고침 처리 요구는 미수령 | 산출물·FE 라우팅 요구 수령 후 Nginx 연결 구성. 모바일 Expo 산출물을 관리자 웹으로 임의 사용하지 않음 |
| 모바일 로컬·공용 환경 구분 | 동일 공개 변수로 주소 입력하는 코드는 확보. 실제 환경별 주소와 적용 안내는 없음 | 인프라가 서버 진입 주소 확정 후 전달하고 FE 담당자가 기존 설정에 맞는 적용·전환 방법을 관련 README에 기록. 신규 설정 체계를 임의 추가하지 않음 |

- 현재 공개 원격 브랜치 목록에는 별도 관리자 웹 작업 브랜치를 확인하지 못했다. 로컬/외부 저장소 작업 유무를 추측하지 않는다.
- API HTTP 구현·Mock 해제 작업은 FE 담당 범위다. 실제 API 연동 성공 자체를 65번의 새 완료 조건으로 요구하지 않는다.
- APK 빌드/서명 체계·스토어 출시는 이번 Jira 작업 내용에 추가하지 않는다. 관리자 웹 코드를 인프라에서 새로 만들거나 Expo web 변환을 임의 선택하지 않는다.

## 추후 질문 취합용 — 지금 전달하지 않음

1. 관리자 웹은 이번 최초 배포에 포함하나요? 포함한다면 코드 경로·빌드 명령·산출물 폴더와 /admin 하위 경로 요구를 관련 README로 전달받는다. 후속이라면 이번 배포 제외 합의를 받는다.
2. 모바일 API 주소 변수는 확인했으므로 재질문하지 않는다. 로컬·공용 서버 주소가 정해진 뒤 기존 EXPO_PUBLIC_API_BASE_URL을 환경별로 적용하는 안내만 보완받는다. 서버 주소 제공은 인프라 담당이다.

사장님 방침에 따라 다른 티켓 질문과 합쳐 전달한다. Batch는 이미 문의한 항목으로 재질문하지 않으며 이번 작업에서 담당자 메시지를 보내지 않았다.

## 완료 기준 대조

Jira 완료 기준: "관리자 웹 제공 범위·빌드 절차·경로와 모바일 API 주소 설정 방법을 기록한다. 관리자 웹이 후속 범위라면 이번 배포 대상에서 제외하는 합의를 남긴다."

- 모바일 주소 설정 코드·실행 자료는 인수했고 위에 출처를 기록했다. 실제 환경별 주소와 안내는 미확정이다.
- 관리자 웹 제공 범위·빌드 절차·산출물/라우팅 또는 후속 제외 합의는 미수령이다. 따라서 65번 전체 완료는 아직 불가하다.
- 실제 산출물·경로 확보 후 Nginx를 구성한다는 Jira 의존성을 따른다. 현재는 추가 Nginx/Compose 파일을 만들지 않는다.
- MR은 Draft로 두고, 담당자 자료/범위 합의 수령 후 문서를 갱신한다. dev 병합과 Jira 상태 변경은 수행하지 않는다.
