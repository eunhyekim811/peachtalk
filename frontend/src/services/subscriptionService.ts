import type { MySubscription, PaymentHistoryItem, PaymentOrder, PlanTier, SavedCard, StartSubscription, SubscriptionPlan } from '../types/subscription';
import { apiRequest, unsupported } from './apiClient';
import { id, invalidResponse, record, string } from './apiValidation';
import { MOCK_PAYMENT_HISTORY } from '../mocks/user';

const planCode = (value: unknown): PlanTier => ['FREE', 'PRO', 'MAX'].includes(string(value)) ? value as PlanTier : invalidResponse();
const date = (value: unknown) => value === null ? null : string(value);

function parseSubscription(value: unknown): MySubscription {
  const data = record(value);
  if (data.status !== null && !['ACTIVE', 'CANCEL_SCHEDULED'].includes(string(data.status))) return invalidResponse();
  if (typeof data.autoRenew !== 'boolean') return invalidResponse();
  const card = data.card === null ? null : record(data.card);
  return { planCode: planCode(data.planCode), status: data.status as MySubscription['status'],
    startedAt: date(data.startedAt), expiresAt: date(data.expiresAt), autoRenew: data.autoRenew,
    nextBillingAt: date(data.nextBillingAt), card: card ? {
      cardId: id(card.cardId), company: string(card.company), maskedNumber: string(card.maskedNumber),
    } : null };
}

export const subscriptionService = {
  async getPlans(): Promise<SubscriptionPlan[]> {
    const data = record(await apiRequest('/plans'));
    if (!Array.isArray(data.plans)) return invalidResponse();
    return data.plans.map((value) => {
      const plan = record(value);
      const limits = record(plan.limits);
      if (typeof plan.monthlyPrice !== 'number' || !Number.isSafeInteger(plan.monthlyPrice) || plan.monthlyPrice < 0) return invalidResponse();
      const benefits = Object.entries(limits).flatMap(([key, value]) => {
        if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) return invalidResponse();
        const label = key === 'chatDaily' ? '하루 채팅' : key === 'voiceDaily' ? '하루 음성' : null;
        return label ? [label + ' ' + value + '회'] : [];
      });
      return { id: planCode(plan.planCode), name: string(plan.name), priceText: plan.monthlyPrice.toLocaleString('ko-KR') + '원 / 월',
        policyNotice: '이용 한도는 서버의 플랜 정책에 따라 적용됩니다.', benefits };
    });
  },
  async getMySubscription(): Promise<MySubscription> {
    return parseSubscription(await apiRequest('/subscriptions/me'));
  },
  async createOrder(code: PlanTier): Promise<PaymentOrder> {
    const data = record(await apiRequest('/payments/orders', { method: 'POST', json: { planCode: code } }));
    if (typeof data.amount !== 'number' || !Number.isSafeInteger(data.amount) || data.amount < 0) return invalidResponse();
    return { orderId: string(data.orderId), orderName: string(data.orderName), planCode: planCode(data.planCode),
      amount: data.amount, customerKey: string(data.customerKey) };
  },
  async startSubscription(input: StartSubscription): Promise<MySubscription> {
    return parseSubscription(await apiRequest('/subscriptions', { method: 'POST', json: input }));
  },
  async cancelSubscription(): Promise<MySubscription> {
    return parseSubscription(await apiRequest('/subscriptions/me/cancel', { method: 'POST' }));
  },
  async getCards(): Promise<SavedCard[]> {
    const data = record(await apiRequest('/cards'));
    if (!Array.isArray(data.cards)) return invalidResponse();
    return data.cards.map((value) => {
      const card = record(value);
      if (typeof card.inUse !== 'boolean') return invalidResponse();
      return { cardId: id(card.cardId), company: string(card.company), maskedNumber: string(card.maskedNumber), inUse: card.inUse };
    });
  },
  async deleteCard(cardId: string): Promise<void> {
    await apiRequest('/cards/' + id(cardId), { method: 'DELETE' });
  },
  async requestSubscribe(code: PlanTier, cardId?: string): Promise<{ success: boolean; message: string; subscription: MySubscription }> {
    if (code === 'FREE') {
      const subscription = await this.cancelSubscription();
      return { success: true, message: '자동 갱신을 해지했습니다. 남은 이용 기간에는 기존 플랜이 유지됩니다.', subscription };
    }
    if (!cardId) return unsupported('결제할 카드를 선택해주세요. 새 카드 등록은 준비 중입니다.');
    const order = await this.createOrder(code);
    const subscription = await this.startSubscription({ orderId: order.orderId, cardId: id(cardId) });
    return { success: true, message: '구독이 처리되었습니다.', subscription };
  },
  async getPaymentHistory(): Promise<PaymentHistoryItem[]> {
    // 이 페이지는 API 연결 필수 — 현재 backend에는 GET /payments가 없어 기존 목업을 유지한다.
    return MOCK_PAYMENT_HISTORY.map((item) => ({ ...item }));
  },
};
