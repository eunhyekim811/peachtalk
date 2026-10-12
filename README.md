# PeachTalk

Expo SDK 57, React Native, TypeScript 기반 Android 우선 팬채팅 앱 뼈대입니다. 아야·코미·니아의 화면과 mock 데이터가 포함되어 있습니다. 인증, 채팅, 신고, 결제, 음성, 알림은 실제 서버와 연결되지 않았습니다.

## 시작하기

Node.js 22.13 이상과 npm을 준비합니다. 이 저장소의 잠금 파일은 `package-lock.json`입니다. Windows PowerShell에서 `npm.ps1` 실행이 차단되면 `npm.cmd`를 사용하세요.

```powershell
npm.cmd ci
npm.cmd run typecheck
npm.cmd run doctor
npm.cmd run start
```

Android 휴대폰의 Expo Go에서 개발 서버 QR 코드를 열거나, Android SDK와 실행 중인 에뮬레이터가 있다면 `npm.cmd run android`를 실행합니다. SDK 57에 맞는 Expo Go가 필요합니다. 휴대폰과 개발 PC가 같은 네트워크에 있어야 LAN 연결이 됩니다.

현재 코드에는 개발 빌드가 필요한 별도 FCM·인앱 결제 모듈이 없습니다. 향후 해당 기능을 추가하면 사용 라이브러리에 맞춰 개발 빌드와 실제 기기 테스트를 따로 진행해야 합니다.

## 화면 연결

- 처음에는 mock 로그인 상태로 캐릭터 탭이 열립니다.
- 캐릭터 카드 → 프로필 → 채팅방
- 하단 탭: 캐릭터, 채팅, 구독, 더보기
- 더보기 → 설정; 설정에서 로그아웃하면 로그인 화면으로 이동합니다.
- 화면 이동은 `src/navigation/AppNavigator.tsx`의 React Navigation 스택·탭이 관리합니다. 기존 화면은 `src/navigation/NavigationContext.tsx`의 얇은 이동 함수를 사용합니다.

## 폴더

| 위치 | 책임 |
| --- | --- |
| `src/screens` | 화면 |
| `src/components` | 공통 UI |
| `src/navigation` | 스택, 탭, 이동 함수 |
| `src/state` | 앱 전역 mock 상태 |
| `src/types` | 데이터·경로 타입 |
| `src/services` | mock 서비스와 향후 API 교체 지점 |
| `src/mocks` | 캐릭터·대화·사용자 예시 데이터 |
| `src/theme` | 색상·간격·글자 크기 |
| `assets` | 앱 아이콘·스플래시 이미지 |

## API 연결 준비

`src/services/apiConfig.ts`에 공개 API 주소와 mock 모드가 모여 있습니다. 예시는 `.env.example`을 참고합니다. `EXPO_PUBLIC_*` 값은 앱에 포함되므로 비밀 키를 넣으면 안 됩니다. 현재 서비스의 실제 HTTP 호출은 구현되지 않았고 `useMock`만 바꾸면 연결되는 상태가 아닙니다.

향후 앱은 HTTPS → nginx → Spring Boot API로 연결하고, LLM·TTS는 Spring Boot가 서버 내부의 FastAPI 서비스와 통신하도록 구성합니다. 실기기의 `localhost`는 개발 PC가 아니므로 LAN 또는 배포 HTTPS 주소를 사용해야 합니다.

## 확인 범위

`npm.cmd run typecheck`, `npm.cmd run doctor`, `npx.cmd expo export --platform android`로 코드·설정·Android JS 번들을 검사할 수 있습니다. 실제 Android 화면과 터치 흐름은 휴대폰 또는 에뮬레이터에서 확인해야 합니다.
