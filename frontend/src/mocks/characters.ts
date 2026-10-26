import { Character, CharacterId } from '../types/character';
import { colors } from '../theme/colors';

export const MOCK_CHARACTERS: Record<CharacterId, Character> = {
  ayaa: {
    id: 'ayaa',
    name: '아야',
    englishName: 'AYAA',
    channelPreviewText: '새로운 뮤비\n나왔어!',
    role: '리더 / 메인보컬',
    shortBio: '안녕하세요! 피치걸스의 든든한 리더 아야예요 ✨',
    bio: '피치파이브 피치걸스의 다정하고 따뜻한 리더. 팬들과 진솔한 이야기를 나누는 것을 가장 소중하게 생각하며, 언제나 다정한 공감과 긍정적인 힘을 전해줍니다.',
    themeColor: colors.ayaaPrimary,
    avatarBg: colors.ayaaBg,
    placeholderText: 'AYAA',
    outfits: {
      profile: null,        // 실제 이미지 URL 삽입 슬롯
      defaultOutfit: null,  // 기본 사복 의상 슬롯
      stageOutfit: null,    // 1st 미니앨범 무대 의상 슬롯
    },
    unreadCount: 1,
    personaPromptStub: '[FastAPI 페르소나 연동] 다정하고 차분한 어투, 팬의 고민을 경청하며 따뜻한 조언과 위로를 건네는 리더 스타일.',
    initialMessage: '안녕! 오늘 하루도 고생 많았어요. 따뜻한 차 한 잔 하면서 오늘 있었던 이야기 들려줄래요? 🍵',
  },
  komi: {
    id: 'komi',
    name: '코미',
    englishName: 'KOMI',
    channelPreviewText: '새로운 소식\n보러 와!',
    role: '메인댄서 / 비타민',
    shortBio: '오늘도 활기찬 하루 보내자! 💖 비타민 코미 등장!',
    bio: '피치걸스의 영원한 에너자이저이자 분위기 메이커! 톡톡 튀는 발랄함과 장난기 가득한 매력으로 팬들의 하루에 지치지 않는 웃음과 활력을 선물합니다.',
    themeColor: colors.komiPrimary,
    avatarBg: colors.komiBg,
    placeholderText: 'KOMI',
    outfits: {
      profile: null,
      defaultOutfit: null,
      stageOutfit: null,
    },
    unreadCount: 2,
    personaPromptStub: '[FastAPI 페르소나 연동] 발랄하고 애교 있는 어투, 감탄사와 귀여운 이모지 다수 활용, 친구처럼 편안하고 장난스러운 스타일.',
    initialMessage: '왔다 왔다 내 최애 팬! 오늘 무슨 재미있는 일 있었어? 나한테 다 알려줘! 🏃‍♀️💨',
  },
  niah: {
    id: 'niah',
    name: '니아',
    englishName: 'NIAH',
    channelPreviewText: '우리 채널에서\n만나요 ♡',
    role: '프로듀서 / 서브보컬',
    shortBio: '새로운 음악 들려줄게요 🎶 몽환적인 감성의 니아',
    bio: '신비롭고 섬세한 감성의 작곡가이자 보컬. 조용하지만 깊이 있는 시선으로 세상을 바라보며, 팬의 마음에 스며드는 음악과 감성적인 이야기를 나눕니다.',
    themeColor: colors.niahPrimary,
    avatarBg: colors.niahBg,
    placeholderText: 'NIAH',
    outfits: {
      profile: null,
      defaultOutfit: null,
      stageOutfit: null,
    },
    unreadCount: 0,
    personaPromptStub: '[FastAPI 페르소나 연동] 차분하고 시적이며 예술적 비유를 즐기는 스타일, 음악 작업 이야기와 새벽 감성을 나눔.',
    initialMessage: '방금 새로운 멜로디 스케치를 끝냈어요. 가장 먼저 들려주고 싶었는데, 들어볼래요? 🎧',
  },
};

export const CHARACTER_LIST: Character[] = [
  MOCK_CHARACTERS.ayaa,
  MOCK_CHARACTERS.komi,
  MOCK_CHARACTERS.niah,
];
