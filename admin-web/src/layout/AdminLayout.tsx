import { Button, Layout, Menu, Space, Typography } from 'antd'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { MENU } from './menu'

const { Header, Sider, Content } = Layout

// 로그인 뒤 모든 화면의 공통 틀: 왼쪽 메뉴 + 위쪽 관리자 이름·로그아웃 + 가운데 화면(Outlet)
export function AdminLayout() {
  const { member, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  // 하위 경로(/members/3)에서도 해당 메뉴가 선택돼 보이게 앞부분으로 찾는다
  const selected = MENU.find((entry) => location.pathname.startsWith(entry.path))

  return (
    <Layout style={{ minHeight: '100%' }}>
      <Sider breakpoint="lg" collapsedWidth={0}>
        <div style={{ padding: '16px 24px' }}>
          <Typography.Text strong style={{ color: '#fff', fontSize: 16 }}>
            피치톡 관리자
          </Typography.Text>
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={selected ? [selected.path] : []}
          items={MENU.map((entry) => ({ key: entry.path, icon: entry.icon, label: entry.label }))}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>
      <Layout>
        <Header style={{ background: '#fff', padding: '0 24px', display: 'flex', justifyContent: 'flex-end' }}>
          <Space>
            <Typography.Text>{member?.nickname}</Typography.Text>
            <Button onClick={() => void logout()}>로그아웃</Button>
          </Space>
        </Header>
        <Content style={{ margin: 24 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  )
}
