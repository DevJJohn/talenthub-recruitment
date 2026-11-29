import { Button, Result, Spin } from 'antd'
import type { ReactNode } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import type { UserRole } from '@/api/types'
import { roleHomePath } from '@/utils/constants'

export function ProtectedRoute({
  roles,
  children,
}: {
  roles: UserRole[]
  children: ReactNode
}) {
  const { user, loading } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  if (loading) {
    return (
      <div className="route-loading">
        <Spin size="large" />
        <span>正在恢复登录状态…</span>
      </div>
    )
  }

  if (!user) {
    const redirect = `${location.pathname}${location.search}`
    return <Navigate to={`/login?redirect=${encodeURIComponent(redirect)}`} replace />
  }

  if (!roles.includes(user.role)) {
    return (
      <div className="route-loading route-forbidden">
        <Result
          status="403"
          title="没有访问权限"
          subTitle="当前账号角色无法访问这个工作台。"
          extra={[
            <Button key="own" type="primary" onClick={() => navigate(roleHomePath(user.role))}>
              回到我的工作台
            </Button>,
            <Button key="home" onClick={() => navigate('/')}>
              返回首页
            </Button>,
          ]}
        />
      </div>
    )
  }

  return <>{children}</>
}
