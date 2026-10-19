import { UserProfile } from '../types/user';
import { SubscriptionPlan, PaymentHistoryItem } from '../types/subscription';
import { colors } from '../theme/colors';

export const DEFAULT_USER_PROFILE: UserProfile = {
  id: 'usr-default-001',
  name: 'USER',
  email: 'user@example.com',
  statusMessage: '피치걸스 1호 팬 🍑',
  birthday: '',
  avatarPlaceholderColor: colors.avatarPlaceholder,
  avatarBgColor: colors.backgroundTertiary,
  membershipTier: 'PRO',
  joinedAt: '2026-10-01',
};

export const MOCK_SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'FREE',
    name: 'Free 플랜',
    priceText: '무료',
    policyNotice: '정책 확정 예정',
    benefits: [
      '피치걸스 1명 선택 대화',
      '하루 10회 텍스트 대화',
      '기본 캐릭터 프로필 열람',
    ],
    isCurrent: false,
  },
  {
    id: 'PRO',
    name: 'Peach Pro',
    badge: '인기',
    priceText: '월 4,900원 (예정)',
    policyNotice: '정책 확정 예정 (인앱 결제 연동 준비 중)',
    benefits: [
      '아야, 코미, 니아 3명 모두 대화',
      '무제한 텍스트 대화',
      '캐릭터 음성 메시지 듣기 지원',
      '고화질 무대 의상 포토카드 언락',
    ],
    isCurrent: true,
  },
  {
    id: 'MAX',
    name: 'Peach Max VIP',
    badge: 'VIP',
    priceText: '월 9,900원 (예정)',
    policyNotice: '정책 확정 예정 (인앱 결제 연동 준비 중)',
    benefits: [
      'Pro 플랜의 모든 혜택 포함',
      '캐릭터 선제 발화 푸시 알림 (아침/저녁)',
      '스튜디오 고음질 TTS 음성 생성 무제한',
      '장기 기억(pgvector) 기반 맞춤 대화',
      'VIP 전용 미공개 포토 슬롯 제공',
    ],
    isCurrent: false,
  },
];

export const MOCK_PAYMENT_HISTORY: PaymentHistoryItem[] = [
  {
    id: 'pay-20261011-01',
    date: '2026.10.11',
    planName: 'Peach Pro 정기 구독 (1개월)',
    amount: '4,900원',
    status: 'COMPLETED',
  },
  {
    id: 'pay-20260911-02',
    date: '2026.09.11',
    planName: 'Peach Pro 정기 구독 (1개월)',
    amount: '4,900원',
    status: 'COMPLETED',
  },
];
