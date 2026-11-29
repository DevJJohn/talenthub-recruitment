import { useMemo, useState } from 'react'
import { App, Avatar, Button, Drawer, Dropdown, type MenuProps } from 'antd'
import {
  ApartmentOutlined,
  AppstoreOutlined,
  BellOutlined,
  DashboardOutlined,
  FileTextOutlined,
  HomeOutlined,
  IdcardOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  ProjectOutlined,
  SendOutlined,
  SolutionOutlined,
  TagsOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import { Logo } from '@/components/Logo'
import { LanguageToggle } from '@/components/LanguageToggle'
import { NotificationBell } from '@/components/NotificationBell'
import {
  notificationsPath,
  roleHomePath,
  USER_ROLE_LABELS,
} from '@/utils/constants'
import { getInitial } from '@/utils/format'

interface NavItem {
  key: string
  label: string
  icon: React.ReactNode
}

const SEEKER_NAV: NavItem[] = [
  { key: '/seeker', label: '工作台', icon: <DashboardOutlined /> },
  { key: '/seeker/profile', label: '个人资料', icon: <UserOutlined /> },
  { key: '/seeker/resume', label: '我的简历', icon: <FileTextOutlined /> },
  { key: '/seeker/applications', label: '我的投递', icon: <SendOutlined /> },
  { key: '/seeker/notifications', label: '通知中心', icon: <BellOutlined /> },
]

const COMPANY_NAV: NavItem[] = [
  { key: '/company', label: '工作台', icon: <DashboardOutlined /> },
  { key: '/company/profile', label: '企业资料', icon: <IdcardOutlined /> },
  { key: '/company/jobs', label: '职位管理', icon: <ProjectOutlined /> },
  { key: '/company/applications', label: '投递管理', icon: <TeamOutlined /> },
  { key: '/company/notifications', label: '通知中心', icon: <BellOutlined /> },
]

const ADMIN_NAV: NavItem[] = [
  { key: '/admin', label: '工作台', icon: <DashboardOutlined /> },
  { key: '/admin/users', label: '用户管理', icon: <UserOutlined /> },
  { key: '/admin/companies', label: '企业管理', icon: <ApartmentOutlined /> },
  { key: '/admin/jobs', label: '职位管理', icon: <AppstoreOutlined /> },
  { key: '/admin/dictionaries', label: '字典管理', icon: <TagsOutlined /> },
]

const ROLE_NAV: Record<string, NavItem[]> = {
  SEEKER: SEEKER_NAV,
  COMPANY: COMPANY_NAV,
  ADMIN: ADMIN_NAV,
}

function greeting(): string {
  const hour = dayjs().hour()
  if (hour < 6) return '夜深了'
  if (hour < 12) return '早上好'
  if (hour < 18) return '下午好'
  return '晚上好'
}

export function DashboardLayout() {
  const { user, logout } = useAuth()
  const { message } = App.useApp()
  const navigate = useNavigate()
  const location = useLocation()
  const [drawerOpen, setDrawerOpen] = useState(false)

  const role = user?.role ?? 'SEEKER'
  const basePath = roleHomePath(role)
  const navItems = ROLE_NAV[role] ?? SEEKER_NAV

  const title = useMemo(() => {
    const sorted = [...navItems].sort((a, b) => b.key.length - a.key.length)
    const found = sorted.find(
      (item) => location.pathname === item.key || location.pathname.startsWith(`${item.key}/`),
    )
    return found?.label ?? '工作台'
  }, [location.pathname, navItems])

  const handleLogout = async () => {
    await logout()
    message.success('已安全退出')
    navigate('/login')
  }

  const userMenu: MenuProps['items'] = [
    {
      key: 'workspace',
      label: '我的工作台',
      icon: <HomeOutlined />,
      onClick: () => navigate(basePath),
    },
    {
      key: 'notifications',
      label: '通知中心',
      icon: <BellOutlined />,
      onClick: () => navigate(notificationsPath(role)),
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

  const menu = (
    <nav className="sider-nav">
      {navItems.map((item) => (
        <NavLink
          key={item.key}
          to={item.key}
          end={item.key === basePath}
          onClick={() => setDrawerOpen(false)}
          className={({ isActive }) => `sider-link ${isActive ? 'active' : ''}`}
        >
          <span className="sider-link-icon">{item.icon}</span>
          {item.label}
        </NavLink>
      ))}
    </nav>
  )

  return (
    <div className="dashboard-shell">
      <aside className="dashboard-sider">
        <div className="sider-brand">
          <Logo to={basePath} />
        </div>
        <div className="sider-role-card">
          <span className="sider-role-dot" />
          <div>
            <strong>{USER_ROLE_LABELS[role]}</strong>
            <span>工作台</span>
          </div>
        </div>
        {menu}
        <div className="sider-bottom">
          <Link to="/" className="sider-public-link">
            <HomeOutlined /> 浏览公开网站
          </Link>
          <button type="button" className="sider-logout" onClick={handleLogout}>
            <LogoutOutlined /> 退出登录
          </button>
          <div className="sider-user">
            <Avatar size={36} className="user-avatar">
              {getInitial(user?.email || user?.phone || 'U')}
            </Avatar>
            <div>
              <strong>{user?.email || user?.phone}</strong>
              <span>{USER_ROLE_LABELS[role]}</span>
            </div>
          </div>
        </div>
      </aside>

      <section className="dashboard-main">
        <header className="dashboard-topbar">
          <div className="topbar-left">
            <Button
              type="text"
              className="mobile-menu-button"
              icon={<MenuFoldOutlined />}
              onClick={() => setDrawerOpen(true)}
              aria-label="打开导航"
            />
            <div>
              <span className="topbar-eyebrow">
                {greeting()}，{user?.profile?.full_name || user?.email?.split('@')[0] || '你好'}
                <span className="topbar-date"> · {dayjs().format('M月D日 dddd')}</span>
              </span>
              <h2>{title}</h2>
            </div>
          </div>
          <div className="topbar-actions">
            <LanguageToggle />
            <NotificationBell />
            <Dropdown menu={{ items: userMenu }} trigger={['click']} placement="bottomRight">
              <button type="button" className="avatar-button">
                <Avatar size={36} className="user-avatar">
                  {getInitial(user?.profile?.full_name || user?.email || user?.phone)}
                </Avatar>
              </button>
            </Dropdown>
          </div>
        </header>
        <main className="dashboard-content">
          <Outlet />
        </main>
      </section>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        placement="left"
        width={290}
        className="dashboard-drawer"
        title={<Logo to={basePath} />}
      >
        <div className="drawer-role">{USER_ROLE_LABELS[role]}工作台</div>
        {menu}
        <div className="drawer-bottom">
          <Link to="/" onClick={() => setDrawerOpen(false)}>
            <HomeOutlined /> 返回公开网站
          </Link>
          <button type="button" onClick={handleLogout}>
            <LogoutOutlined /> 退出登录
          </button>
        </div>
      </Drawer>
    </div>
  )
}
