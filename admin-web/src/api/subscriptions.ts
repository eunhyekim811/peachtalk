import { api } from './client'

// 관리자 구독·결제 현황 API (S15P31C109-342). 읽기 전용이다

// 구독 계약 상태. ACTIVE: 자동 갱신 중, CANCEL_SCHEDULED: 해지함(기간 끝까지 이용), ENDED: 끝남
export type SubscriptionStatus = 'ACTIVE' | 'CANCEL_SCHEDULED' | 'ENDED'

// 유료 구독 계약 한 건 (회원당 살아 있는 계약은 하나)
export type SubscriptionContract = {
  id: number
  memberId: number
  memberEmail: string
  memberNickname: string
  planCode: string
  status: SubscriptionStatus
  currentPeriodNo: number // 지금 몇 번째 결제 기간인지 (1부터)
  currentPeriodEnd: string // 현재 기간 끝 = 다음 결제 시각 (해지 예약이면 이용 종료 시각)
  startedAt: string
  canceledAt: string | null
  endedAt: string | null
  endType: 'EXPIRED' | 'PAYMENT_FAILED' | 'WITHDRAWN' | null // 끝난 이유
}

export type PaymentStatus = 'READY' | 'APPROVED' | 'FAILED' | 'CANCELED'

export type PaymentRecord = {
  id: number
  memberId: number
  memberEmail: string
  memberNickname: string
  orderId: string
  provider: string
  planCode: string
  amount: number
  status: PaymentStatus
  periodNo: number // 1이면 첫 결제, 2 이상이면 자동 갱신 결제
  failureCode: string | null
  failureMessage: string | null
  createdAt: string
  approvedAt: string | null
}

// 목록 응답 공통 모양. page는 0부터 센다
export type PageResult<T> = {
  items: T[]
  page: number
  size: number
  totalElements: number
}

type ListQuery<S> = { status?: S; page: number; size: number }

function toQuery(query: ListQuery<string>): string {
  const params = new URLSearchParams({ page: String(query.page), size: String(query.size) })
  if (query.status) {
    params.set('status', query.status)
  }
  return params.toString()
}

// status를 주지 않으면 이용 중인 계약(자동 갱신 중 + 해지 예약)만 온다
export function listSubscriptions(query: ListQuery<SubscriptionStatus>): Promise<PageResult<SubscriptionContract>> {
  return api(`/admin/subscriptions?${toQuery(query)}`)
}

// status를 주지 않으면 모든 상태의 결제가 온다
export function listPayments(query: ListQuery<PaymentStatus>): Promise<PageResult<PaymentRecord>> {
  return api(`/admin/payments?${toQuery(query)}`)
}
