import { Alert, Button, Space, Table, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listCharacters } from '../api/characters'
import type { CharacterSummary } from '../api/characters'
import { ApiError } from '../api/client'
import { formatDateTime } from '../format'

const columns: TableColumnsType<CharacterSummary> = [
  { title: 'ID', dataIndex: 'id', width: 70 },
  {
    title: '이름',
    render: (_, character) => (
      <>
        {character.name} <Typography.Text type="secondary">{character.nameEn}</Typography.Text>
      </>
    ),
  },
  { title: '그룹', dataIndex: 'groupName', width: 140, render: (groupName: string | null) => groupName ?? '-' },
  { title: '한 줄 소개', dataIndex: 'shortBio', ellipsis: true },
  { title: '음성 ID', dataIndex: 'voiceId', render: (voiceId: string | null) => voiceId ?? '없음' },
  { title: '페르소나 버전', dataIndex: 'personaVersion', width: 120 },
  {
    title: '선제발화 간격',
    width: 130,
    render: (_, character) => `${character.proactiveMinHours}~${character.proactiveMaxHours}시간`,
  },
  { title: '마지막 수정', dataIndex: 'updatedAt', width: 170, render: formatDateTime },
  {
    title: '',
    width: 90,
    render: (_, character) => (
      <Link to={`/characters/${character.id}`}>
        <Button size="small">수정</Button>
      </Link>
    ),
  },
]

export function CharactersPage() {
  const [characters, setCharacters] = useState<CharacterSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    listCharacters()
      .then(setCharacters)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : '캐릭터 목록을 불러오지 못했습니다.'))
      .finally(() => setLoading(false))
  }, [])

  return (
    <>
      <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 16 }}>
        <Typography.Title level={3} style={{ margin: 0 }}>
          캐릭터
        </Typography.Title>
        <Link to="/characters/new">
          <Button type="primary">캐릭터 등록</Button>
        </Link>
      </Space>
      {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 16 }} />}
      <Table rowKey="id" columns={columns} dataSource={characters} loading={loading} pagination={false} />
    </>
  )
}
