import { Alert, Button, Card, Table } from 'antd'
import type { TableColumnsType } from 'antd'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../api/client'
import { listMemberConversations } from '../api/conversations'
import type { ConversationSummary } from '../api/conversations'
import { formatDateTime } from '../format'

const columns: TableColumnsType<ConversationSummary> = [
  { title: '캐릭터', dataIndex: 'characterName' },
  { title: '메시지 수', dataIndex: 'messageCount', width: 120, render: (count: number) => count.toLocaleString() },
  { title: '마지막 대화', dataIndex: 'lastMessageAt', width: 190, render: formatDateTime },
  { title: '대화방 생성', dataIndex: 'createdAt', width: 190, render: formatDateTime },
  {
    title: '',
    width: 110,
    render: (_, conversation) => (
      <Link to={`/conversations/${conversation.id}`}>
        <Button size="small">대화 보기</Button>
      </Link>
    ),
  },
]

// 회원 상세 화면 안에 들어가는 "대화방" 카드. 대화방을 누르면 메시지 화면으로 간다 (S15P31C109-341)
export function MemberConversations({ memberId }: { memberId: number }) {
  const [conversations, setConversations] = useState<ConversationSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    listMemberConversations(memberId)
      .then(setConversations)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : '대화방 목록을 불러오지 못했습니다.'))
      .finally(() => setLoading(false))
  }, [memberId])

  return (
    <Card title="대화방" style={{ marginBottom: 16 }}>
      {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 16 }} />}
      <Table
        rowKey="id"
        size="small"
        columns={columns}
        dataSource={conversations}
        loading={loading}
        pagination={false}
        locale={{ emptyText: '아직 대화가 없습니다.' }}
      />
    </Card>
  )
}
