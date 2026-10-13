## 설치·실행

Node.js 22.13 이상이 필요합니다. 프로젝트 폴더에서 실행하세요.

```bash
npm.cmd ci
```

PC와 휴대폰이 같은 Wi-Fi일 때:

```bash
npm.cmd run start
```

다른 Wi-Fi일 때:

```bash
npx.cmd expo start --tunnel
```

휴대폰의 Expo Go로 터미널에 표시된 QR 코드를 스캔하세요. Android 에뮬레이터를 사용할 때는 `npm.cmd run android`를 실행합니다.

## 사용 기술

| 영역 | 기술 |
| --- | --- |
| 모바일 앱 | Expo SDK 57, React Native 0.86, React 19, TypeScript |
| 화면 이동 | React Navigation 7 (Stack, Bottom Tabs) |
| 상태·데이터 | React Context, 로컬 mock 서비스 |
| UI | lucide-react-native, react-native-svg, react-native-safe-area-context |
| 개발·접속 | Node.js, npm, Metro, Expo Go, @expo/ngrok |

현재 인증·채팅·결제·음성·알림은 mock 화면과 데이터로 동작하며 실제 서버와 연결되지 않았습니다.
