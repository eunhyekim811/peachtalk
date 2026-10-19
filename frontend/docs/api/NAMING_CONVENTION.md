# 피치톡 네이밍 컨벤션

작성 기준: 2026-10-19, React Native + TypeScript + Expo 기반 Android/iOS 모바일 목업.

이 문서는 연동 협의 초안이다. 팀 전체 합의·서버 구현·Jira 완료 상태를 의미하지 않는다.

[API 목록](API_CONTRACT.md) · [상세 연동 가이드](API_INTEGRATION_GUIDE.md)

기존 React Native 타입은 유지하고 신규 서버 계약과 변환 계층에 아래 기준을 적용한다. 문서 작성만으로 DTO 직렬화·HTTP 변환이 구현되지는 않는다.

## 1. 계층별 네이밍 규칙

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

## 2. 필드명·값 표기 세부 기준

- 약어는 단어처럼 표기한다. `characterId`, `messageIds`, `voiceUrl`, `avatarImageUri`, `apiBaseUrl`을 사용하고 `characterID`, `voiceURL`처럼 혼용하지 않는다.
- 시각은 `createdAt`, `updatedAt`, `expiresAt`, 개수는 `unreadCount`, 시간 길이는 `timeoutMs`, `audioDurationSec`처럼 의미와 단위를 드러낸다. 생일 `birthday`는 시각이 아닌 날짜다. 기존 `remainingQuota` 등 정의된 필드명은 유지한다.
- Boolean은 의미에 맞게 `isAuthenticated`, `nicknameEnabled`, `hidden`처럼 이름을 붙인다. 기존 필드에 일괄적으로 `is`를 추가하지 않는다.
- **키의 케이스와 값의 케이스는 별개다.** `decision: "safe_response"`, `voiceState: "ready"`, `reason: "PERSONA_MISMATCH"`, `membershipTier: "FREE"`, `type: "CHAT_MESSAGE"`는 각각 정의된 값을 그대로 사용한다.
- 오류 코드와 신고 사유 코드는 `UPPER_SNAKE_CASE`를 사용한다. AI 업무 오류는 기존 공통 오류 규칙대로 `GUARDRAIL_`, `PERSONA_`, `MEMORY_` 등의 모듈 접두사를 붙인다. `VALIDATION_ERROR`, `HTTP_404` 같은 공통 코드는 유지한다.
- `text`, ID 값, URL·서명 쿼리, 토큰, 사용자 입력, 파일 URI의 문자열 내용을 대소문자 변환하지 않는다. `safe_response`를 `safeResponse`로 바꾸지 않는다.
- 이름만 같게 맞추는 것과 데이터 의미를 맞추는 것을 구분한다. `voiceUrl`과 음성 응답의 `url`, 앱의 `token`과 서버의 `accessToken`은 DTO에서 명시적으로 매핑한다.

## 3. 통신 경계와 변환 책임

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

## 4. React Native 모바일 앱 적용 기준

- 화면 식별자는 React Navigation의 `ChatRoom`, `CharacterProfile`, `MainTabs`처럼 `PascalCase`, 전달 params는 `{ characterId, messageId }`처럼 `camelCase`로 표기한다. 현재 `ChatRoom` params는 `characterId`만 있으며 검색·알림에서 `messageId`를 넘기는 기능은 타입과 이동 처리를 함께 확장해야 한다.
- REST API 경로와 React Navigation 화면 이름은 따로 관리한다. `/chats/.../messages` 응답을 받은 뒤 앱에서 `ChatRoom`으로 이동한다. 알림 데이터 키도 `characterId`, `messageId`를 사용한다.
- Native 이벤트 Props는 `onPress`, `onChangeText`, 스타일 객체 키는 `backgroundColor`, `paddingHorizontal` 등 React Native의 이름을 따른다. HTML 이벤트나 CSS 클래스 이름을 API 필드 규칙으로 사용하지 않는다.
- 기기 등록의 `platform` 값은 모바일 기준 `ios` 또는 `android`로 정한다. Expo 웹 미리보기는 주 대상이 아니며 `web` 기기 등록을 자동으로 가정하지 않는다. 실제 푸시 토큰과 로그인 토큰은 의미가 다르므로 각 DTO에서 구분한다.
- Expo의 클라이언트 공개 환경변수는 `EXPO_PUBLIC_API_BASE_URL`처럼 `EXPO_PUBLIC_` 접두사를 사용한다. 이 값은 앱에 포함되므로 GMS 키·서버 비밀키·DB 비밀번호를 담지 않는다. `API_CONFIG.baseUrl`로 읽는 현재 구조를 유지한다.
- `avatarImageUri`, `backgroundImageUri`는 React Native의 로컬 URI도 포함하는 기존 이름이다. 앱 필드를 일괄 `Url`로 바꾸지 않고, 서버로 보낼 때 업로드된 HTTPS URL인지 확인해 매핑한다.
