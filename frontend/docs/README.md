## 설치·실행

Node.js 22.13 이상이 필요합니다. 아래 명령어는 `frontend` 폴더에서 실행하세요.

```bash
npm.cmd ci
```

PC와 휴대폰이 같은 Wi-Fi일 때:

```bash
npm.cmd run start
```

다른 Wi-Fi일 때 Expo 터널로 접속을 시도하려면:

```bash
npx.cmd expo start --tunnel
```

`Cannot read properties of undefined (reading 'body')` 오류가 나오면, Git Bash에서 로컬 터널 설정을 백업하고 다시 실행하세요.

```bash
mv .expo/settings.json .expo/settings.json.bak
npx.cmd expo start --tunnel
```

`.expo/settings.json`이 없으면 `mv` 명령은 건너뛰세요. 같은 오류가 계속되면 Expo의 ngrok 터널 연결 자체가 실패한 것이므로 `npm.cmd ci`를 반복해도 해결되지 않습니다.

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

## API 연동 문서

| 문서 | 내용 |
| --- | --- |
| [API_CONTRACT.md](docs/api/API_CONTRACT.md) | 호출 구조, 앱 API 목록, 대표 요청·응답, 합의할 사항 |
| [NAMING_CONVENTION.md](docs/api/NAMING_CONVENTION.md) | React Native 코드·API 필드 네이밍과 스택 간 변환 책임 |
| [API_INTEGRATION_GUIDE.md](docs/api/API_INTEGRATION_GUIDE.md) | 목업과 실제 연동의 차이, 상세 필드·예시, FastAPI 내부 흐름·오류 처리 |

## 목업 스타일 확인 (S15P31C109-35)

`docs/mockup 수정/`의 참고 이미지를 기준으로 크림 핑크 배경, 네이비 본문, 핑크 버튼·배지를 적용했습니다. 공통 색상은 `src/theme/colors.ts`에서 관리합니다.

배경·버튼·글자 색상 코드, 간격과 화면별 예외는 [목업 기본 스타일 규칙](docs/MOCKUP_STYLE_GUIDE.md)을 참고하세요.

- 하단 메뉴: 캐릭터·채팅·더보기 3개 탭
- 그룹 화면: 각 캐릭터 프로필의 **채널 바로가기**에서 피치걸스 공식 채널로 진입하며 하단 메뉴를 유지
- 캐릭터 상세: 미니 캐릭터·말풍선은 해당 캐릭터의 개별 채널로, 하단 **채널 바로가기**는 피치걸스 공식 채널로, **1:1 대화하기**는 해당 캐릭터 채팅으로 연결
- 채팅: 밝은 말풍선·핑크 사용자 말풍선, 음성 버튼, 남은 메시지 안내
- 채팅방 더보기는 오른쪽 상단 팝업으로 표시하며, **시네마 버전으로 전환 / 채팅 버전으로 전환**으로 같은 대화를 두 방식으로 볼 수 있음
- 더보기 왼쪽의 돋보기로 현재 대화방 메시지를 검색. 검색 결과를 누르면 채팅 버전의 해당 메시지로 이동하고 강조 표시하며, 시네마 버전에서도 같은 검색을 사용
- 시네마 버전: 큰 캐릭터 이미지, 하단 대사 카드·음성 버튼·이전/다음 대사, 공통 메시지 입력창 제공. 상단 **이전 대화**를 누르면 채팅 버전으로 돌아감
- 채팅방 설정에서 선택한 배경색·사진과 사용자 프로필 사진은 그대로 사용

변경 후 `npm.cmd run typecheck`로 타입을 검사하세요. Expo Go에서는 캐릭터 목록 → 프로필 → 피치걸스 공식 채널 → 멤버 목록 왕복, 프로필 → 1:1 대화 → 메시지 전송 → 뒤로가기, 3개 탭 전환을 확인합니다. 작은 화면과 키보드가 열린 상태에서 입력창·버튼·긴 문장이 잘리지 않는지도 확인하세요.
