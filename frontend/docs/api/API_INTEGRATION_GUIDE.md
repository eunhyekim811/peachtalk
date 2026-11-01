# 피치톡 React Native 상세 연동 가이드

작성 기준: 2026-10-19, React Native + TypeScript + Expo 기반 Android/iOS 모바일 목업.

검색·주변 대화·이력 규격 갱신: 2026-11-02, 사용자 제공 backend `dev` 명세 (`S15P31C109-129`) 기준.

이 문서는 연동 협의 초안이며, 3.3의 검색·주변 대화·이력 API는 위 backend 명세를 반영했다. 문서 반영은 프론트 연동·서버 실행 검증·Jira 완료 상태를 의미하지 않는다. 그 외 API는 [API 목록](API_CONTRACT.md)의 근거를 따른다.

[API 목록](API_CONTRACT.md) · [네이밍 컨벤션](NAMING_CONVENTION.md)

API 메서드·경로는 API 목록에서 관리한다. 이 문서는 구현 담당자가 확인할 현재 동작, 상세 필드·예시, 서버 내부 처리와 오류 대응을 다룬다.

## 1. 담당 범위와 호출 책임

[현재 아키텍처](../../../docs/architecture/architecture_latest.md)와 [프론트 API 설정](../../src/services/apiConfig.ts)을 기준으로 한다.

| 담당 영역 | 연결할 기능 | 역할 기준 |
| --- | --- | --- |
| 앱 공통 | 서비스 어댑터, 화면 상태, 오류·로딩·검색 위치 표시 | 우희연 및 각 화면 담당자 |
| Spring Boot | 회원·인증, 대화 저장·검색, 구독·결제, 신고, 앱용 응답 조합 | 오양호·김은혜 |
| 페르소나·TTS | 캐릭터 답변 생성, 음성 생성 | 김신정 |
| 장기기억 | 기억 추출·조회·검색·정정·삭제 | 윤성용 |
| 가드레일 | 사용자 입력·생성 답변 안전 검사 | 우희연 |
| 선제발화 | 생성·검사·저장·발송·앱 재진입 연결 | 기능별 공동 협의 |
| 인프라 | nginx, 내부 서버 주소, 배포 환경변수 | 김채원 |

역할의 원본은 [팀 문서](../../../docs/team.md)다. 상세 이슈 담당은 Jira에서 확인한다.

앱의 기본 연결 대상은 **Spring Boot**다. FastAPI의 모델 키·내부 프롬프트·DB 접속 정보를 앱으로 전달하지 않는다. 개발 중 앱 → FastAPI 직접 연결이 필요하면 임시 경로, 사용자 식별 방식, 접근 제어, 브라우저 미리보기의 CORS 설정을 별도로 합의한다. 이 문서 작성으로 직접 연결을 추가하지는 않았다.

## 2. 현재 목업과 실제 연동의 차이

- 캐릭터 서비스는 `AppCharacterService`다. `API_CONFIG.useMock=false`이면 `GET /characters`를 호출하고 응답 배열·필드·HEX·중복 ID를 검사하며 `timeoutMs`로 요청을 중단한다. 실패 시 목업으로 대체하지 않고 재시도 화면을 표시한다. 이미지 URL 수신·검증·표시는 API 연결 전까지 주석 처리했으며 현재는 로컬 대표·미니 이미지를 사용한다.
- `API_CONFIG.useMock` 기본값은 `true`다. 캐릭터 이외 서비스의 HTTP 예시는 주석이므로 **`false`만으로 앱 전체가 연동되지는 않는다.**
- 기본 로그인 상태가 `true`이며 더미 사용자를 사용한다. 실제 인증 연결 시 시작 세션 조회·실패 처리를 연결해야 한다.
- 채팅·구독·신고는 메모리의 더미 상태다. 프로필과 채팅방 배경 사진 일부만 기기 저장소에 보관한다.
- 대화 검색은 현재 불러온 `messages` 배열을 필터링한다. 서버 전체 이력 검색·페이지네이션은 연결되지 않았다.
- 시네마/채팅 전환, 더보기 팝업, 대사 넘김은 동일 메시지의 표시 방식이다. 별도 AI 생성 API를 호출할 필요가 없다.
- 음성 버튼은 더미 URL과 준비 상태를 받고 안내를 표시한다. 실제 오디오 재생 구현은 별도로 연결해야 한다.

