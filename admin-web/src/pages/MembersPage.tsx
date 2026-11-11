import { Alert, Input, Select, Space, Table, Tag, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../api/client'
import { listMembers } from '../api/members'
import type { MemberPage, MemberSearch, MemberSummary } from '../api/members'
import { formatDateTime } from '../format'
import { MEMBER_STATUS_OPTIONS } from './memberStatus'
import { MemberStatusTag } from './MemberStatusTag'

const PAGE_SIZE = 20

const columns: TableColumnsType<MemberSummary> = [
  { title: 'ID', dataIndex: 'id', width: 90 },
  {
    title: '이메일',
    render: (_, member) => <Link to={`/members/${member.id}`}>{member.email}</Link>,
  },
  { title: '닉네임', dataIndex: 'nickname' },
  {
    title: '역할',
    dataIndex: 'role',
    width: 100,
    render: (role: string) => (role === 'ADMIN' ? <Tag color="blue">관리자</Tag> : '회원'),
  },
  {
    title: '상태',
    dataIndex: 'status',
    width: 110,
    render: (_, member) => <MemberStatusTag status={member.status} />,
  },
  { title: '가입', dataIndex: 'createdAt', width: 170, render: formatDateTime },
]

export function MembersPage() {
  // 검색 조건. 이 값이 바뀔 때마다 서버에서 그 페이지만 다시 받아 온다 (전체를 받아 화면에서 거르지 않는다)
  const [search, setSearch] = useState<MemberSearch>({ page: 0, size: PAGE_SIZE })
  const [result, setResult] = useState<MemberPage | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // 조건을 바꾸면서 '불러오는 중' 표시도 같이 켠다 (끄는 것은 아래 응답 처리에서)
  const changeSearch = (patch: Partial<MemberSearch>) => {
    setLoading(true)
    setSearch((prev) => ({ ...prev, ...patch }))
  }

  useEffect(() => {
    // 조건을 빠르게 바꾸면 응답이 뒤섞여 올 수 있다. 이미 다른 조건으로 넘어갔으면 늦게 온 응답은 버린다
    let ignore = false
    listMembers(search)
      .then((page) => {
        if (!ignore) {
          setResult(page)
          setError(null)
        }
      })
      .catch((e: unknown) => {
        if (!ignore) {
          setError(e instanceof ApiError ? e.message : '회원 목록을 불러오지 못했습니다.')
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
  }, [search])

  return (
    <>
      <Typography.Title level={3} style={{ marginTop: 0 }}>
        회원
      </Typography.Title>
      <Space style={{ marginBottom: 16 }} wrap>
        <Input.Search
          placeholder="이메일 또는 닉네임"
          allowClear
          style={{ width: 280 }}
          onSearch={(keyword) => changeSearch({ keyword, page: 0 })}
        />
        <Select
          placeholder="상태 전체"
          allowClear
          style={{ width: 140 }}
          options={MEMBER_STATUS_OPTIONS}
          onChange={(status) => changeSearch({ status, page: 0 })}
        />
        {result && <Typography.Text type="secondary">{result.totalElements.toLocaleString()}명</Typography.Text>}
      </Space>
      {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 16 }} />}
      <Table
        rowKey="id"
        columns={columns}
        dataSource={result?.items ?? []}
        loading={loading}
        pagination={{
          current: search.page + 1, // 화면은 1쪽부터, 서버는 0부터
          pageSize: PAGE_SIZE,
          total: result?.totalElements ?? 0,
          showSizeChanger: false,
          onChange: (page) => changeSearch({ page: page - 1 }),
        }}
      />
    </>
  )
}
