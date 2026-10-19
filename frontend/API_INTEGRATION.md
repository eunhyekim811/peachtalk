# 피치톡 React Native 프론트엔드 API 연동 목록

작성 기준: 2026-10-19, 현재 작업 브랜치의 모바일 목업 코드.

이 문서는 백엔드·AI 담당자가 화면에 필요한 데이터와 연결 지점을 확인하기 위한 **연동 협의 초안**이다. 서버의 확정된 OpenAPI 명세나 Jira 완료 현황을 의미하지 않는다.

대상 클라이언트는 **React Native + TypeScript + Expo 기반 Android/iOS 모바일 앱**이다. 네이밍은 [3.1~3.4절](#31-계층별-네이밍-규칙)의 기준을 적용한다. 기존 타입은 유지하고, 신규 서버 계약과 변환 계층을 이 기준에 맞춘다. 문서 수정만으로 서버 직렬화나 앱의 HTTP 변환 코드가 구현되는 것은 아니다.

- **현재 코드**: 프론트 서비스 함수·타입·화면에서 확인한 동작.
- **제안 API**: 해당 화면을 실제 서버와 연결할 때 사용할 메서드·경로·데이터. 담당자 합의 후 확정한다.
- **후속 협의**: 화면이 안내 문구만 제공하거나, 실제 인증·결제·푸시 및 운영 정책을 먼저 정해야 하는 부분.

## 1. 호출 구조와 담당 범위

[현재 아키텍처](../docs/architecture/architecture_latest.md)와 [프론트 API 설정](src/services/apiConfig.ts)을 기준으로 한다.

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

| 담당 영역 | 연결할 기능 | 역할 기준 |
| --- | --- | --- |
| 앱 공통 | 서비스 어댑터, 화면 상태, 오류·로딩·검색 위치 표시 | 우희연 및 각 화면 담당자 |
| Spring Boot | 회원·인증, 대화 저장·검색, 구독·결제, 신고, 앱용 응답 조합 | 오양호·김은혜 |
| 페르소나·TTS | 캐릭터 답변 생성, 음성 생성 | 김신정 |
| 장기기억 | 기억 추출·조회·검색·정정·삭제 | 윤성용 |
| 가드레일 | 사용자 입력·생성 답변 안전 검사 | 우희연 |
| 선제발화 | 생성·검사·저장·발송·앱 재진입 연결 | 기능별 공동 협의 |
| 인프라 | nginx, 내부 서버 주소, 배포 환경변수 | 김채원 |

역할의 원본은 [팀 문서](../docs/team.md)다. 상세 이슈 담당은 Jira에서 확인한다.

앱의 기본 연결 대상은 **Spring Boot**다. FastAPI의 모델 키·내부 프롬프트·DB 접속 정보를 앱으로 전달하지 않는다. 개발 중 앱 → FastAPI 직접 연결이 필요하면 임시 경로, 사용자 식별 방식, 접근 제어, 브라우저 미리보기의 CORS 설정을 별도로 합의한다. 이 문서 작성으로 직접 연결을 추가하지는 않았다.

## 2. 현재 목업과 실제 연동의 차이

- 서비스는 `MockAuthService`, `MockCharacterService`, `MockChatService` 등으로 생성된다. 실제 `fetch` 예시는 주석이며 동작하는 네트워크 구현이 아니다.
- `API_CONFIG.useMock`는 `true`다. **`false`로 바꾸는 것만으로 서버 연동이 되지 않는다.** HTTP 서비스 구현과 응답 변환이 필요하다.
- 기본 로그인 상태가 `true`이며 더미 사용자를 사용한다. 실제 인증 연결 시 시작 세션 조회·실패 처리를 연결해야 한다.
- 채팅·구독·신고는 메모리의 더미 상태다. 프로필과 채팅방 배경 사진 일부만 기기 저장소에 보관한다.
- 대화 검색은 현재 불러온 `messages` 배열을 필터링한다. 서버 전체 이력 검색·페이지네이션은 연결되지 않았다.
- 시네마/채팅 전환, 더보기 팝업, 대사 넘김은 동일 메시지의 표시 방식이다. 별도 AI 생성 API를 호출할 필요가 없다.
- 음성 버튼은 더미 URL과 준비 상태를 받고 안내를 표시한다. 실제 오디오 재생 구현은 별도로 연결해야 한다.

| 현재 파일 | 제공하는 연결 지점 |
| --- | --- |
| [authService.ts](src/services/authService.ts) | `login`, `register`, `logout`, `getCurrentUser` |
| [profileService.ts](src/services/profileService.ts) | `getProfile`, `updateProfile` |
| [profileImageService.ts](src/services/profileImageService.ts) | 기기 사진 선택·로컬 파일 복사. 업로드 API는 없음 |
| [characterService.ts](src/services/characterService.ts) | `getCharacters`, `getCharacterById` |
| [chatService.ts](src/services/chatService.ts) | `getMessages`, `sendMessage`, `retryMessage`, `requestAudioUrl`, 목업 초기화 `resetChat` |
| [subscriptionService.ts](src/services/subscriptionService.ts) | `getPlans`, `getPaymentHistory`, `requestSubscribe` |
| [reportService.ts](src/services/reportService.ts) | `reportMessage` |
| [AppContext.tsx](src/state/AppContext.tsx) | 읽음 처리·채팅방 설정·목록 숨김/재진입·구독 상태 |
| [ChatSearchModal.tsx](src/components/chat/ChatSearchModal.tsx) | 로컬 메시지 검색. 서버 검색 함수 추가 필요 |

## 3. 앱 API 공통 규칙 제안

이하 앱 API 표의 경로는 **`/api`를 제외한 상대 경로**다. `POST /auth/login`의 전체 경로는 `/api/auth/login`이다.

| 항목 | 현재 코드 및 협의할 규칙 |
| --- | --- |
| Base URL | `EXPO_PUBLIC_API_BASE_URL`. 현재 기본 예시는 `https://api.example.com/api`이며 실제 배포 주소가 아님 |
| 일반 요청 | `Content-Type: application/json`, `Accept: application/json` |
| 필드 네이밍 | 앱 요청·응답 JSON, 쿼리, multipart 필드명은 `camelCase`. 서버 내부 통신과 변환 책임은 3.1~3.3절 참고 |
| 인증 | `getHeaders()`는 토큰이 있으면 `Authorization: Bearer <access-token>` 추가. 서버의 토큰 형식·만료·갱신 정책은 미확정 |
| 사용자 범위 | 로그인 사용자에 종속된 데이터는 서버가 인증 정보로 사용자를 식별. 앱이 보낸 임의의 `userId`를 권한 근거로 사용하지 않음 |
| ID | JSON에서 문자열로 취급. `aya`, `komi`, `nia`는 현재 목업 ID이며 서버 ID 체계와 매핑 필요 |
| 날짜 | 메시지 시각은 시간대가 포함된 ISO 8601, 생일은 `YYYY-MM-DD` 제안. 날짜만인 값과 시각을 구분 |
| 성공 응답 | 우선 아래 데이터 객체를 직접 반환하는 예시를 사용. 공통 `data` 래퍼 사용 여부는 백엔드와 합의 후 서비스에서 변환 |
| 오류 응답 | FastAPI의 기존 `{ "error": { "code": "...", "message": "..." } }` 형식을 기준으로 Spring Boot와 통일 여부 협의 |
| 요청 추적 | `X-Request-ID` 등 추적 ID 전달·반환 방식 협의. 현재 앱의 공통 HTTP 처리로 구현되어 있지는 않음 |
| 시간 제한 | 현재 `timeoutMs: 8000`은 설정값이며 실제 HTTP 타임아웃 구현은 없음. 생성·TTS 시간과 맞춰 동기 응답 또는 작업 조회 방식 결정 |

사진 업로드가 `multipart/form-data`이면 JSON용 `getHeaders()`의 `Content-Type`을 그대로 사용하지 않고 boundary를 포함해 전송되도록 별도 처리한다.

### 3.1 계층별 네이밍 규칙

아래는 이 문서에서 사용할 연동 기준이다. 미구현 API는 담당자가 이 기준으로 DTO·직렬화·OpenAPI 예시를 작성하고, 기존 서버 계약에 차이가 있으면 변환 위치와 예외를 명시한다.

| 대상 | 규칙 | 예시 |
| --- | --- | --- |
| React Native 변수·함수·Props·상태·타입의 필드 | `camelCase` | `characterId`, `sendMessage`, `onPress`, `isSearchVisible` |
| 컴포넌트·화면·Context·타입·인터페이스 | `PascalCase` | `ChatRoomScreen`, `AppContext`, `ChatMessage`, `SendMessagePayload` |
| 컴포넌트·화면 파일 / 서비스·타입 파일 | 각각 `PascalCase.tsx` / `camelCase.ts` | `ChatSearchModal.tsx`, `chatService.ts`, `chatRoomSettings.ts` |
| 훅 | `use` + `PascalCase` | `useApp`, `useNavigation` |
| 고정 상수·환경변수 이름 | `UPPER_SNAKE_CASE` | `API_CONFIG`, `EXPO_PUBLIC_API_BASE_URL`. 객체 내부 설정 필드는 `baseUrl`, `timeoutMs` |
| 앱 ↔ Spring Boot JSON 키 | 중첩 객체·배열 안의 객체까지 `camelCase` | `clientMessageId`, `aiMessage.createdAt`, `nextCursor` |
| 앱 API 쿼리·multipart 필드명 | `camelCase` | `lastReadMessageId`, `file`, `kind`. 파일명과 파일 내용은 변환하지 않음 |
| 앱 API 경로 | 고정 구간은 소문자 `kebab-case`, 리소스 목록은 복수 명사 | `/users/notification-settings`, `/chats/{characterId}/messages` |
| 앱 API 경로 변수 표기 | `camelCase` | `{characterId}`, `{messageId}`. 실제 URL에는 ID 값이 들어감 |
| HTTP 헤더 | 표준 헤더 표기를 유지 | `Authorization`, `Content-Type`, `X-Request-ID` |
| Spring Boot ↔ FastAPI 업무 API JSON·쿼리·경로 변수 | `snake_case` | `character_id`, `recent_messages`, `request_id`, `{message_id}` |
| FastAPI Python 변수·함수·Pydantic 필드 / 클래스 | `snake_case` / `PascalCase` | `check_input`, `policy_version` / `GuardrailResult` |
| DB 열 이름 | 기존 DB 스키마의 `snake_case` 유지. 공개 API 필드명과 분리 | `user_id`, `created_at` → 앱 응답은 `userId`, `createdAt` |

FastAPI 업무 API의 기존 고정 접두사 `/persona`, `/memory`, `/guardrail`은 유지한다. 내부 JSON을 `snake_case`로 정하는 것이 URL 고정 구간을 언더스코어로 바꾸라는 뜻은 아니다. 내부 DB 모델을 그대로 공개 응답으로 직렬화하지 않는다.

### 3.2 필드명·값 표기 세부 기준

- 약어는 단어처럼 표기한다. `characterId`, `messageIds`, `voiceUrl`, `avatarImageUri`, `apiBaseUrl`을 사용하고 `characterID`, `voiceURL`처럼 혼용하지 않는다.
- 시각은 `createdAt`, `updatedAt`, `expiresAt`, 개수는 `unreadCount`, 시간 길이는 `timeoutMs`, `audioDurationSec`처럼 의미와 단위를 드러낸다. 생일 `birthday`는 시각이 아닌 날짜다. 기존 `remainingQuota` 등 정의된 필드명은 유지한다.
- Boolean은 의미에 맞게 `isAuthenticated`, `nicknameEnabled`, `hidden`처럼 이름을 붙인다. 기존 필드에 일괄적으로 `is`를 추가하지 않는다.
- **키의 케이스와 값의 케이스는 별개다.** `decision: "safe_response"`, `voiceState: "ready"`, `reason: "PERSONA_MISMATCH"`, `membershipTier: "FREE"`, `type: "CHAT_MESSAGE"`는 각각 정의된 값을 그대로 사용한다.
- 오류 코드와 신고 사유 코드는 `UPPER_SNAKE_CASE`를 사용한다. AI 업무 오류는 기존 공통 오류 규칙대로 `GUARDRAIL_`, `PERSONA_`, `MEMORY_` 등의 모듈 접두사를 붙인다. `VALIDATION_ERROR`, `HTTP_404` 같은 공통 코드는 유지한다.
- `text`, ID 값, URL·서명 쿼리, 토큰, 사용자 입력, 파일 URI의 문자열 내용을 대소문자 변환하지 않는다. `safe_response`를 `safeResponse`로 바꾸지 않는다.
- 이름만 같게 맞추는 것과 데이터 의미를 맞추는 것을 구분한다. `voiceUrl`과 음성 응답의 `url`, 앱의 `token`과 서버의 `accessToken`은 DTO에서 명시적으로 매핑한다.

### 3.3 통신 경계와 변환 책임

```text
React Native 화면·상태·서비스: camelCase
  ↕ 앱 API JSON: camelCase
Spring Boot 앱용 DTO: camelCase
  ↕ Spring Boot 내부 AI 클라이언트가 snake_case DTO로 변환
FastAPI 업무 API JSON·Pydantic 필드: snake_case
```

| 의미 | React Native / 앱 API 필드 | FastAPI 내부 API 필드 |
| --- | --- | --- |
| 사용자·캐릭터 식별자 | `userId`, `characterId` | `user_id`, `character_id` |
| 메시지 식별자 | `messageId`, `clientMessageId` | `message_id`, `client_message_id` |
| 요청 추적 식별자 | `requestId` | `request_id` |
| 최근 대화 | `recentMessages` | `recent_messages` |
| 생성 답변 | `generatedReply` | `generated_reply` |
| 검사 위반 코드 | `violationCodes` | `violation_codes` |
| 정책 버전 | `policyVersion` | `policy_version` |
| 시각 | `createdAt`, `expiresAt` | `created_at`, `expires_at` |
| 음성 URL·길이 | `voiceUrl`, `audioDurationSec` | `voice_url`, `audio_duration_sec` |

이 표는 같은 의미의 필드가 양쪽 DTO에 있을 때의 이름 대응표다. 모든 요청에 모든 필드를 추가하라는 뜻은 아니다. 특히 `userId`는 앱이 보낸 값을 신뢰하지 않고 인증한 Spring Boot가 식별해 내부 요청에 넣는다. 가드레일 판정·최근 대화 등 내부 정보도 앱에 그대로 반환할 필요가 없다.

- **Spring Boot 담당:** 앱용 `camelCase` DTO와 내부 AI용 `snake_case` DTO를 분리한다. AI 요청 직렬화와 응답 역직렬화를 모두 처리하고, 앱에는 정해진 `camelCase` 응답을 반환한다. 내부 스네이크 응답을 앱에 그대로 중계하지 않는다.
- **FastAPI 담당:** 내부 업무 API의 중첩 필드까지 `snake_case`로 요청·응답 예시를 작성한다. Python 속성명과 JSON 이름은 Pydantic alias 설정에 따라 달라질 수 있으므로 실제 직렬화 결과를 확인한다.
- **React Native 담당:** 화면·Props·Context·React Navigation params는 기존 `camelCase`를 유지한다. 앱 API DTO와 화면 모델의 구조·의미가 다르면 `src/services/`에서 매핑한다. 예외적으로 합의한 스네이크 응답도 서비스 경계에서 변환하고 컴포넌트에 전파하지 않는다.
- `fetch`, `JSON.parse`, TypeScript 타입 선언은 필드명을 자동 변환하지 않는다. `as ChatMessage`로 단언해도 `character_id`가 `characterId`로 바뀌지 않는다. 네트워크 응답은 형식을 확인한 뒤 매핑한다.
- 스키마에 정의한 필드를 명시적으로 매핑한다. 중첩 객체·배열, 필드 생략과 `null`의 차이를 보존하고 사용자 정의 키를 가진 객체에 무조건 재귀 케이스 변환을 적용하지 않는다. 동일 객체에 `requestId`와 `request_id`를 함께 보내지 않는다.

### 3.4 React Native 모바일 앱 적용 기준

- 화면 식별자는 React Navigation의 `ChatRoom`, `CharacterProfile`, `MainTabs`처럼 `PascalCase`, 전달 params는 `{ characterId, messageId }`처럼 `camelCase`로 표기한다. 현재 `ChatRoom` params는 `characterId`만 있으며 검색·알림에서 `messageId`를 넘기는 기능은 타입과 이동 처리를 함께 확장해야 한다.
- REST API 경로와 React Navigation 화면 이름은 따로 관리한다. `/chats/.../messages` 응답을 받은 뒤 앱에서 `ChatRoom`으로 이동한다. 알림 데이터 키도 `characterId`, `messageId`를 사용한다.
- Native 이벤트 Props는 `onPress`, `onChangeText`, 스타일 객체 키는 `backgroundColor`, `paddingHorizontal` 등 React Native의 이름을 따른다. HTML 이벤트나 CSS 클래스 이름을 API 필드 규칙으로 사용하지 않는다.
- 기기 등록의 `platform` 값은 모바일 기준 `ios` 또는 `android`로 정한다. Expo 웹 미리보기는 주 대상이 아니며 `web` 기기 등록을 자동으로 가정하지 않는다. 실제 푸시 토큰과 로그인 토큰은 의미가 다르므로 각 DTO에서 구분한다.
- Expo의 클라이언트 공개 환경변수는 `EXPO_PUBLIC_API_BASE_URL`처럼 `EXPO_PUBLIC_` 접두사를 사용한다. 이 값은 앱에 포함되므로 GMS 키·서버 비밀키·DB 비밀번호를 담지 않는다. `API_CONFIG.baseUrl`로 읽는 현재 구조를 유지한다.
- `avatarImageUri`, `backgroundImageUri`는 React Native의 로컬 URI도 포함하는 기존 이름이다. 앱 필드를 일괄 `Url`로 바꾸지 않고, 서버로 보낼 때 업로드된 HTTPS URL인지 확인해 매핑한다.

## 4. 앱 → Spring Boot API 목록 — 모두 제안

`코드 예시`는 서비스 주석에 같은 경로가 있다는 뜻이며 서버 구현 확인을 뜻하지 않는다. `신규 제안`은 화면 요구를 바탕으로 추가한 경로다.

### 4.1 회원·인증·프로필

| 메서드 | 상대 경로 | 용도·현재 연결 함수 | 주요 요청 | 응답 데이터 | 근거 |
| --- | --- | --- | --- | --- | --- |
| POST | `/auth/login` | 로그인 / `authService.login` | `email`, `password` | `AuthSession` | 코드 예시 |
| POST | `/auth/register` | 회원가입 / `authService.register` | `email`, `password`, `name` | `AuthSession` | 신규 제안 |
| POST | `/auth/logout` | 로그아웃 / `authService.logout` | 인증 토큰. 서버 세션 종료 정책에 따른 추가 정보 | 204, 본문 없음 | 신규 제안 |
| GET | `/users/profile` | 내 정보 / `getProfile`, `getCurrentUser` | 인증 토큰 | `UserProfile` | 코드 예시 |
| PATCH | `/users/profile` | 프로필 편집 / `updateProfile` | 수정할 필드만. `name`, `statusMessage`, `birthday`, 이미지 URL 등 | 갱신된 `UserProfile` | 신규 제안 |
| POST | `/users/profile/images` | 프로필·배경 사진 업로드 | multipart: `file`, `kind: avatar/background` | `{ "url": "https://..." }` | 신규 제안 |
| DELETE | `/users/account` | 회원 탈퇴 | 재인증 여부·구독 처리 정책 협의 | 204, 본문 없음 | 후속 협의 |

가입 시 현재 서비스가 받는 정보는 이메일·비밀번호·이름이다. 생일은 현재 프로필 편집에서 선택 입력한다. 비밀번호 최소 길이와 중복 이메일 정책은 서버 기준으로 확정한다. 현재 탈퇴 버튼은 로그아웃과 안내만 실행하며 계정을 삭제하지 않는다.

로그인/가입 응답 예시:

```json
{
  "token": "<access-token>",
  "isAuthenticated": true,
  "user": {
    "id": "user-001",
    "name": "USER",
    "email": "user@example.com",
    "statusMessage": "피치걸스 1호 팬 🍑",
    "birthday": "2000-05-20",
    "avatarPlaceholderColor": "#F7D1E3",
    "avatarBgColor": "#F9E3ED",
    "avatarImageUri": null,
    "backgroundImageUri": null,
    "membershipTier": "FREE",
    "joinedAt": "2026-10-19T00:00:00Z"
  }
}
```

현재 앱의 필드는 `token`이다. 서버가 `accessToken` 등을 사용하면 서비스에서 `AuthSession`으로 변환한다. Refresh Token 저장·갱신 방식은 별도 합의 대상이다.

`avatarImageUri`, `backgroundImageUri`는 현재 기기 파일 URI도 담지만 서버 연동 후에는 업로드된 HTTPS URL로 매핑한다. 기기의 `file://...` 경로를 서버에 저장해 다른 기기에서 읽을 수 있다고 가정하지 않는다. 프로필 PATCH에서 필드 생략은 유지, `null`은 사진 제거로 구분하는 안을 협의한다.

### 4.2 캐릭터·채널

| 메서드 | 상대 경로 | 용도·현재 연결 지점 | 요청 | 응답 데이터 | 근거 |
| --- | --- | --- | --- | --- | --- |
| GET | `/characters` | 목록 / `getCharacters` | 필요한 경우 그룹 필터 | `Character`의 공개 필드 목록 | 코드 예시 |
| GET | `/characters/{characterId}` | 프로필·개별 채널 / `getCharacterById` | 캐릭터 ID | 캐릭터 공개 정보·소개·이미지 | 코드 예시 |
| GET | `/groups/{groupId}/channel` | 피치걸스 공식 채널 / `PeachGirlsScreen` | 그룹 ID | 그룹 소개, 멤버 ID 목록, 공식 링크, 대표 영상, 게시글 | 신규 제안 |

현재 개별 채널은 캐릭터 사진·소개를 재사용하므로 별도 채널 API가 필수는 아니다. 개별 게시글을 제공하기로 하면 게시글 조회 규격을 추가한다. 공식 SNS·영상은 현재 외부 링크를 여는 방식이며 YouTube·Instagram API를 직접 호출하지 않는다.

공개 캐릭터 응답에 필요한 정보:

| 필드 | 사용처·연동 시 주의 |
| --- | --- |
| `id`, `name`, `englishName`, `role` | 목록·프로필·채널·채팅 헤더 |
| `shortBio`, `bio`, `initialMessage` | 목록 소개·채널 소개·대화 안내 |
| `themeColor`, `avatarBg`, `placeholderText` | 캐릭터별 표현 |
| `outfits.profile`, `defaultOutfit`, `stageOutfit` | 현재 로컬 이미지 사용. 서버 URL을 표시하도록 자산 선택 코드 변경 필요 |
| `miniImageUrl` | 미니 캐릭터 이미지 URL 신규 제안. 현재 `characterMiniImages` 로컬 자산 맵을 사용하며 타입에는 이 필드가 없음 |
| `channelPreviewText` | 프로필의 미니 캐릭터 말풍선 |
| `voiceSampleUrl` | 음성 샘플을 제공할 경우 사용 |
| `unreadCount` | 현재 `Character`에 포함. 실제로는 사용자별 대화 목록/읽음 결과와 합치는 것이 적절 |

현재 타입의 `personaPromptStub`는 목업 자리 표시자다. 실제 시스템 프롬프트·캐릭터 내부 지침은 공개 캐릭터 API 응답에서 제외하고 FastAPI가 서버에서 조회한다. 캐릭터·그룹 ID를 특정 IP로 고정한 서버 라우트를 만들지 않는다.

### 4.3 대화 목록·메시지·검색·음성

| 메서드 | 상대 경로 | 용도·현재 연결 지점 | 주요 요청 | 응답 데이터 | 근거 |
| --- | --- | --- | --- | --- | --- |
| GET | `/chats` | 대화 목록 / 현재 캐릭터별 `getMessages`로 최근 메시지 조합 | 선택: `cursor`, `limit` | `ChatSession` 목록 | 신규 제안 |
| GET | `/chats/{characterId}/messages` | 이력 / `getMessages` | 선택: `cursor`, `limit` | `{ items: ChatMessage[], nextCursor }` | 기본 경로는 코드 예시, 페이지 형식은 제안 |
| POST | `/chats/{characterId}/messages` | 전송·답변 생성 / `sendMessage` | `text`, `clientMessageId` | 사용자 메시지·검사된 AI 메시지·잔여량 | 신규 제안 |
| GET | `/chats/{characterId}/messages/search` | 대화 검색 / `ChatSearchModal` | `q`, 선택: `cursor`, `limit` | `{ items: ChatMessage[], nextCursor }` | 신규 제안 |
| GET | `/chats/{characterId}/messages/{messageId}/context` | 검색 결과 주변 대화 로딩 | 선택: 앞·뒤 메시지 개수 | `{ items: ChatMessage[], previousCursor, nextCursor }` | 신규 제안 |
| PATCH | `/chats/{characterId}/read` | 읽음 / `markCharacterRead` | `lastReadMessageId` | 갱신된 `unreadCount` | 신규 제안 |
| POST | `/chats/{characterId}/messages/{messageId}/audio` | 음성 생성·조회 요청 / `requestAudioUrl` | AI 메시지 ID | `{ state, url?, audioDurationSec?, expiresAt? }` | 신규 제안 |
| GET | `/chats/{characterId}/messages/{messageId}/audio` | 음성 생성 상태 재조회 | AI 메시지 ID | 위와 같은 음성 상태 | 비동기 TTS를 사용할 경우 협의 |
| GET | `/users/usage` | 남은 메시지·음성 사용량 | 인증 토큰 | 플랜, 잔여량, 초기화 시각 | 신규 제안 |

`{characterId}`로 로그인 사용자의 대화방을 식별하는 예시다. 백엔드가 별도의 `roomId`를 발급하면 방 조회·생성 및 `characterId ↔ roomId` 매핑을 먼저 합의한다. 타인의 방·메시지 접근은 서버에서 거부한다.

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
    "id": "message-100",
    "characterId": "aya",
    "sender": "user",
    "text": "오늘 하루는 어땠어요?",
    "createdAt": "2026-10-19T06:00:00Z",
    "status": "sent",
    "voiceState": "none"
  },
  "aiMessage": {
    "id": "message-101",
    "characterId": "aya",
    "sender": "ai",
    "text": "오늘도 연습하고 왔어요. 당신의 하루도 궁금해요!",
    "createdAt": "2026-10-19T06:00:02Z",
    "status": "sent",
    "voiceState": "generating"
  },
  "remainingQuota": 29
}
```

연동 시 합의할 동작:

- 현재 `sendMessage()`의 반환 타입은 AI 메시지 한 개다. 위 응답을 채택하면 서비스에서 `aiMessage`를 반환하거나 타입을 바꾸고, 임시 사용자 메시지를 `clientMessageId`로 실제 메시지와 대응시킨다.
- 동일 사용자가 동일한 `clientMessageId`로 재시도하면 메시지 저장·AI 생성·사용량 차감이 중복되지 않도록 한다. 타임아웃 뒤 서버에서 이미 처리가 끝났을 가능성도 처리한다.
- 현재 `retryMessage()`는 실패 표시만 `sent`로 바꾼다. 실제 연동에서는 같은 `clientMessageId`로 전송을 재시도하고 서버 결과를 확인해야 한다.
- 목록·이력은 메시지 본문과 `id`, `createdAt`을 함께 반환한다. 이력 페이지의 `items`는 오래된 순으로 표시하고 `nextCursor`로 이전 페이지를 조회하는 안이다. 검색은 최신 결과부터 반환하는 안이며 정렬·커서 의미를 확정한다.
- 현재 `getMessages()`는 배열만 반환한다. 페이지 응답을 채택하면 서비스의 변환과 이전 이력 추가 로딩을 구현해야 한다.
- 서버 검색 후 선택한 메시지가 이미 로딩된 페이지에 없으면 `context`로 대상과 주변 메시지를 가져온 뒤 이동한다. 현재 로컬 검색 위치 이동만으로 서버 전체 이력 검색이 완성되지는 않는다.
- 텍스트 검색은 사용자·AI 메시지 모두 대상이다. 부분 일치·영문 대소문자·한글 정규화·공백 처리 기준을 맞춘다.
- `status: sending/failed`는 현재 앱의 전송 표시 상태다. DB에 저장된 메시지의 생성 처리 상태와 그대로 동일시하지 않는다.
- 음성의 `state`는 `none/generating/ready/failed`. `ready`일 때만 재생 가능한 HTTPS URL을 반환한다. 현재 `requestAudioUrl()`의 `url`과 `ChatMessage.voiceUrl` 이름을 서비스에서 매핑한다.
- 서명 URL 만료 시 재발급 경로를 제공한다. `generating`이면 재조회 간격·최대 대기 시간을 정하고 무한 폴링하지 않는다.
- 현재 입력창의 `30회 남음`과 구독 혜택 문구는 더미 값이다. 서버 사용량과 확정 정책으로 교체한다.

### 4.4 채팅방 설정·숨김

| 메서드 | 상대 경로 | 용도 | 요청/응답 | 근거 |
| --- | --- | --- | --- | --- |
| GET | `/chats/{characterId}/settings` | 채팅방 설정 조회 | `ChatRoomSettings` | 신규 제안 |
| PATCH | `/chats/{characterId}/settings` | 방 이름·애칭·배경 변경 | 변경 필드 → 갱신된 `ChatRoomSettings` | 신규 제안 |
| PATCH | `/chats/{characterId}/visibility` | 목록에서 나가기·다시 열기 | `{ hidden: true/false }` → 적용 상태 | 기기 간 동기화가 필요하면 추가 |

설정 예시:

```json
{
  "roomName": "아야와의 하루",
  "nicknameEnabled": true,
  "nickname": "피치팬",
  "backgroundColor": "#FCE6EF",
  "backgroundImageUri": null
}
```

현재 방 이름·애칭·색·숨김은 앱 상태, 배경 사진 경로는 기기 저장소를 사용한다. 기기 안에만 둘 설정과 서버에 저장할 설정을 먼저 구분한다. 서버 배경 사진 업로드가 필요하면 프로필 업로드와 저장소 정책을 함께 협의한다.

**채팅방 나가기는 현재 목록 숨김이며 대화 삭제가 아니다.** `resetChat()`은 목업 초기 데이터로 되돌리는 개발 기능이다. 이를 운영 서버의 대화·장기기억 삭제 API로 그대로 연결하지 않는다. 실제 초기화/삭제의 범위와 정책은 별도 합의한다.

### 4.5 신고

| 메서드 | 상대 경로 | 현재 연결 함수 | 요청 | 응답 |
| --- | --- | --- | --- | --- |
| POST | `/reports/message` | `reportMessage` | `ReportMessagePayload` | `ReportResult` |

경로는 현재 서비스 주석에도 있다. 실제 요청은 아직 목업이다.

```json
{
  "messageId": "message-101",
  "characterId": "aya",
  "messageText": "신고 대상 메시지",
  "reason": "PERSONA_MISMATCH",
  "details": "소개된 설정과 다른 답변을 했어요."
}
```

`reason`: `ABUSE_HATE`, `INAPPROPRIATE`, `DANGEROUS`, `PRIVACY_LEAK`, `PERSONA_MISMATCH`, `OTHER`.

현재 성공 응답은 `{ success: true, reportId, message }`, 중복 신고는 `{ success: false, isDuplicate: true, message }`다. 서버가 중복을 HTTP 409로 표현하면 서비스에서 이 형태로 변환할지 합의한다. 서버는 사용자 권한과 저장된 메시지 원문을 조회하고, 클라이언트가 보낸 `messageText`만으로 신고 대상을 판정하지 않는다.

### 4.6 구독·결제

| 메서드 | 상대 경로 | 용도·현재 연결 함수 | 요청 | 응답 데이터 | 근거 |
| --- | --- | --- | --- | --- | --- |
| GET | `/subscriptions/plans` | 플랜 표시 / `getPlans` | 없음 | `SubscriptionPlan[]` | 신규 제안 |
| GET | `/subscriptions/current` | 현재 구독 상태 | 인증 토큰 | 플랜·유효 상태·만료 시각 | 신규 제안 |
| GET | `/payments` | 결제 내역 / `getPaymentHistory` | 선택: `cursor`, `limit` | 결제 이력 목록 | 신규 제안 |
| POST | `/subscriptions/verify` | 인앱결제 검증 / `requestSubscribe` 연결부 교체 | 플랫폼·상품 ID·스토어 구매 증빙 | 검증된 구독 상태 | 후속 협의 |

현재 `requestSubscribe(planId)`는 선택한 플랜을 더미 상태에 반영한다. 실제 유료 결제는 `planId`만 보내 성공 처리하지 않고 스토어 구매 결과를 서버에서 검증한다. Android 구매 토큰·상품 ID 매핑·중복 검증·복원·취소/환불 반영 방식을 결제 담당자와 확정한다.

현재 `priceText`, 결제 내역의 `amount`, `date`는 표시용 문자열이다. 서버가 금액·통화·시각을 구조화해 주면 서비스에서 표시 문자열로 변환한다. 목업 가격·한도는 확정 정책이 아니다.

### 4.7 알림·선제발화·기기 등록

| 메서드 | 상대 경로 | 용도 | 요청/응답 | 근거 |
| --- | --- | --- | --- | --- |
| GET | `/users/notification-settings` | 알림 선호도 조회 | 아래 설정 객체 | 신규 제안 |
| PATCH | `/users/notification-settings` | 알림 선호도 변경 | 변경 필드 → 갱신된 설정 | 신규 제안 |
| POST | `/devices` | FCM 기기 토큰 등록·갱신 | `installationId`, `platform`, `token` → `deviceId` | 실제 푸시 연결 시 추가 |
| DELETE | `/devices/{deviceId}` | 기기 등록 해제 | 로그인 사용자에게 속한 기기 ID | 실제 푸시 연결 시 추가 |

화면의 현재 설정 이름은 `pushEnabled`, `characterLeadEnabled`, `marketingEnabled`, `nightRestriction`다. 모두 화면 내부 상태이며 서버 저장은 없다. 야간 시간대와 알림 일시정지의 우선순위, OS 알림 권한과 서버 선호도의 적용 규칙을 합의한다.

선제발화 푸시 데이터 예시:

```json
{
  "type": "CHAT_MESSAGE",
  "characterId": "aya",
  "messageId": "message-200"
}
```

배치는 생성·검사를 통과한 메시지를 저장한 뒤 알림을 요청한다. 앱은 알림의 ID로 서버 이력을 조회하고 해당 대화로 이동한다. 미로그인·잘못된 ID·삭제된 메시지·중복 알림 처리를 연결해야 한다. 실제 FCM 수신·탭 처리 코드는 현재 연결되어 있지 않다.

### 4.8 공지·고객센터·기억 관리

| 메서드 | 상대 경로 | 용도 | 주요 데이터 | 근거 |
| --- | --- | --- | --- | --- |
| GET | `/notices` | 공지사항 | `id`, `title`, `date`, `content`, `important` | 현재 로컬 데이터, 경로 신규 제안 |
| GET | `/faqs` | 자주 묻는 질문 | `id`, `category`, `question`, `answer` | 현재 로컬 데이터, 경로 신규 제안 |
| POST | `/inquiries` | 1:1 문의 접수 | `content` → 접수 ID·접수 시각 | 현재 안내만 표시, 경로 신규 제안 |
| GET | `/chats/{characterId}/memories` | 사용자에게 공개할 기억 목록 | 공개 가능한 기억 ID·내용·수정 시각 등 | 더보기의 안내만 존재. 후속 협의 |
| PATCH | `/chats/{characterId}/memories/{memoryId}` | 기억 정정 | 정정할 내용 → 갱신 결과 | 화면·스키마·내부 연동 후속 협의 |
| DELETE | `/chats/{characterId}/memories/{memoryId}` | 기억 삭제 | 기억 ID → 처리 결과 | 화면·삭제 정책 후속 협의 |

문의 답변 기한과 데이터 길이 제한은 현재 목업 문구를 운영 정책으로 확정한 것이 아니다. 기억 API는 내부 DB 행 전체를 공개하지 말고, [기억 스키마](../ai-service/docs/memory-schema.md)를 바탕으로 사용자 표시용 DTO를 별도 합의한다. 타인의 기억 조회·수정·삭제를 허용하지 않는다.

## 5. Spring Boot → FastAPI 연동

### 5.1 현재 코드에서 확인되는 라우트

다음은 [main.py](../ai-service/main.py)와 모듈 라우터에 선언된 경로다. 이 문서 작성 시 실제 서버 호출로 재검증한 목록은 아니다. FastAPI 서버 자체 주소를 기준으로 하며 앱 API의 `/api` 접두사를 붙이지 않는다.

| 메서드 | 현재 경로 | 코드상 기능 |
| --- | --- | --- |
| GET | `/health` | `{ status, env }` 서버 상태 |
| GET | `/health/db` | DB·pgvector·AI 스키마 상태 확인. DB가 없으면 503 |
| GET | `/persona/ping` | 페르소나 라우터 연결 확인 |
| GET | `/memory/ping` | 기억 라우터 연결 확인 |
| GET | `/guardrail/ping` | 가드레일 라우터 연결 확인 |

`ping`은 답변 생성·기억 검색·안전 검사를 수행하지 않는다.

### 5.2 업무 API 협의안 — 아래 경로는 미구현 예시

| 호출 주체 | 메서드·경로 예시 | 필요한 요청 정보 | 필요한 반환 정보 |
| --- | --- | --- | --- |
| 메인 API | `POST /persona/generate` | 서버가 식별한 사용자·캐릭터 ID, 사용자 메시지·메시지 ID, 최근 대화, 요청 ID | 생성 답변, 요청 ID. 아직 출력 검사를 통과한 최종 앱 응답이라는 뜻은 아님 |
| 메인 API | `POST /persona/tts` | 검사를 통과한 메시지 ID·본문, 캐릭터/음성 식별자, 요청 ID | 생성 상태·재생 URL·길이·만료 시각 |
| 생성 담당 서비스 | `POST /memory/search` | 서버가 식별한 사용자·캐릭터 ID, 검색 문맥, 조회 제한 | 생성에 사용할 기억 Context·출처·검색 상태 |
| 생성/저장 담당 서비스 | `POST /memory/extract` | 사용자·캐릭터 ID, 저장된 대화 ID·본문, 요청 ID | 기억 후보·처리 결과 |
| 검사 흐름 담당 서비스 | `POST /guardrail/input` | 사용자 메시지, 필요한 최근 대화, 캐릭터 ID, 요청 ID | `decision`, `violation_codes`, `policy_version`, `request_id` |
| 검사 흐름 담당 서비스 | `POST /guardrail/output` | 사용자 메시지, 생성 답변, 캐릭터 ID, `origin: chat/proactive`, 요청 ID | 위와 같은 검사 결과 |
| 배치 | 선제발화 생성 경로 별도 협의 | 사용자·캐릭터 ID, 유효 일정/기억, 요청 ID | 생성 메시지·검사 결과·저장에 필요한 정보 |

경로 예시는 기존 `/persona`, `/memory`, `/guardrail` 접두사를 사용했다. 앞서 논의한 `/api/v1/guardrails/input`, `/api/v1/guardrails/output`을 채택하려면 라우터 접두사 변경과 호출자를 함께 맞춘다. 두 경로 체계를 이미 지원한다고 가정하지 않는다.

내부 업무 API 필드명은 3.1~3.3절의 `snake_case`를 기준으로 구체화한다. 필드 구성·인증·타임아웃·재시도·추적 ID 전달 방식은 담당자끼리 확정한다. 사용자 식별자는 인증을 처리한 서버가 넘기고, 캐릭터 핵심 설정·실제 시스템 프롬프트는 서버에서 캐릭터 ID로 조회한다. 내부 페르소나/기억 호출 결과를 앱에 그대로 공개하지 않는다.

검사 응답 예시 — FastAPI → Spring Boot 내부 JSON, 정책과 스키마 확정 전 제안:

```json
{
  "decision": "allow",
  "violation_codes": [],
  "policy_version": "draft-1",
  "request_id": "request-001"
}
```

필요한 정보를 앱용 DTO에 포함할 때는 Spring Boot가 `violationCodes`, `policyVersion`, `requestId`로 매핑한다. `decision` 값인 `allow`, `safe_response`, `regenerate`는 그대로 유지한다. HTTP 헤더 `X-Request-ID`는 JSON 키 변환과 별개다.

| 판정/상태 | 서버에서 수행할 후속 처리 | 앱에서 받는 결과 |
| --- | --- | --- |
| 입력 `allow` | 생성 진행 | 검사 완료 후 최종 답변 또는 처리 실패 |
| 출력 `allow` | 답변 저장·전달, 필요 시 TTS | 일반 `ChatMessage` |
| `safe_response` | 정책에 맞는 안전 응답 경로 실행 | 표시 가능한 최종 안전 응답 |
| 출력 `regenerate` | 최대 1회 재생성·재검사. 다시 위반하면 합의한 대체 응답 | 최종 검사된 답변 또는 대체 응답 |
| 검사 타임아웃·형식 오류 | `allow`와 분리해 오류 처리 | 합의한 오류/대체 경로. 미검사 원문은 전달하지 않음 |

입력 검사는 `allow/safe_response`, 출력 검사는 `allow/safe_response/regenerate`로 구분하는 안이다. 실제 재생성·안전 응답 실행을 누가 맡을지 메인 API와 AI 담당자가 합의해야 한다. 검사 서버가 판정만 반환하는 경우 앱에 재생성 책임을 넘기지 않는다.

권장 흐름:

```text
앱의 메시지 전송
→ 메인 API의 인증·방 권한·중복 요청·사용량 확인
→ 입력 검사
→ 최근 대화·유효 기억·캐릭터 설정으로 답변 생성
→ 출력 검사 및 필요한 재생성/대체 응답
→ 메시지 저장·사용량 반영
→ 앱에 최종 메시지 반환
→ 필요 시 최종 답변의 TTS 생성 및 상태 조회
```

사용자 메시지 저장 시점과 실패한 턴의 복구는 위 흐름과 별도로 서버 트랜잭션 정책을 정한다. 스트리밍을 채택하더라도 검사 전 생성 원문을 앱에 노출하지 않는 전송 방식을 합의한다. 현재 프론트에는 SSE/WebSocket 연결이 없다.

## 6. 오류·상태별 프론트 처리 협의

| 상황 | API 계약 제안 | 프론트 연결 시 동작 |
| --- | --- | --- |
| 인증 만료 | HTTP 401 + 식별 가능한 오류 코드 | 합의한 갱신 또는 로그인 화면 이동 |
| 권한 없음/대상 없음 | HTTP 403/404 | 다른 사용자의 데이터로 대체하지 않고 안내·화면 복귀 |
| 입력 오류 | HTTP 400/422 | 입력값을 유지하고 수정 안내 |
| 사용량 제한 | HTTP 429 또는 합의한 사용량 오류 코드 | 잔여량 갱신·입력 제한 안내 |
| 생성 실패 | HTTP 502/503 등 + 생성 실패 코드 | 실패 메시지 표시·같은 요청 ID 체계로 재시도 |
| 검사 실패 | 합의한 별도 검사 오류 코드 | 미검사 답변 표시 금지·합의한 대체 경로 |
| 음성 생성 중/실패 | `state: generating/failed` | 대기 또는 재시도 UI. 성공으로 표시하지 않음 |
| 검색 결과 없음 | HTTP 200 + 빈 `items` | 정상적인 빈 결과 안내 |

오류 코드 예시는 협의용이다. 기존 FastAPI의 `AppError`, `VALIDATION_ERROR`, `HTTP_404` 등은 [errors.py](../ai-service/app/core/errors.py)를 참고한다. 현재 앱은 주로 `Error.message`를 사용하므로 HTTP 상태·오류 코드를 화면 상태로 변환하는 공통 처리가 필요하다.

## 7. 연동 전에 먼저 확정할 사항

- [ ] 앱 Base URL, 개발용 주소, 실제 기기에서 서버에 접속할 방법
- [ ] 3.1~3.4절 네이밍 기준 반영: 앱 JSON `camelCase`, 내부 AI JSON `snake_case`, Spring Boot 변환 담당 및 예외 명시
- [ ] 중첩 DTO·배열·쿼리·multipart·푸시 데이터와 실제 직렬화 예시의 네이밍 일치
- [ ] 인증 응답 필드·토큰 저장·만료·갱신·로그아웃 정책
- [ ] 캐릭터 ID·그룹 ID·대화방 ID·메시지 ID와 프론트 타입의 매핑
- [ ] 페이지 응답 형태, 이력/검색 정렬, 검색 대상 주변 메시지 조회
- [ ] 전송 응답 형식, 같은 `clientMessageId`의 재시도·중복 처리
- [ ] LLM·TTS 처리 시간에 맞는 HTTP 타임아웃 또는 비동기 작업 규격
- [ ] FastAPI 내부 경로, 사용자 범위, 검사·생성·기억·TTS 호출 책임
- [ ] 검사 판정·실패 시 원문 차단·재생성 한도·대체 응답
- [ ] 사진 업로드·음성 URL 만료·공개 캐릭터 이미지 URL 제공 방식
- [ ] 구독 상품·스토어 증빙 검증·사용량·FCM 기기 등록과 알림 재진입
- [ ] 서버에 저장할 설정과 기기에만 둘 설정, 대화/기억 초기화의 의미

## 8. 프론트에서 우선 연결할 순서

1. 인증·프로필·캐릭터 조회: 실제 사용자와 서버 캐릭터 데이터를 화면에 표시한다.
2. 대화 이력·전송: 저장된 메시지와 생성된 최종 답변을 같은 모델로 표시한다.
3. 서버 검색·주변 이력 로딩·읽음: 재접속·검색 이동·읽지 않은 수를 맞춘다.
4. 음성·신고·검사 실패: 성공·대기·실패·안전 응답 경로를 검증한다.
5. 사진·설정·구독·푸시·채널 콘텐츠: 담당자별 확정 계약을 추가 연결한다.

현재 타입 원본: [사용자](src/types/user.ts), [캐릭터](src/types/character.ts), [대화](src/types/chat.ts), [방 설정](src/types/chatRoomSettings.ts), [구독](src/types/subscription.ts), [신고](src/types/report.ts). 앱 API DTO와 화면 모델이 다르면 `src/services/`의 HTTP 구현에서 정리한다. FastAPI 내부 `snake_case`와 앱 API `camelCase` 사이의 변환은 Spring Boot가 담당하며, React Native 화면에는 `camelCase` 모델을 전달한다.
