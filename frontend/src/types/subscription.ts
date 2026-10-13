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
