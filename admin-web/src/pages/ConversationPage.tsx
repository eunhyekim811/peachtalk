import { Alert, Card, Empty, Pagination, Space, Spin, Tag, Typography } from 'antd'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ApiError } from '../api/client'
import { listConversationMessages } from '../api/conversations'
import type { ConversationMessage, ConversationMessagePage } from '../api/conversations'
import { formatDateTime } from '../format'

const PAGE_SIZE = 50

// 대화방 하나의 메시지를 읽기 전용으로 보여 준다 (S15P31C109-341). 수정·삭제는 없다
// 서버는 최신 메시지부터 준다. 1쪽이 가장 최근 50개이고, 한 쪽 안에서는 위에서 아래로 시간 순서가 되게 뒤집어 그린다
export function ConversationPage() {
  const conversationId = Number(useParams().conversationId)
  const [page, setPage] = useState(0)
  const [result, setResult] = useState<ConversationMessagePage | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const changePage = (next: number) => {
    setLoading(true)
    setPage(next)
  }

  useEffect(() => {
    let ignore = false
    listConversationMessages(conversationId, page, PAGE_SIZE)
      .then((loaded) => {
        if (!ignore) {
          setResult(loaded)
          setError(null)
        }
      })
      .catch((e: unknown) => {
        if (!ignore) {
          setError(e instanceof ApiError ? e.message : '메시지를 불러오지 못했습니다.')
        }
      })
      .finally(() => {
        if (!ignore) {
          setLoading(false)
        }
      })
    return () => {
      ignore = true
    }
  }, [conversationId, page])

  if (error && !result) {
    return <Alert type="error" showIcon title={error} action={<Link to="/members">회원 목록으로</Link>} />
  }
  if (!result) {
    return <Spin />
  }

  const { conversation, items, totalElements } = result
  const pagination = (
    <Pagination
      current={page + 1} // 화면은 1쪽부터, 서버는 0부터
      pageSize={PAGE_SIZE}
      total={totalElements}
      showSizeChanger={false}
      onChange={(next) => changePage(next - 1)}
      showTotal={(total) => `메시지 ${total.toLocaleString()}개 · 1쪽이 가장 최근`}
    />
  )

  return (
    <>
      <Space align="baseline" style={{ marginBottom: 16 }} wrap>
        <Typography.Title level={3} style={{ margin: 0 }}>
          {conversation.memberNickname} × {conversation.characterName}
        </Typography.Title>
        <Link to={`/members/${conversation.memberId}`}>회원 상세로</Link>
      </Space>

      {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 16 }} />}

      <Card>
        {totalElements === 0 ? (
          <Empty description="아직 메시지가 없습니다." />
        ) : (
          <Spin spinning={loading}>
            <div style={{ marginBottom: 16 }}>{pagination}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {[...items].reverse().map((message) => (
                <MessageBubble key={message.id} message={message} characterName={conversation.characterName} />
              ))}
            </div>
            <div style={{ marginTop: 16 }}>{pagination}</div>
          </Spin>
        )}
      </Card>
    </>
  )
}

// 회원 메시지는 오른쪽, 캐릭터 답변은 왼쪽에 그린다 (채팅 화면과 같은 방향)
function MessageBubble({ message, characterName }: { message: ConversationMessage; characterName: string }) {
  const fromMember = message.role === 'USER'
  const blocked = message.status === 'BLOCKED'
  return (
    <div style={{ alignSelf: fromMember ? 'flex-end' : 'flex-start', maxWidth: '70%' }}>
      <Space size={4} style={{ marginBottom: 4 }} wrap>
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {fromMember ? '회원' : characterName} · {formatDateTime(message.createdAt)}
        </Typography.Text>
        {blocked && <Tag color="red">차단됨</Tag>}
        {message.proactive && <Tag color="purple">선제발화</Tag>}
        {message.emotion && <Tag>{message.emotion}</Tag>}
      </Space>
      <div
        style={{
          padding: '8px 12px',
          borderRadius: 8,
          whiteSpace: 'pre-wrap', // 메시지 안의 줄바꿈을 그대로 보여 준다
          wordBreak: 'break-word',
          background: blocked ? '#fff1f0' : fromMember ? '#e6f4ff' : '#f5f5f5',
          border: blocked ? '1px solid #ffa39e' : '1px solid transparent',
        }}
      >
        {message.text}
      </div>
    </div>
  )
}
