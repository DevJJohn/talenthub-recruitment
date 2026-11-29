import { useState } from 'react'
import { App, Avatar, Button, Drawer, Dropdown, type MenuProps } from 'antd'
import {
  BellOutlined,
  DownOutlined,
  LoginOutlined,
  LogoutOutlined,
  MenuOutlined,
  UserAddOutlined,
} from '@ant-design/icons'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import { Logo } from '@/components/Logo'
import { LanguageToggle } from '@/components/LanguageToggle'
import { notificationsPath, roleHomePath, USER_ROLE_LABELS } from '@/utils/constants'
import { getInitial } from '@/utils/format'

export function PublicLayout() {
  const { user, logout } = useAuth()
  const { message } = App.useApp()
  const navigate = useNavigate()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const publishJobPath =
    user?.role === 'COMPANY' ? '/company/jobs?create=1' : '/register?role=company'

  const handleLogout = async () => {
    await logout()
    message.success('已退出登录')
    navigate('/')
  }

  const userMenu: MenuProps['items'] = user
    ? [
        {
          key: 'workspace',
          label: '进入工作台',
          icon: <UserAddOutlined />,
          onClick: () => navigate(roleHomePath(user.role)),
        },
        {
          key: 'notifications',
          label: '通知中心',
          icon: <BellOutlined />,
          onClick: () => navigate(notificationsPath(user.role)),
        },
        { type: 'divider' },
        {
          key: 'logout',
          label: '退出登录',
          icon: <LogoutOutlined />,
          danger: true,
          onClick: handleLogout,
        },
      ]
    : []

  return (
    <div className="site-shell">
      <header className="site-header">
        <div className="container header-inner">
          <Logo />
          <nav className="main-nav" aria-label="主导航">
            <NavLink to="/" end className={({ isActive }) => (isActive ? 'active' : '')}>
              首页
            </NavLink>
            <NavLink to="/jobs" className={({ isActive }) => (isActive ? 'active' : '')}>
              找职位
            </NavLink>
            <NavLink to="/companies" className={({ isActive }) => (isActive ? 'active' : '')}>
              找企业
            </NavLink>
          </nav>
          <div className="header-actions">
            <LanguageToggle />
            {user ? (
              <>
                <Dropdown menu={{ items: userMenu }} trigger={['click']} placement="bottomRight">
                  <button className="user-chip" type="button">
                    <Avatar size={32} className="user-avatar">
                      {getInitial(user.profile?.full_name || user.email || user.phone)}
                    </Avatar>
                    <span className="user-chip-copy">
                      <strong>{user.profile?.full_name || user.email || user.phone}</strong>
                      <small>{USER_ROLE_LABELS[user.role]}</small>
                    </span>
                    <DownOutlined className="user-chip-caret" />
                  </button>
                </Dropdown>
              </>
            ) : (
              <>
                <Link to="/login">
                  <Button type="text" className="nav-login" icon={<LoginOutlined />}>
                    登录
                  </Button>
                </Link>
                <Link to="/register" className="header-register-link">
                  <Button type="primary" className="btn-gradient">
                    免费注册
                  </Button>
                </Link>
              </>
            )}
            <Button
              type="text"
              className="mobile-menu-button"
              icon={<MenuOutlined />}
              aria-label="打开菜单"
              onClick={() => setDrawerOpen(true)}
            />
          </div>
        </div>
      </header>

      <main className="site-main">
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="container footer-grid">
          <div className="footer-brand">
            <Logo />
            <p>把认真招聘的企业，和认真寻找机会的人连接在一起。</p>
          </div>
          <div className="footer-col">
            <h4>发现机会</h4>
            <Link to="/jobs">全部职位</Link>
            <Link to="/jobs">按城市找工作</Link>
            <Link to="/companies">浏览企业</Link>
          </div>
          <div className="footer-col">
            <h4>企业服务</h4>
            <Link to={publishJobPath}>发布职位</Link>
            <Link to="/company">企业工作台</Link>
            <Link to="/company/applications">投递管理</Link>
          </div>
          <div className="footer-col">
            <h4>平台</h4>
            <Link to="/login">登录</Link>
            <Link to="/register">注册账号</Link>
          </div>
        </div>
        <div className="container footer-bottom">
          <span>© {new Date().getFullYear()} TalentHub. 课程演示项目，非真实招聘服务。</span>
        </div>
      </footer>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        placement="right"
        width={300}
        className="mobile-drawer"
        title={<Logo />}
      >
        <div className="drawer-nav">
          <NavLink to="/" end onClick={() => setDrawerOpen(false)}>
            首页
          </NavLink>
          <NavLink to="/jobs" onClick={() => setDrawerOpen(false)}>
            找职位
          </NavLink>
          <NavLink to="/companies" onClick={() => setDrawerOpen(false)}>
            找企业
          </NavLink>
        </div>
        <div className="drawer-auth">
          {user ? (
            <>
              <Button block onClick={() => navigate(roleHomePath(user.role))}>
                进入工作台
              </Button>
              <Button block danger onClick={handleLogout}>
                退出登录
              </Button>
            </>
          ) : (
            <>
              <Link to="/login" onClick={() => setDrawerOpen(false)}>
                <Button block icon={<LoginOutlined />}>
                  登录
                </Button>
              </Link>
              <Link to="/register" onClick={() => setDrawerOpen(false)}>
                <Button block type="primary">
                  免费注册
                </Button>
              </Link>
            </>
          )}
        </div>
      </Drawer>
    </div>
  )
}
