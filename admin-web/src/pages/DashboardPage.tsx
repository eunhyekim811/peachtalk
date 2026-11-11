import { Alert, Button, Card, Col, Row, Segmented, Space, Spin, Statistic, Table, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '../api/client'
import { getDashboard } from '../api/dashboard'
import type { Dashboard } from '../api/dashboard'
import { formatDateTime } from '../format'
import { HorizontalBars } from './HorizontalBars'

type CharacterUsage = Dashboard['characters'][number]

const characterColumns: TableColumnsType<CharacterUsage> = [
  { title: '캐릭터', dataIndex: 'name' },
  { title: '대화방 수', dataIndex: 'conversations', width: 160, render: (n: number) => n.toLocaleString() },
  { title: '최근 7일 메시지', dataIndex: 'messagesLast7Days', width: 180, render: (n: number) => n.toLocaleString() },
]

// 숫자 카드 한 칸
function Stat({ title, value, suffix }: { title: string; value: number | string; suffix?: string }) {
  return (
    <Col xs={12} md={6}>
      <Statistic title={title} value={value} suffix={suffix} />
    </Col>
  )
}

// 서비스 이용 현황 (S15P31C109-343). 화면을 열거나 "새로 고침"을 누를 때마다 서버가 다시 센다
export function DashboardPage() {
  const [dashboard, setDashboard] = useState<Dashboard | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // 캐릭터별 이용은 그래프가 기본이고, 같은 숫자를 표로도 볼 수 있다
  const [characterView, setCharacterView] = useState<'그래프' | '표'>('그래프')

  const load = useCallback(() => {
    getDashboard()
      .then((loaded) => {
        setDashboard(loaded)
        setError(null)
      })
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : '현황을 불러오지 못했습니다.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(load, [load])

  const reload = () => {
    setLoading(true)
    load()
  }

  if (!dashboard) {
    return error ? <Alert type="error" showIcon title={error} /> : <Spin />
  }

  const { members, subscriptions, chat, characters, proactive, voice } = dashboard
  // 답장 비율은 0~1로 온다. 보낸 선제발화가 없으면 null이라 "-"로 보여 준다
  const replyRate = proactive.replyRate === null ? '-' : Math.round(proactive.replyRate * 100)

  return (
    <>
      <Space align="baseline" style={{ marginBottom: 16 }} wrap>
        <Typography.Title level={3} style={{ margin: 0 }}>
          대시보드
        </Typography.Title>
        <Typography.Text type="secondary">{formatDateTime(dashboard.generatedAt)} 기준 · 한국 시간</Typography.Text>
        <Button size="small" onClick={reload} loading={loading}>
          새로 고침
        </Button>
      </Space>

      {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 16 }} />}

      <Card title="회원" style={{ marginBottom: 16 }}>
        <Row gutter={[16, 16]}>
          <Stat title="전체 회원 (탈퇴 제외)" value={members.total} suffix="명" />
          <Stat title="오늘 가입" value={members.joinedToday} suffix="명" />
          <Stat title="이용 제한" value={members.suspended} suffix="명" />
          <Stat title="탈퇴" value={members.withdrawn} suffix="명" />
        </Row>
      </Card>

      <Card title="구독·매출" style={{ marginBottom: 16 }}>
        <Row gutter={[16, 16]}>
          {subscriptions.plans.map((plan) => (
            <Stat key={plan.planCode} title={`${plan.planName} 이용 회원`} value={plan.members} suffix="명" />
          ))}
          <Stat title="이번 달 결제 금액" value={subscriptions.revenueThisMonth} suffix="원" />
        </Row>
      </Card>

      <Card title="오늘 대화" style={{ marginBottom: 16 }}>
        <Row gutter={[16, 16]}>
          <Stat title="회원이 보낸 메시지" value={chat.userMessagesToday} suffix="개" />
          <Stat title="캐릭터 답변" value={chat.assistantMessagesToday} suffix="개" />
          <Stat title="대화한 회원" value={chat.activeMembersToday} suffix="명" />
          <Stat title="차단된 메시지" value={chat.blockedMessagesToday} suffix="개" />
        </Row>
      </Card>

      <Card
        title="캐릭터별 이용"
        style={{ marginBottom: 16 }}
        extra={<Segmented options={['그래프', '표']} value={characterView} onChange={setCharacterView} />}
      >
        {characterView === '표' ? (
          <Table rowKey="characterId" size="small" columns={characterColumns} dataSource={characters} pagination={false} />
        ) : (
          // 대화방 수와 메시지 수는 크기가 달라 한 그래프에 겹치지 않고 둘로 나눠 그린다. 두 그래프의 캐릭터 순서는 같다
          <Row gutter={[32, 24]}>
            <Col xs={24} lg={12}>
              <HorizontalBars
                title="대화방 수"
                unit="개"
                rows={characters.map((c) => ({ key: c.characterId, label: c.name, value: c.conversations }))}
              />
            </Col>
            <Col xs={24} lg={12}>
              <HorizontalBars
                title="최근 7일 메시지"
                unit="개"
                rows={characters.map((c) => ({ key: c.characterId, label: c.name, value: c.messagesLast7Days }))}
              />
            </Col>
          </Row>
        )}
      </Card>

      <Card title="선제발화 (최근 7일) · 음성">
        <Row gutter={[16, 16]}>
          <Stat title="보낸 선제발화" value={proactive.sentLast7Days} suffix="건" />
          <Stat title="답장 받은 비율" value={replyRate} suffix={proactive.replyRate === null ? undefined : '%'} />
          <Stat title="건너뜀 / 취소" value={`${proactive.skippedLast7Days} / ${proactive.canceledLast7Days}`} suffix="건" />
          <Stat title="오늘 음성 듣기" value={voice.ttsToday} suffix="회" />
        </Row>
      </Card>
    </>
  )
}
