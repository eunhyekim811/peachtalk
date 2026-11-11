import { ConfigProvider } from 'antd'
import koKR from 'antd/locale/ko_KR'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import { AuthProvider } from './auth/AuthProvider'
import { RequireAdmin } from './auth/RequireAdmin'
import { AdminLayout } from './layout/AdminLayout'
import { MENU } from './layout/menu'
import { LoginPage } from './pages/LoginPage'
import { PreparingPage } from './pages/PreparingPage'

// 주소 구조: /admin/login 과, 로그인한 관리자만 볼 수 있는 /admin/{메뉴}
// basename은 vite.config.ts의 base(/admin/)에서 가져온다. 경로를 바꿀 때는 그 한 곳만 고친다
const router = createBrowserRouter(
  [
    { path: '/login', element: <LoginPage /> },
    {
      element: <RequireAdmin />,
      children: [
        {
          element: <AdminLayout />,
          children: [
            { index: true, element: <Navigate to={MENU[0].path} replace /> },
            ...MENU.map((entry) => ({ path: entry.path, element: <PreparingPage title={entry.label} /> })),
          ],
        },
      ],
    },
    { path: '*', element: <Navigate to="/" replace /> },
  ],
  { basename: import.meta.env.BASE_URL.replace(/\/$/, '') },
)

export default function App() {
  return (
    <ConfigProvider locale={koKR}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </ConfigProvider>
  )
}
