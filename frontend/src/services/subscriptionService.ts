import { SubscriptionPlan, PaymentHistoryItem, PlanTier } from '../types/subscription';
import { MOCK_SUBSCRIPTION_PLANS, MOCK_PAYMENT_HISTORY } from '../mocks/user';
import { API_CONFIG } from './apiConfig';

export interface SubscriptionService {
  getPlans(): Promise<SubscriptionPlan[]>;
  getPaymentHistory(): Promise<PaymentHistoryItem[]>;
  requestSubscribe(planId: PlanTier): Promise<{ success: boolean; message: string }>;
}

class MockSubscriptionService implements SubscriptionService {
  private plans = [...MOCK_SUBSCRIPTION_PLANS];
  private history = [...MOCK_PAYMENT_HISTORY];

  async getPlans(): Promise<SubscriptionPlan[]> {
    await new Promise((res) => setTimeout(res, 200));
    return this.plans;
  }

  async getPaymentHistory(): Promise<PaymentHistoryItem[]> {
    await new Promise((res) => setTimeout(res, 250));
    return this.history;
  }

  async requestSubscribe(planId: PlanTier): Promise<{ success: boolean; message: string }> {
    if (!API_CONFIG.useMock) {
      // [Spring Boot 연동 시]
      // In-app purchase receipt validation endpoint
    }

    await new Promise((res) => setTimeout(res, 600));

    this.plans = this.plans.map((p) => ({
      ...p,
      isCurrent: p.id === planId,
    }));

    return {
      success: true,
      message: `${planId} 플랜으로 구독 설정이 완료되었습니다. (Mock 결제 완료)`,
    };
  }
}

export const subscriptionService: SubscriptionService = new MockSubscriptionService();
