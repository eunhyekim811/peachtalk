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

export interface PaymentHistoryItem {
  id: string;
  date: string;
  planName: string;
  amount: string;
  status: 'COMPLETED' | 'CANCELLED' | 'REFUNDED';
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
