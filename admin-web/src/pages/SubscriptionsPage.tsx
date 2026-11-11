import { Alert, Segmented, Select, Table, Tag, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import type { ReactNode } from 'react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { listPayments, listSubscriptions } from '../api/subscriptions'
import type { PaymentRecord, PaymentStatus, SubscriptionContract, SubscriptionStatus } from '../api/subscriptions'
import { formatDateTime } from '../format'
import { useFitPageSize } from './useFitPageSize'
import { usePagedList } from './usePagedList'

const SUBSCRIPTION_STATUS: Record<SubscriptionStatus, { label: string; color: string }> = {
  ACTIVE: { label: '자동 갱신 중', color: 'green' },
  CANCEL_SCHEDULED: { label: '해지 예약', color: 'orange' },
  ENDED: { label: '종료', color: 'default' },
}

const END_TYPE_LABEL: Record<string, string> = {
  EXPIRED: '해지 후 기간 만료',
  PAYMENT_FAILED: '갱신 결제 실패',
  WITHDRAWN: '회원 탈퇴',
}

const PAYMENT_STATUS: Record<PaymentStatus, { label: string; color: string }> = {
  READY: { label: '결제 전', color: 'default' },
  APPROVED: { label: '승인', color: 'green' },
  FAILED: { label: '실패', color: 'red' },
  CANCELED: { label: '취소', color: 'orange' },
}

function toOptions<S extends string>(view: Record<S, { label: string }>) {
  return (Object.keys(view) as S[]).map((status) => ({ value: status, label: view[status].label }))
}

function memberLink(row: { memberId: number; memberEmail: string; memberNickname: string }) {
  return (
    <Link to={`/members/${row.memberId}`}>
      {row.memberEmail} <Typography.Text type="secondary">{row.memberNickname}</Typography.Text>
    </Link>
  )
}

const subscriptionColumns: TableColumnsType<SubscriptionContract> = [
  { title: '회원', render: (_, contract) => memberLink(contract) },
  { title: '플랜', dataIndex: 'planCode', width: 90 },
  {
    title: '상태',
    width: 180,
    render: (_, contract) => (
      <>
        <Tag color={SUBSCRIPTION_STATUS[contract.status].color}>{SUBSCRIPTION_STATUS[contract.status].label}</Tag>
        {contract.endType && (
          <Typography.Text type="secondary">{END_TYPE_LABEL[contract.endType] ?? contract.endType}</Typography.Text>
        )}
      </>
    ),
  },
  { title: '회차', dataIndex: 'currentPeriodNo', width: 70 },
  { title: '구독 시작', dataIndex: 'startedAt', width: 170, render: formatDateTime },
  {
    title: '다음 결제 / 이용 종료',
    width: 190,
    // 자동 갱신 중이면 다음 결제 시각, 해지 예약이면 이용이 끝나는 시각, 종료면 실제로 끝난 시각
    render: (_, contract) => formatDateTime(contract.status === 'ENDED' ? contract.endedAt : contract.currentPeriodEnd),
  },
]

const paymentColumns: TableColumnsType<PaymentRecord> = [
  { title: 'ID', dataIndex: 'id', width: 80 },
  { title: '회원', render: (_, payment) => memberLink(payment) },
  { title: '플랜', dataIndex: 'planCode', width: 80 },
  { title: '금액', dataIndex: 'amount', width: 110, render: (amount: number) => `${amount.toLocaleString()}원` },
  {
    title: '상태',
    width: 220,
    render: (_, payment) => (
      <>
        <Tag color={PAYMENT_STATUS[payment.status].color}>{PAYMENT_STATUS[payment.status].label}</Tag>
        {payment.failureMessage && <Typography.Text type="secondary">{payment.failureMessage}</Typography.Text>}
      </>
    ),
  },
  { title: '구분', dataIndex: 'periodNo', width: 110, render: (no: number) => (no === 1 ? '첫 결제' : `갱신 ${no}회차`) },
  { title: '주문 생성', dataIndex: 'createdAt', width: 170, render: formatDateTime },
  { title: '승인', dataIndex: 'approvedAt', width: 170, render: formatDateTime },
]

// 제목 줄(제목 · 구독/결제 전환 · 상태 필터 · 건수)과 창 높이에 맞는 표. switcher는 구독/결제 전환 버튼
function SubscriptionTable({ switcher }: { switcher: ReactNode }) {
  const [boxRef, pageSize] = useFitPageSize()
  const list = usePagedList(listSubscriptions, pageSize, '구독 목록을 불러오지 못했습니다.')
  return (
    <>
      <div className="page-head">
        {switcher}
        <Select
          placeholder="이용 중 (자동 갱신 중 + 해지 예약)"
          allowClear
          style={{ width: 260 }}
          options={toOptions(SUBSCRIPTION_STATUS)}
          onChange={list.changeStatus}
        />
        <Typography.Text type="secondary">{list.total.toLocaleString()}건</Typography.Text>
      </div>
      {list.error && <Alert type="error" showIcon title={list.error} />}
      <div ref={boxRef} className="fill fit-table">
        <Table
          rowKey="id"
          size="small"
          tableLayout="fixed"
          columns={subscriptionColumns}
          dataSource={list.items}
          loading={list.loading}
          pagination={{
            current: list.page + 1, // 화면은 1쪽부터, 서버는 0부터
            pageSize: pageSize ?? 1,
            total: list.total,
            showSizeChanger: false,
            onChange: (page) => list.changePage(page - 1),
          }}
        />
      </div>
    </>
  )
}

function PaymentTable({ switcher }: { switcher: ReactNode }) {
  const [boxRef, pageSize] = useFitPageSize()
  const list = usePagedList(listPayments, pageSize, '결제 목록을 불러오지 못했습니다.')
  return (
    <>
      <div className="page-head">
        {switcher}
        <Select
          placeholder="상태 전체"
          allowClear
          style={{ width: 160 }}
          options={toOptions(PAYMENT_STATUS)}
          onChange={list.changeStatus}
        />
        <Typography.Text type="secondary">{list.total.toLocaleString()}건</Typography.Text>
      </div>
      {list.error && <Alert type="error" showIcon title={list.error} />}
      <div ref={boxRef} className="fill fit-table">
        <Table
          rowKey="id"
          size="small"
          tableLayout="fixed"
          columns={paymentColumns}
          dataSource={list.items}
          loading={list.loading}
          pagination={{
            current: list.page + 1,
            pageSize: pageSize ?? 1,
            total: list.total,
            showSizeChanger: false,
            onChange: (page) => list.changePage(page - 1),
          }}
        />
      </div>
    </>
  )
}

// 구독·결제 현황 (S15P31C109-342). 보기만 한다. 환불·해지·플랜 변경은 없다
// 구독과 결제를 한 줄의 전환 버튼으로 바꿔 본다 (탭보다 높이를 덜 쓴다, 363)
export function SubscriptionsPage() {
  const [view, setView] = useState<'구독' | '결제'>('구독')
  const switcher = (
    <>
      <Typography.Title level={4}>구독·결제</Typography.Title>
      <Segmented options={['구독', '결제']} value={view} onChange={setView} />
    </>
  )
  return view === '구독' ? <SubscriptionTable switcher={switcher} /> : <PaymentTable switcher={switcher} />
}
