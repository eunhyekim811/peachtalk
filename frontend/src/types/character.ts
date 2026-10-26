export type CharacterId = 'ayaa' | 'komi' | 'niah';

export type OutfitType = 'profile' | 'default' | 'stage';

export interface CharacterOutfitSlots {
  profile?: string | null;      // 프로필 이미지 URL 또는 로컬 식별자
  defaultOutfit?: string | null; // 기본 의상 이미지
  stageOutfit?: string | null;   // 무대 의상 이미지
}

export interface Character {
  id: CharacterId;
  name: string;                // 한국어 이름: 아야, 코미, 니아
  englishName: string;         // AYAA, KOMI, NIAH
  role: string;                // 리더/메인보컬 등
  shortBio: string;            // 목록에 표시할 짧은 소개 (1줄)
  bio: string;                 // 프로필 상세 소개
  themeColor: string;          // 캐릭터 대표 색상
  avatarBg: string;            // 아바타 배경색
  placeholderText: string;     // 이미지 부재 시 표시할 약칭
  outfits: CharacterOutfitSlots;
  voiceSampleUrl?: string;     // 추후 S3 TTS mp3 연동용 슬롯
  unreadCount: number;         // 읽지 않은 메시지 수
  personaPromptStub: string;   // [FastAPI/LLM 연동용] 캐릭터 페르소나 및 세계관 프롬프트 자리
  initialMessage: string;      // 대화 시작 시 첫 환영 메시지
  channelPreviewText?: string; // 프로필의 미니 캐릭터 말풍선에 표시할 채널 안내
}