| 현재 파일 | 제공하는 연결 지점 |
| --- | --- |
| [authService.ts](../../src/services/authService.ts) | `login`, `register`, `logout`, `getCurrentUser` |
| [profileService.ts](../../src/services/profileService.ts) | `getProfile`, `updateProfile` |
| [profileImageService.ts](../../src/services/profileImageService.ts) | 기기 사진 선택·로컬 파일 복사. 업로드 API는 없음 |
| [characterService.ts](../../src/services/characterService.ts) | `getCharacters`, `getCharacterById` |
| [chatService.ts](../../src/services/chatService.ts) | `getMessages`, `sendMessage`, `retryMessage`, `requestAudioUrl`, 목업 초기화 `resetChat` |
| [subscriptionService.ts](../../src/services/subscriptionService.ts) | `getPlans`, `getPaymentHistory`, `requestSubscribe` |
| [reportService.ts](../../src/services/reportService.ts) | `reportMessage` |
| [AppContext.tsx](../../src/state/AppContext.tsx) | 읽음 처리·채팅방 설정·목록 숨김/재진입·구독 상태 |
| [ChatSearchModal.tsx](../../src/components/chat/ChatSearchModal.tsx) | 로컬 메시지 검색. 서버 검색 함수 추가 필요 |

## 3. 기능별 필드·동작 상세

### 3.1 회원·인증·프로필

