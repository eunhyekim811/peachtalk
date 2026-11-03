import type { PaymentHistoryItem } from '../types/subscription';

// 이 페이지는 API 연결 필수 — 결제 내역 API 추가 전까지만 사용하는 표본이다.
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
