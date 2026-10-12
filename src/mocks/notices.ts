export interface NoticeItem {
  id: string;
  title: string;
  date: string;
  content: string;
  important?: boolean;
}

export interface FaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
}

export const MOCK_NOTICES: NoticeItem[] = [
  {
    id: 'notice-1',
    title: '[안내] 피치톡(PeachTalk) 베타 1.0 오픈 및 환영 인사',
    date: '2026.10.12',
    content: '피치파이브 피치걸스(아야, 코미, 니아)와 팬 여러분의 특별한 소통 공간, 피치톡에 오신 것을 환영합니다! 1:1 팬채팅과 음성 메시지를 통해 피치걸스와 매일 특별한 순간을 만들어보세요.',
    important: true,
  },
  {
    id: 'notice-2',
    title: '[소식] 피치걸스 1st 미니앨범 무대 의상 포토 슬롯 준비 안내',
    date: '2026.10.10',
    content: '캐릭터 프로필에서 기본 의상과 무대 의상 슬롯을 확인하실 수 있습니다. 고화질 의상 팩은 순차적으로 업데이트될 예정입니다.',
  },
  {
    id: 'notice-3',
    title: '[점검] 정기 서버 최적화 점검 완료 안내',
    date: '2026.10.05',
    content: '대화 응답 속도 및 음성 변환 처리 개선을 위한 서버 최적화 작업이 안정적으로 완료되었습니다.',
  },
];

export const MOCK_FAQS: FaqItem[] = [
  {
    id: 'faq-1',
    category: '대화',
    question: '피치걸스와의 대화는 어떻게 진행되나요?',
    answer: '캐릭터 탭에서 아야, 코미, 니아 중 대화하고 싶은 멤버를 선택해 메시지를 보내면, 각 멤버의 고유한 성격과 목소리로 실시간 답변을 받으실 수 있습니다.',
  },
  {
    id: 'faq-2',
    category: '음성',
    question: '음성 메시지는 어떻게 듣나요?',
    answer: 'AI 멤버가 보낸 메시지에 표시되는 [음성 듣기] 버튼을 누르면 멤버의 목소리로 합성된 오디오를 들으실 수 있습니다. (현재 스켈레톤 환경에서는 준비 상태 UI를 지원합니다)',
  },
  {
    id: 'faq-3',
    category: '신고',
    question: '부적절한 메시지를 받았을 때는 어떻게 하나요?',
    answer: '해당 메시지를 길게 누른 뒤 [메시지 신고] 메뉴를 선택하시면 욕설/비매너/설정 불일치 등의 사유로 즉시 신고하실 수 있습니다.',
  },
  {
    id: 'faq-4',
    category: '계정',
    question: '프로필 대화명 변경은 어디서 하나요?',
    answer: '더보기 탭 또는 설정 메뉴의 [프로필 관리]에서 언제든지 대화명과 상태메시지를 변경하실 수 있습니다.',
  },
];
