export type PlanTier = 'FREE' | 'PRO' | 'MAX';

export interface SubscriptionPlan {
  id: PlanTier;
  name: string;
  badge?: string;
  priceText: string;
  policyNotice: string;        // '정책 확정 예정'
  benefits: string[];
  isCurrent?: boolean;
}

// GET /payments의 결제 한 건 (S15P31C109-291, 서버 PAY-2). 승인된 결제만 온다
export interface PaymentHistoryItem {
  paymentId: string;
  orderName: string;           // 예: 피치톡 Pro 1개월
  planCode: PlanTier;
  amount: number;              // 원
  type: 'FIRST' | 'RENEWAL';   // 첫 결제 / 자동 갱신 결제
  approvedAt: string;          // 승인 시각 (+09:00)
  // 결제할 때 쓴 카드. 카드를 지워도 남는다. 카드 정보가 없으면 null, 한쪽 값만 없을 수도 있다
  card: { company: string | null; maskedNumber: string | null } | null;
}

export interface PaymentHistoryPage {
  items: PaymentHistoryItem[];
  page: number;
  hasNext: boolean;
}

export interface SavedCard {
  cardId: string;
  company: string;
  maskedNumber: string;
  inUse: boolean;
}
export interface MySubscription {
  planCode: PlanTier;
  status: 'ACTIVE' | 'CANCEL_SCHEDULED' | null;
  startedAt: string | null;
  expiresAt: string | null;
  autoRenew: boolean;
  nextBillingAt: string | null;
  card: Omit<SavedCard, 'inUse'> | null;
  // 갱신 대기 중 (S15P31C109-299). 기간이 끝났는데 갱신 결제가 아직 반영되지 않았다. 이때 expiresAt은 방금 끝난 기간의 끝
  renewalPending: boolean;
}
// 오늘 사용량 (GET /subscriptions/me/usage, 서버 SUB-3·S15P31C109-222)
// chat: 하루 채팅 한도. 지금 플랜에 채팅 한도가 없으면(기능 미제공) null → 0회로 본다
export interface TodayUsage {
  planCode: PlanTier;
  resetsAt: string;            // 다음 날 0시 (+09:00). 이 시각부터 사용량이 0에서 다시 시작
  chat: { limit: number; used: number; remaining: number } | null;
}
export interface PaymentOrder {
  orderId: string;
  orderName: string;
  planCode: PlanTier;
  amount: number;
  customerKey: string;
}
export type StartSubscription = { orderId: string } & (
  { cardId: string; customerKey?: never; authKey?: never }
  | { customerKey: string; authKey: string; cardId?: never }
);
