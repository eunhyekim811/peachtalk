# 피치톡 React Native API 연동 목록

작성 기준: 2026-10-19, React Native + TypeScript + Expo 기반 Android/iOS 모바일 목업.

검색·주변 대화·이력 규격 갱신: 2026-11-02, 사용자 제공 backend `dev` 명세 (`S15P31C109-129`) 기준.

이 문서는 연동 협의 초안이며, 3.3의 검색·주변 대화·이력 API는 위 backend 명세를 반영했다. 문서 반영은 프론트 연동·서버 실행 검증·Jira 완료 상태를 의미하지 않는다. 그 외 API는 각 행의 근거를 따른다.

| 문서 | 확인할 내용 |
| --- | --- |
| 이 문서 | 호출 구조, 공통 규격, 앱 API 목록, 대표 전송 예시, 합의 항목 |
| [NAMING_CONVENTION.md](NAMING_CONVENTION.md) | 코드·통신 필드 네이밍, React Native 적용 기준, 변환 책임 |
| [API_INTEGRATION_GUIDE.md](API_INTEGRATION_GUIDE.md) | 목업 한계, 서비스 연결 지점, 상세 필드·예시, FastAPI 내부 흐름, 오류 처리 |

## 1. 호출 구조

```mermaid
flowchart LR
    App[React Native 앱] -->|HTTPS /api| Main[Spring Boot 메인 API]
    Main -->|서버 내부 요청| AI[FastAPI AI 서비스]
    AI --> Model[LLM / TTS]
    AI --> Storage[S3 음성 저장]
    App -->|전달받은 URL 재생| Storage
    Batch[Spring Boot 배치] -->|선제발화 생성·검사| AI
    Batch --> FCM[FCM]
    FCM -->|기기 알림| App
```