[API 목록](API_CONTRACT.md#31-회원인증프로필)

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

### 3.2 캐릭터·채널

[API 목록](API_CONTRACT.md#32-캐릭터채널)

현재 개별 채널은 캐릭터 사진·소개를 재사용하므로 별도 채널 API가 필수는 아니다. 개별 게시글을 제공하기로 하면 게시글 조회 규격을 추가한다. 공식 SNS·영상은 현재 외부 링크를 여는 방식이며 YouTube·Instagram API를 직접 호출하지 않는다.

공개 캐릭터 응답에 필요한 정보:

| 필드 | 사용처·연동 시 주의 |
| --- | --- |
| `id`, `name`, `englishName`, `role` | 목록·프로필·채널·채팅 헤더 |
| `shortBio`, `bio`, `initialMessage` | 목록 소개·채널 소개·대화 안내 |
| `themeColor` | 서버가 공식 설정에 맞춰 보내는 `#RRGGBB`. 아야 라벤더·코미 핑크·니아 민트. 정확한 HEX는 서버에서 확정 |
| `profileImageUrl` | API 연결 시 사용할 대표 사진 HTTP(S) URL. 목록·채팅·프로필·채널·그룹 멤버·시네마에서 공유. 현재 수신·검증·표시 코드 주석 처리 |
| `miniImageUrl` | API 연결 시 사용할 미니 사진 HTTP(S) URL. 없으면 대표 사진 사용. 현재 타입·수신 코드 주석 처리 |
| `channelPreviewText` | 프로필의 미니 캐릭터 말풍선 |
| `unreadCount` | 현재 `Character`에 포함. 실제로는 사용자별 대화 목록/읽음 결과와 합치는 것이 적절 |

캐릭터 목록은 위 필드의 객체 배열을 직접 반환한다. 현재 활성 코드에서 `id`, `name`, `englishName`, `role`, `shortBio`, `bio`, `themeColor`는 문자열 필수다. API 연결 시 `profileImageUrl` 필수, `miniImageUrl` 선택으로 URL 수신·검증 코드를 복원한다. `initialMessage`, `channelPreviewText`, `unreadCount`는 생략 가능하다. `avatarBg`, 의상 슬롯, 음성 샘플 슬롯은 이 계약에 포함하지 않는다.

`AppContext`가 조회 결과를 공유하며 임의의 문자열 ID로 캐릭터와 채팅방 표시 설정을 생성한다. 임시 로컬 이미지 매핑에 없거나 로딩에 실패하면 공통 배경과 이름 첫 글자를 표시한다. 임시 매핑·목업에는 `API 연결 시 삭제 필요` 시작·끝 주석이 있고, 서버 이미지 URL 코드는 `API 연결 시 복원` 주석 아래 보관한다. 로그인 후 목록 로딩·실패·빈 목록에는 재시도 화면을 제공한다. `getCharacterById`는 목록 조회 결과에서 찾는 호환 함수이며 현재 화면은 이를 추가 호출하지 않는다.

현재 타입의 `personaPromptStub`는 목업 자리 표시자다. 실제 시스템 프롬프트·캐릭터 내부 지침은 공개 캐릭터 API 응답에서 제외하고 FastAPI가 서버에서 조회한다. 캐릭터·그룹 ID를 특정 IP로 고정한 서버 라우트를 만들지 않는다.

### 3.3 대화 목록·메시지·검색·음성

[API 목록](API_CONTRACT.md#33-대화-목록메시지검색음성)

검색·주변 대화·이력 API는 인증된 사용자와 서버의 `characterId`로 대화를 조회한다. 앱에서 별도 `roomId`를 보내지 않는다. `characterId`, `messageId`, 커서는 서버 숫자 ID이며 응답에서는 `"42"` 같은 문자열로 온다. 목업 ID를 실제 서버 ID로 그대로 보내지 않는다.

#### 검색·주변 대화·이력 — backend dev 명세

세 API의 Base URL은 `/api`가 포함된 `API_CONFIG.baseUrl`, 인증은 `Authorization: Bearer {accessToken}`이다. 메서드·상대 경로는 [API 목록](API_CONTRACT.md#33-대화-목록메시지검색음성)에서 관리한다.

| 조회 | 요청 파라미터 | 결과 정렬 | 다음 조회에 전달할 값 |
| --- | --- | --- | --- |
| 검색 | `q`, 선택: `cursor`, `limit` (기본 20, 최대 50) | 최신순 | 검색 응답 `nextCursor` → 같은 검색 API의 `cursor` |
| 주변 대화 | 경로의 `messageId`, 선택: `limit` (앞뒤 각각, 기본 10, 최대 50) | 오래된 순 | `previousCursor` → 이력 `cursor`, `nextCursor` → 이력 `after` |
| 최신 범위 이력 | `cursor`, `after` 모두 생략. 선택: `limit` (기본 20, 최대 50) | 오래된 순 | `nextCursor` → 이력 `cursor` |
| 더 오래된 이력 | `cursor`, 선택: `limit` | 오래된 순 | `nextCursor` → 이력 `cursor` |
| 더 최신 이력 | `after`, 선택: `limit` | 오래된 순 | `nextCursor` → 이력 `after` |

검색·이력 응답은 `{ items: ChatMessage[], nextCursor: string | null }`, 주변 대화 응답은 `{ items: ChatMessage[], previousCursor: string | null, nextCursor: string | null }`다. 커서는 숫자로 변환하거나 직접 계산하지 않고 받은 문자열을 다음 요청에 전달한다.

세 API에서 반환하는 메시지 예시:

```json
{
  "id": "100",
  "characterId": "42",
  "sender": "user",
  "text": "오늘 하루는 어땠어?",
  "createdAt": "2026-11-02T06:00:00Z",
  "status": "sent",
  "voiceState": "none"
}
```

- `sender`는 `user` 또는 `ai`다. 세 API의 모든 결과에서 `BLOCKED` 메시지는 빠진다. 앱의 임시 전송 상태 `sending/failed`와 서버 조회 결과의 `status: "sent"`를 구분한다.
- 검색은 사용자·AI 메시지 본문 부분 일치이며 영문 대소문자를 무시한다. 검색어 앞뒤 공백은 서버가 제거한다. 빈 문자열·공백만 입력하면 `400 INVALID_REQUEST`, 대화방이 없으면 정상적인 빈 `items`다.
- 주변 대화는 선택 메시지와 그 앞 `limit`개·뒤 `limit`개를 포함한다. 앞·뒤 개수를 따로 받는 파라미터는 없다. 다른 회원의 메시지·차단된 메시지·대화방이 없는 경우 `404 NOT_FOUND`다.
- 이력의 `cursor`와 `after`는 동시에 보내지 않는다. 함께 보내면 `400 INVALID_REQUEST`다. 각각 해당 ID보다 오래된 메시지·최신 메시지를 조회하며, 경계 메시지는 포함하지 않는다.
- `nextCursor: null`이면 해당 조회 방향의 끝이다. 주변 대화에서 받은 `nextCursor`로 최신 방향을 이어 조회할 때도 응답 `nextCursor`를 다음 요청의 `after`로 넘긴다. 최신 방향 커서가 `null`이 되면 최신 메시지까지 불러온 상태다.
- 오류 본문은 `{ "code": "...", "message": "..." }`다. 잘못된 검색어나 사라진 검색 대상은 정상적인 빈 결과와 구분해 안내한다.

앱의 권장 흐름:

1. `ChatSearchModal`에서 검색 API를 호출하고 최신순 `items`를 그대로 표시한다. 검색 결과 페이지의 `nextCursor`는 검색 API에만 사용한다.
2. 결과를 선택했을 때 대상 `messageId`가 이미 화면의 메시지 배열에 있으면 해당 위치로 이동한다. 없으면 주변 대화 API의 `items`로 메시지 목록을 교체한 뒤 대상 메시지로 이동한다.
3. 위로 스크롤할 때는 주변 대화의 `previousCursor`를 이력의 `cursor`로 보내고, 받은 `items`를 앞에 붙인다. 이후 이력 응답 `nextCursor`를 다음 과거 조회의 `cursor`로 보관한다.
4. 아래로 스크롤할 때는 주변 대화의 `nextCursor`를 이력의 `after`로 보내고, 받은 `items`를 뒤에 붙인다. 이후 이력 응답 `nextCursor`를 다음 최신 조회의 `after`로 보관한다.
5. 과거·최신 방향 커서를 각각 유지한다. 한쪽 페이지를 받았다는 이유로 반대 방향 커서를 덮어쓰지 않는다.

현재 `getMessages()`는 배열만 반환하고, 검색 모달은 불러온 `messages` 배열을 로컬에서 필터링한다. 서버 검색 함수·페이지 응답·주변 대화 교체·양방향 추가 로딩은 아직 연결되지 않았다. 이번 변경은 문서만 갱신한 것이다.

#### 전송·음성 등 별도 연동 시 합의할 동작

- 현재 `sendMessage()`의 반환 타입은 AI 메시지 한 개다. API 목록의 전송 응답을 채택하면 서비스에서 `aiMessage`를 반환하거나 타입을 바꾸고, 임시 사용자 메시지를 `clientMessageId`로 실제 메시지와 대응시킨다.
- 동일 사용자가 동일한 `clientMessageId`로 재시도하면 메시지 저장·AI 생성·사용량 차감이 중복되지 않도록 한다. 타임아웃 뒤 서버에서 이미 처리가 끝났을 가능성도 처리한다.
- 현재 `retryMessage()`는 실패 표시만 `sent`로 바꾼다. 실제 연동에서는 같은 `clientMessageId`로 전송을 재시도하고 서버 결과를 확인해야 한다.
- `status: sending/failed`는 현재 앱의 전송 표시 상태다. DB에 저장된 메시지의 생성 처리 상태와 그대로 동일시하지 않는다.
- 음성의 `state`는 `none/generating/ready/failed`. `ready`일 때만 재생 가능한 HTTPS URL을 반환한다. 현재 `requestAudioUrl()`의 `url`과 `ChatMessage.voiceUrl` 이름을 서비스에서 매핑한다.
- 서명 URL 만료 시 재발급 경로를 제공한다. `generating`이면 재조회 간격·최대 대기 시간을 정하고 무한 폴링하지 않는다.
- 현재 입력창의 `30회 남음`과 구독 혜택 문구는 더미 값이다. 서버 사용량과 확정 정책으로 교체한다.

### 3.4 채팅방 설정·숨김

[API 목록](API_CONTRACT.md#34-채팅방-설정숨김)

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

### 3.5 신고

[API 목록](API_CONTRACT.md#35-신고)

경로는 현재 서비스 주석에도 있다. 실제 요청은 아직 목업이다.

```json
{
  "messageId": "message-101",
  "characterId": "ayaa",
  "messageText": "신고 대상 메시지",
  "reason": "PERSONA_MISMATCH",
  "details": "소개된 설정과 다른 답변을 했어요."
}
```

`reason`: `ABUSE_HATE`, `INAPPROPRIATE`, `DANGEROUS`, `PRIVACY_LEAK`, `PERSONA_MISMATCH`, `OTHER`.

현재 성공 응답은 `{ success: true, reportId, message }`, 중복 신고는 `{ success: false, isDuplicate: true, message }`다. 서버가 중복을 HTTP 409로 표현하면 서비스에서 이 형태로 변환할지 합의한다. 서버는 사용자 권한과 저장된 메시지 원문을 조회하고, 클라이언트가 보낸 `messageText`만으로 신고 대상을 판정하지 않는다.

### 3.6 구독·결제

[API 목록](API_CONTRACT.md#36-구독결제)

현재 `requestSubscribe(planId)`는 선택한 플랜을 더미 상태에 반영한다. 실제 유료 결제는 `planId`만 보내 성공 처리하지 않고 스토어 구매 결과를 서버에서 검증한다. Android 구매 토큰·상품 ID 매핑·중복 검증·복원·취소/환불 반영 방식을 결제 담당자와 확정한다.

현재 `priceText`, 결제 내역의 `amount`, `date`는 표시용 문자열이다. 서버가 금액·통화·시각을 구조화해 주면 서비스에서 표시 문자열로 변환한다. 목업 가격·한도는 확정 정책이 아니다.

### 3.7 알림·선제발화·기기 등록

[API 목록](API_CONTRACT.md#37-알림선제발화기기-등록)

화면의 현재 설정 이름은 `pushEnabled`, `characterLeadEnabled`, `marketingEnabled`, `nightRestriction`다. 모두 화면 내부 상태이며 서버 저장은 없다. 야간 시간대와 알림 일시정지의 우선순위, OS 알림 권한과 서버 선호도의 적용 규칙을 합의한다.

선제발화 푸시 데이터 예시:

```json
{
  "type": "CHAT_MESSAGE",
  "characterId": "ayaa",
  "messageId": "message-200"
}
```

배치는 생성·검사를 통과한 메시지를 저장한 뒤 알림을 요청한다. 앱은 알림의 ID로 서버 이력을 조회하고 해당 대화로 이동한다. 미로그인·잘못된 ID·삭제된 메시지·중복 알림 처리를 연결해야 한다. 실제 FCM 수신·탭 처리 코드는 현재 연결되어 있지 않다.

### 3.8 공지·고객센터·기억 관리

[API 목록](API_CONTRACT.md#38-공지고객센터기억-관리)

문의 답변 기한과 데이터 길이 제한은 현재 목업 문구를 운영 정책으로 확정한 것이 아니다. 기억 API는 내부 DB 행 전체를 공개하지 말고, [기억 스키마](../../../ai-service/docs/memory-schema.md)를 바탕으로 사용자 표시용 DTO를 별도 합의한다. 타인의 기억 조회·수정·삭제를 허용하지 않는다.

## 4. Spring Boot → FastAPI 내부 연동

### 4.1 현재 코드에서 확인되는 라우트

다음은 [main.py](../../../ai-service/main.py)와 모듈 라우터에 선언된 경로다. 이 문서 작성 시 실제 서버 호출로 재검증한 목록은 아니다. FastAPI 서버 자체 주소를 기준으로 하며 앱 API의 `/api` 접두사를 붙이지 않는다.

| 메서드 | 현재 경로 | 코드상 기능 |
| --- | --- | --- |
| GET | `/health` | `{ status, env }` 서버 상태 |
| GET | `/health/db` | DB·pgvector·AI 스키마 상태 확인. DB가 없으면 503 |
| GET | `/persona/ping` | 페르소나 라우터 연결 확인 |
| GET | `/memory/ping` | 기억 라우터 연결 확인 |
| GET | `/guardrail/ping` | 가드레일 라우터 연결 확인 |

`ping`은 답변 생성·기억 검색·안전 검사를 수행하지 않는다.

### 4.2 업무 API 협의안 — 아래 경로는 미구현 예시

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

내부 업무 API 필드명은 [네이밍 컨벤션](NAMING_CONVENTION.md)의 `snake_case`를 기준으로 구체화한다. 필드 구성·인증·타임아웃·재시도·추적 ID 전달 방식은 담당자끼리 확정한다. 사용자 식별자는 인증을 처리한 서버가 넘기고, 캐릭터 핵심 설정·실제 시스템 프롬프트는 서버에서 캐릭터 ID로 조회한다. 내부 페르소나/기억 호출 결과를 앱에 그대로 공개하지 않는다.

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

## 5. 오류·상태별 프론트 처리 협의

오류 응답은 Spring Boot 명세에 맞춰 최상위에 `code`, `message`를 반환한다 (`S15P31C109-105`, 2026-10-20 변경).

```json
{
  "code": "HTTP_404",
  "message": "Not Found"
}
```

HTTP 서비스는 응답 본문의 `code`, `message`를 읽어 오류 상태로 매핑한다. HTTP 상태 코드도 함께 유지하며 `error.code`, `error.message`로 감싼 구조를 기대하지 않는다.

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

표의 업무별 오류 코드는 별도 협의 대상이다. FastAPI의 `AppError`, `VALIDATION_ERROR`, `HTTP_404` 등은 [errors.py](../../../ai-service/app/core/errors.py)를 참고한다. 현재 앱은 주로 JavaScript `Error.message`를 사용하므로 서버 응답의 `message`와 `code`, HTTP 상태를 앱 오류 객체와 화면 상태로 변환하는 공통 처리가 필요하다.

## 6. 프론트에서 우선 연결할 순서

1. 인증·프로필·캐릭터 조회: 실제 사용자와 서버 캐릭터 데이터를 화면에 표시한다.
2. 대화 이력·전송: 저장된 메시지와 생성된 최종 답변을 같은 모델로 표시한다.
3. 서버 검색·주변 이력 로딩·읽음: 재접속·검색 이동·읽지 않은 수를 맞춘다.
4. 음성·신고·검사 실패: 성공·대기·실패·안전 응답 경로를 검증한다.
5. 사진·설정·구독·푸시·채널 콘텐츠: 담당자별 확정 계약을 추가 연결한다.

현재 타입 원본: [사용자](../../src/types/user.ts), [캐릭터](../../src/types/character.ts), [대화](../../src/types/chat.ts), [방 설정](../../src/types/chatRoomSettings.ts), [구독](../../src/types/subscription.ts), [신고](../../src/types/report.ts). 앱 API DTO와 화면 모델이 다르면 `src/services/`의 HTTP 구현에서 정리한다. FastAPI 내부 `snake_case`와 앱 API `camelCase` 사이의 변환은 Spring Boot가 담당하며, React Native 화면에는 `camelCase` 모델을 전달한다.
