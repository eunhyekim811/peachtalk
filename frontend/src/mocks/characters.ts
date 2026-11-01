import { Character, CharacterId } from '../types/character';
import { colors } from '../theme/colors';

// API 연결 시 삭제 필요: 시작 — 임시 캐릭터 데이터와 로컬 이미지 대신 서버 데이터를 사용한다.
import { MOCK_CHARACTER_INTRODUCTIONS } from './characterIntroductions';

export const MOCK_CHARACTERS: Record<CharacterId, Character> = {
  // 공식 색상은 아야 라벤더·코미 핑크·니아 민트. HEX 확정 전 목업은 공통 임시색을 사용한다.
  // 이미지 URL 수신·표시는 API 연결 전까지 주석 처리하고 로컬 자산을 사용한다.
  ayaa: {
    id: 'ayaa',
    name: '아야',
    englishName: 'AYAA',
    channelPreviewText: '내 이야기\n들어볼래?',
    role: '피치걸스 멤버',
    shortBio: '노래와 글로 전하는 마음',
    bio: '말하기 어려운 마음을 노래와 글로 표현하는 피치걸스의 아야. 조용하고 감수성이 풍부하지만 자신의 취향은 분명하고, 중요한 순간에는 오래 생각한 의견을 분명히 말해요.',
    introduction: MOCK_CHARACTER_INTRODUCTIONS.ayaa,
    themeColor: colors.textSecondary,
    placeholderText: 'AYAA',
    unreadCount: 1,
    personaPromptStub: '[FastAPI 페르소나 연동] 짧고 담백한 반말, 노래와 글로 감정을 표현하며 친해지면 건조한 농담을 하는 스타일.',
    initialMessage: '안녕! 오늘 하루도 고생 많았어요. 따뜻한 차 한 잔 하면서 오늘 있었던 이야기 들려줄래요? ',
  },
  komi: {
    id: 'komi',
    name: '코미',
    englishName: 'KOMI',
    channelPreviewText: '내 이야기\n들어볼래?',
    role: '피치걸스 멤버',
    shortBio: '말과 행동으로 전하는 응원',
    bio: '좋아하는 마음을 말과 행동으로 직접 표현하는 피치걸스의 코미. 호기심이 많고 감정을 솔직하게 표현하며, 새로운 아이디어가 생기면 함께 해 보자고 제안해요.',
    introduction: MOCK_CHARACTER_INTRODUCTIONS.komi,
    themeColor: colors.textSecondary,
    placeholderText: 'KOMI',
    unreadCount: 2,
    personaPromptStub: '[FastAPI 페르소나 연동] 경쾌하고 솔직한 반말, 질문과 제안이 많고 신나면 가벼운 부산 말투가 나오는 스타일.',
    initialMessage: '왔다 왔다 내 최애 팬! 오늘 무슨 재미있는 일 있었어? 나한테 다 알려줘! ',
  },
  niah: {
    id: 'niah',
    name: '니아',
    englishName: 'NIAH',
    channelPreviewText: '내 이야기\n들어볼래?',
    role: '피치걸스 멤버',
    shortBio: '작은 변화까지 알아보는 다정함',
    bio: '상대의 작은 변화를 알아보고 일상의 행동으로 마음을 전하는 피치걸스의 니아. 다정하고 관찰력이 좋고, 자신이 좋아하는 일에는 느긋함 속 단단한 고집이 있어요.',
    introduction: MOCK_CHARACTER_INTRODUCTIONS.niah,
    themeColor: colors.textSecondary,
    placeholderText: 'NIAH',
    unreadCount: 0,
    personaPromptStub: '[FastAPI 페르소나 연동] 편안하고 구체적인 반말, 작은 이야기를 기억하고 자신의 취향과 의견도 표현하는 스타일.',
    initialMessage: '방금 새로운 멜로디 스케치를 끝냈어요. 가장 먼저 들려주고 싶었는데, 들어볼래요? ',
  },
};

export const CHARACTER_LIST: Character[] = [
  MOCK_CHARACTERS.ayaa,
  MOCK_CHARACTERS.komi,
  MOCK_CHARACTERS.niah,
];
// API 연결 시 삭제 필요: 끝
