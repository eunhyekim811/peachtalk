export type CharacterId = string;

export interface CharacterIntroductionSection {
  id: string;
  title: string;
  paragraphs: string[];
  facts: { label: string; value: string }[];
  tags?: string[];
}

export interface CharacterIntroduction {
  headline: string;
  tags: string[];
  quote?: string;
  description?: string;
  details: { label: string; value: string }[];
  sections?: CharacterIntroductionSection[];
}

export interface Character {
  id: CharacterId;
  name: string;                // 한국어 이름: 아야, 코미, 니아
  englishName: string;         // AYAA, KOMI, NIAH
  role: string;                // 리더/메인보컬 등
  shortBio: string;            // 목록에 표시할 짧은 소개 (1줄)
  bio: string;                 // 프로필 상세 소개
  introduction?: CharacterIntroduction; // 소개 페이지의 문구·태그·상세 항목
  themeColor: string;          // 캐릭터 대표 색상
  // API 연결 시 복원: 서버에서 받은 이미지 URL을 사용한다.
  // profileImageUrl: string;
  // miniImageUrl?: string;
  placeholderText: string;     // 이미지 부재 시 표시할 약칭
  unreadCount: number;         // 읽지 않은 메시지 수
  personaPromptStub: string;   // [FastAPI/LLM 연동용] 캐릭터 페르소나 및 세계관 프롬프트 자리
  initialMessage: string;      // 대화 시작 시 첫 환영 메시지
  channelPreviewText?: string; // 프로필의 미니 캐릭터 말풍선에 표시할 채널 안내
}
