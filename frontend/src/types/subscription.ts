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