앱의 기본 연결 대상은 Spring Boot다. 역할 분담과 개발 중 직접 연결의 조건은 [상세 가이드](API_INTEGRATION_GUIDE.md#1-담당-범위와-호출-책임)를 참고한다.

## 2. 공통 규격

이하 앱 API 표의 경로는 **`/api`를 제외한 상대 경로**다. `POST /auth/login`의 전체 경로는 `/api/auth/login`이다.

| 항목 | 현재 코드 및 협의할 규칙 |
| --- | --- |
| Base URL | `EXPO_PUBLIC_API_BASE_URL`. 현재 기본 예시는 `https://api.example.com/api`이며 실제 배포 주소가 아님 |
| 일반 요청 | `Content-Type: application/json`, `Accept: application/json` |
| 필드 네이밍 | 앱 요청·응답 JSON, 쿼리, multipart 필드명은 `camelCase`. 서버 내부 통신과 변환 책임은 [네이밍 컨벤션](NAMING_CONVENTION.md) 참고 |
| 인증 | `getHeaders()`는 토큰이 있으면 `Authorization: Bearer <access-token>` 추가. 서버의 토큰 형식·만료·갱신 정책은 미확정 |
| 사용자 범위 | 로그인 사용자에 종속된 데이터는 서버가 인증 정보로 사용자를 식별. 앱이 보낸 임의의 `userId`를 권한 근거로 사용하지 않음 |
| ID | JSON에서 문자열로 취급. 채팅 검색·주변 대화·이력의 `characterId`, `messageId`, 커서는 서버 숫자 ID이며 응답에서는 `"42"` 같은 문자열로 받음. `ayaa`, `komi`, `niah`는 목업 ID이므로 실제 서버 ID와 매핑 필요 |
| 날짜 | 메시지 시각은 시간대가 포함된 ISO 8601, 생일은 `YYYY-MM-DD` 제안. 날짜만인 값과 시각을 구분 |
| 성공 응답 | 우선 아래 데이터 객체를 직접 반환하는 예시를 사용. 공통 `data` 래퍼 사용 여부는 백엔드와 합의 후 서비스에서 변환 |
| 오류 응답 | JSON 최상위에 `{ "code": "...", "message": "..." }` 반환. Spring Boot 명세에 맞춘 공통 형식 (`S15P31C109-105`, 2026-10-20 변경) |
| 요청 추적 | `X-Request-ID` 등 추적 ID 전달·반환 방식 협의. 현재 앱의 공통 HTTP 처리로 구현되어 있지는 않음 |
| 시간 제한 | 캐릭터 목록 HTTP 요청은 `timeoutMs: 8000`에 따라 중단. 나머지 목업 서비스는 실제 HTTP 타임아웃 구현이 없음. 생성·TTS 시간과 맞춰 동기 응답 또는 작업 조회 방식 결정 |

사진 업로드가 `multipart/form-data`이면 JSON용 `getHeaders()`의 `Content-Type`을 그대로 사용하지 않고 boundary를 포함해 전송되도록 별도 처리한다.

캐릭터 목록은 `API_CONFIG.useMock=false`일 때 실제 HTTP 요청을 수행한다. 나머지 서비스는 목업이며 이 설정만으로 앱 전체가 연동되지는 않는다. [서비스별 연결 지점](API_INTEGRATION_GUIDE.md#2-현재-목업과-실제-연동의-차이)에서 HTTP 구현 대상을 확인한다.

## 3. 앱 → Spring Boot API 목록

`backend dev 명세`는 사용자 제공 서버 규격을 반영한 항목이다. `코드 예시`는 프론트 서비스 주석에도 있는 경로, `신규 제안`은 화면 요구를 바탕으로 추가한 경로다. 이 문서에서 서버 실행을 검증하지는 않았다. `후속 협의` 항목은 정책과 데이터 구성을 먼저 정한다.

### 3.1 회원·인증·프로필

| 메서드 | 상대 경로 | 용도·현재 연결 함수 | 주요 요청 | 응답 데이터 | 근거 |
| --- | --- | --- | --- | --- | --- |
| POST | `/auth/login` | 로그인 / `authService.login` | `email`, `password` | `AuthSession` | 코드 예시 |
| POST | `/auth/register` | 회원가입 / `authService.register` | `email`, `password`, `name` | `AuthSession` | 신규 제안 |
| POST | `/auth/logout` | 로그아웃 / `authService.logout` | 인증 토큰. 서버 세션 종료 정책에 따른 추가 정보 | 204, 본문 없음 | 신규 제안 |
| GET | `/users/profile` | 내 정보 / `getProfile`, `getCurrentUser` | 인증 토큰 | `UserProfile` | 코드 예시 |
| PATCH | `/users/profile` | 프로필 편집 / `updateProfile` | 수정할 필드만. `name`, `statusMessage`, `birthday`, 이미지 URL 등 | 갱신된 `UserProfile` | 신규 제안 |
| POST | `/users/profile/images` | 프로필·배경 사진 업로드 | multipart: `file`, `kind: avatar/background` | `{ "url": "https://..." }` | 신규 제안 |
| DELETE | `/users/account` | 회원 탈퇴 | 재인증 여부·구독 처리 정책 협의 | 204, 본문 없음 | 후속 협의 |

[필드·동작 상세](API_INTEGRATION_GUIDE.md#31-회원인증프로필)

### 3.2 캐릭터·채널

| 메서드 | 상대 경로 | 용도·현재 연결 지점 | 요청 | 응답 데이터 | 근거 |
| --- | --- | --- | --- | --- | --- |
| GET | `/characters` | 목록 / `getCharacters` | 필요한 경우 그룹 필터 | `Character`의 공개 필드 목록 | 코드 예시 |
| GET | `/characters/{characterId}` | 개별 조회가 필요한 경우의 후속 후보. 현재 화면과 `getCharacterById`는 목록 데이터를 사용 | 캐릭터 ID | 캐릭터 공개 정보·소개·이미지 | 후속 협의 |
| GET | `/groups/{groupId}/channel` | 피치걸스 공식 채널 / `PeachGirlsScreen` | 그룹 ID | 그룹 소개, 멤버 ID 목록, 공식 링크, 대표 영상, 게시글 | 신규 제안 |

[필드·동작 상세](API_INTEGRATION_GUIDE.md#32-캐릭터채널)

캐릭터 색상은 서버의 `themeColor`(공식 색상의 `#RRGGBB`)를 사용한다. 공식 색상 계열은 아야 라벤더·코미 핑크·니아 민트이며 정확한 HEX는 서버 데이터로 확정한다.

이미지는 API 연결 전까지 로컬 대표·미니 사진을 사용한다. URL 수신·검증·표시 코드는 주석 처리했으며, 임시 데이터와 이미지 매핑에는 `API 연결 시 삭제 필요` 시작·끝 주석을 표시했다. API 연결 시 서버 캐릭터 데이터의 `profileImageUrl`(대표 사진)과 `miniImageUrl`(미니 사진)을 사용하도록 주석을 복원한다. 의상별 이미지 슬롯은 추가하지 않는다.

### 3.3 대화 목록·메시지·검색·음성

| 메서드 | 상대 경로 | 용도·현재 연결 지점 | 주요 요청 | 응답 데이터 | 근거 |
| --- | --- | --- | --- | --- | --- |
| GET | `/chats` | 대화 목록 / 현재 캐릭터별 `getMessages`로 최근 메시지 조합 | 선택: `cursor`, `limit` | `ChatSession` 목록 | 신규 제안 |
| GET | `/chats/{characterId}/messages` | 이력 / 현재 `getMessages`의 페이지 응답 연결 필요 | 선택: `cursor` 또는 `after` (동시 사용 불가), `limit` (기본 20, 최대 50) | `{ items: ChatMessage[], nextCursor: string \| null }`, `items` 오래된 순 | backend dev 명세 (`S15P31C109-129`) |
| POST | `/chats/{characterId}/messages` | 전송·답변 생성 / `sendMessage` | `text`, `clientMessageId` | 사용자 메시지·검사된 AI 메시지·잔여량 | 신규 제안 |
| GET | `/chats/{characterId}/messages/search` | 대화 검색 / `ChatSearchModal`의 서버 검색 연결 필요 | `q`, 선택: `cursor`, `limit` (기본 20, 최대 50) | `{ items: ChatMessage[], nextCursor: string \| null }`, `items` 최신순 | backend dev 명세 (`S15P31C109-129`) |
| GET | `/chats/{characterId}/messages/{messageId}/context` | 검색 결과 주변 대화 로딩 | 선택: `limit` (앞뒤 각각, 기본 10, 최대 50). 앞·뒤 별도 파라미터 없음 | `{ items: ChatMessage[], previousCursor: string \| null, nextCursor: string \| null }`, `items` 오래된 순 | backend dev 명세 (`S15P31C109-129`) |
| PATCH | `/chats/{characterId}/read` | 읽음 / `markCharacterRead` | `lastReadMessageId` | 갱신된 `unreadCount` | 신규 제안 |
| POST | `/chats/{characterId}/messages/{messageId}/audio` | 음성 생성·조회 요청 / `requestAudioUrl` | AI 메시지 ID | `{ state, url?, audioDurationSec?, expiresAt? }` | 신규 제안 |
| GET | `/chats/{characterId}/messages/{messageId}/audio` | 음성 생성 상태 재조회 | AI 메시지 ID | 위와 같은 음성 상태 | 비동기 TTS를 사용할 경우 협의 |
| GET | `/users/usage` | 남은 메시지·음성 사용량 | 인증 토큰 | 플랜, 잔여량, 초기화 시각 | 신규 제안 |

검색·주변 대화·이력 공통 규칙:

- Base URL은 `/api`를 포함한 `API_CONFIG.baseUrl`이며 인증은 `Authorization: Bearer {accessToken}`이다. 위 상대 경로 앞에 `/api`를 중복해서 붙이지 않는다.
- 검색은 사용자·AI 메시지 본문 부분 일치이며 영문 대소문자를 무시한다. 서버가 `q` 앞뒤 공백을 제거하고, 빈 문자열·공백만 입력하면 `400 INVALID_REQUEST`다. 대화방이 없으면 검색 결과는 빈 `items`다.
- 검색의 `nextCursor`는 검색 API의 `cursor`로 넘긴다. 검색 결과는 최신순 그대로 표시하며 `null`이면 다음 페이지가 없다.
- 주변 대화는 선택 메시지와 그 앞 `limit`개·뒤 `limit`개다. `previousCursor`는 이력의 `cursor`, `nextCursor`는 이력의 `after`로 넘긴다. 다른 회원의 메시지·차단된 메시지·대화방 없음은 `404 NOT_FOUND`다.
- 이력에서 `cursor`는 해당 ID보다 오래된 메시지, `after`는 해당 ID보다 최신 메시지를 조회한다. 이력 응답의 `nextCursor`는 조회 방향을 유지해 다음 요청의 `cursor` 또는 `after`로 넘긴다. 둘 다 없으면 최신 범위의 이력을 받되 `items`는 오래된 순이다. 둘을 함께 보내면 `400 INVALID_REQUEST`다.
- 세 API 모두 `BLOCKED` 메시지를 결과에서 제외한다. 메시지 필드는 `id`, `characterId`, `sender` (`user` 또는 `ai`), `text`, `createdAt`, `status: "sent"`, `voiceState: "none"`이다. 오류 본문은 `{ "code": "...", "message": "..." }`다.

검색 결과 이동·양방향 페이지 로딩의 권장 흐름은 [상세 가이드](API_INTEGRATION_GUIDE.md#33-대화-목록메시지검색음성)를 따른다. 현재 프론트 검색은 로컬 배열 필터링이며 이번 갱신은 문서에만 적용했다.

전송 요청 예시:

```json
{
  "text": "오늘 하루는 어땠어요?",
  "clientMessageId": "client-message-001"
}
```

전송 응답 예시 — 서버 계약 제안:

```json
{
  "clientMessageId": "client-message-001",
  "userMessage": {
    "id": "100",
    "characterId": "42",
    "sender": "user",
    "text": "오늘 하루는 어땠어요?",
    "createdAt": "2026-10-19T06:00:00Z",
    "status": "sent",
    "voiceState": "none"
  },
  "aiMessage": {
    "id": "101",
    "characterId": "42",
    "sender": "ai",
    "text": "오늘도 연습하고 왔어요. 당신의 하루도 궁금해요!",
    "createdAt": "2026-10-19T06:00:02Z",
    "status": "sent",
    "voiceState": "generating"
  },
  "remainingQuota": 29
}
```

[필드·동작 상세](API_INTEGRATION_GUIDE.md#33-대화-목록메시지검색음성)

### 3.4 채팅방 설정·숨김

| 메서드 | 상대 경로 | 용도 | 요청/응답 | 근거 |
| --- | --- | --- | --- | --- |
| GET | `/chats/{characterId}/settings` | 채팅방 설정 조회 | `ChatRoomSettings` | 신규 제안 |
| PATCH | `/chats/{characterId}/settings` | 방 이름·애칭·배경 변경 | 변경 필드 → 갱신된 `ChatRoomSettings` | 신규 제안 |
| PATCH | `/chats/{characterId}/visibility` | 목록에서 나가기·다시 열기 | `{ hidden: true/false }` → 적용 상태 | 기기 간 동기화가 필요하면 추가 |

[필드·동작 상세](API_INTEGRATION_GUIDE.md#34-채팅방-설정숨김)

### 3.5 신고

| 메서드 | 상대 경로 | 현재 연결 함수 | 요청 | 응답 |
| --- | --- | --- | --- | --- |
| POST | `/reports/message` | `reportMessage` | `ReportMessagePayload` | `ReportResult` |

[필드·동작 상세](API_INTEGRATION_GUIDE.md#35-신고)

### 3.6 구독·결제

| 메서드 | 상대 경로 | 용도·현재 연결 함수 | 요청 | 응답 데이터 | 근거 |
| --- | --- | --- | --- | --- | --- |
| GET | `/subscriptions/plans` | 플랜 표시 / `getPlans` | 없음 | `SubscriptionPlan[]` | 신규 제안 |
| GET | `/subscriptions/current` | 현재 구독 상태 | 인증 토큰 | 플랜·유효 상태·만료 시각 | 신규 제안 |
| GET | `/payments` | 결제 내역 / `getPaymentHistory` | 선택: `cursor`, `limit` | 결제 이력 목록 | 신규 제안 |
| POST | `/subscriptions/verify` | 인앱결제 검증 / `requestSubscribe` 연결부 교체 | 플랫폼·상품 ID·스토어 구매 증빙 | 검증된 구독 상태 | 후속 협의 |

[필드·동작 상세](API_INTEGRATION_GUIDE.md#36-구독결제)

### 3.7 알림·선제발화·기기 등록

| 메서드 | 상대 경로 | 용도 | 요청/응답 | 근거 |
| --- | --- | --- | --- | --- |
| GET | `/users/notification-settings` | 알림 선호도 조회 | 알림 설정 객체 | 신규 제안 |
| PATCH | `/users/notification-settings` | 알림 선호도 변경 | 변경 필드 → 갱신된 설정 | 신규 제안 |
| POST | `/devices` | FCM 기기 토큰 등록·갱신 | `installationId`, `platform`, `token` → `deviceId` | 실제 푸시 연결 시 추가 |
| DELETE | `/devices/{deviceId}` | 기기 등록 해제 | 로그인 사용자에게 속한 기기 ID | 실제 푸시 연결 시 추가 |

[필드·동작 상세](API_INTEGRATION_GUIDE.md#37-알림선제발화기기-등록)

### 3.8 공지·고객센터·기억 관리

| 메서드 | 상대 경로 | 용도 | 주요 데이터 | 근거 |
| --- | --- | --- | --- | --- |
| GET | `/notices` | 공지사항 | `id`, `title`, `date`, `content`, `important` | 현재 로컬 데이터, 경로 신규 제안 |
| GET | `/faqs` | 자주 묻는 질문 | `id`, `category`, `question`, `answer` | 현재 로컬 데이터, 경로 신규 제안 |
| POST | `/inquiries` | 1:1 문의 접수 | `content` → 접수 ID·접수 시각 | 현재 안내만 표시, 경로 신규 제안 |
| GET | `/chats/{characterId}/memories` | 사용자에게 공개할 기억 목록 | 공개 가능한 기억 ID·내용·수정 시각 등 | 더보기의 안내만 존재. 후속 협의 |
| PATCH | `/chats/{characterId}/memories/{memoryId}` | 기억 정정 | 정정할 내용 → 갱신 결과 | 화면·스키마·내부 연동 후속 협의 |
| DELETE | `/chats/{characterId}/memories/{memoryId}` | 기억 삭제 | 기억 ID → 처리 결과 | 화면·삭제 정책 후속 협의 |

[필드·동작 상세](API_INTEGRATION_GUIDE.md#38-공지고객센터기억-관리)

## 4. 연동 전에 확정할 사항

- [ ] 앱 Base URL, 개발용 주소, 실제 기기에서 서버에 접속할 방법
- [ ] [네이밍 컨벤션](NAMING_CONVENTION.md) 반영: 앱 JSON `camelCase`, 내부 AI JSON `snake_case`, Spring Boot 변환 담당 및 예외 명시
- [ ] 중첩 DTO·배열·쿼리·multipart·푸시 데이터와 실제 직렬화 예시의 네이밍 일치
- [ ] 인증 응답 필드·토큰 저장·만료·갱신·로그아웃 정책
- [ ] 캐릭터 ID·그룹 ID·대화방 ID·메시지 ID와 프론트 타입의 매핑
- [ ] `S15P31C109-129` 검색·주변 대화·이력 규격의 프론트 연동 및 서버 실행 검증. 다른 목록 API의 페이지 규격은 별도 협의
- [ ] 전송 응답 형식, 같은 `clientMessageId`의 재시도·중복 처리
- [ ] LLM·TTS 처리 시간에 맞는 HTTP 타임아웃 또는 비동기 작업 규격
- [ ] FastAPI 내부 경로, 사용자 범위, 검사·생성·기억·TTS 호출 책임
- [ ] 검사 판정·실패 시 원문 차단·재생성 한도·대체 응답
- [ ] 사진 업로드·음성 URL 만료·공개 캐릭터 이미지 URL 제공 방식
- [ ] 구독 상품·스토어 증빙 검증·사용량·FCM 기기 등록과 알림 재진입
- [ ] 서버에 저장할 설정과 기기에만 둘 설정, 대화/기억 초기화의 의미
