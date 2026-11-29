import { useEffect } from 'react'
import { ConfigProvider, App as AntdApp, type ThemeConfig } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import enUS from 'antd/locale/en_US'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider } from '@/auth/AuthContext'
import { DictionariesProvider } from '@/auth/DictionariesProvider'
import { ProtectedRoute } from '@/auth/ProtectedRoute'
import { ScrollToTop } from '@/components/ScrollToTop'
import { DashboardLayout } from '@/layouts/DashboardLayout'
import { PublicLayout } from '@/layouts/PublicLayout'
import { useLanguage } from '@/i18n/LanguageContext'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { NotificationsPage } from '@/pages/NotificationsPage'
import { LoginPage } from '@/pages/auth/LoginPage'
import { RegisterPage } from '@/pages/auth/RegisterPage'
import { AdminCompaniesPage } from '@/pages/admin/AdminCompaniesPage'
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage'
import { AdminDictionariesPage } from '@/pages/admin/AdminDictionariesPage'
import { AdminJobsPage } from '@/pages/admin/AdminJobsPage'
import { AdminUsersPage } from '@/pages/admin/AdminUsersPage'
import { CompanyApplicationsPage } from '@/pages/company/CompanyApplicationsPage'
import { CompanyDashboardPage } from '@/pages/company/CompanyDashboardPage'
import { CompanyJobsPage } from '@/pages/company/CompanyJobsPage'
import { CompanyProfilePage } from '@/pages/company/CompanyProfilePage'
import { CompaniesPage } from '@/pages/public/CompaniesPage'
import { CompanyDetailPage } from '@/pages/public/CompanyDetailPage'
import { HomePage } from '@/pages/public/HomePage'
import { JobDetailPage } from '@/pages/public/JobDetailPage'
import { JobsPage } from '@/pages/public/JobsPage'
import { SeekerApplicationsPage } from '@/pages/seeker/SeekerApplicationsPage'
import { SeekerDashboardPage } from '@/pages/seeker/SeekerDashboardPage'
import { SeekerProfilePage } from '@/pages/seeker/SeekerProfilePage'
import { SeekerResumePage } from '@/pages/seeker/SeekerResumePage'

const theme: ThemeConfig = {
  token: {
    colorPrimary: '#5b5bd6',
    colorInfo: '#5b5bd6',
    colorSuccess: '#10b981',
    colorWarning: '#f59e0b',
    colorError: '#ef4444',
    colorTextBase: '#0f172a',
    colorTextSecondary: '#64748b',
    colorBgLayout: '#f6f7fb',
    colorBorder: '#e7eaf3',
    colorBorderSecondary: '#eef1f7',
    borderRadius: 12,
    borderRadiusLG: 18,
    borderRadiusSM: 8,
    controlHeight: 40,
    controlHeightLG: 46,
    fontSize: 14,
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Arial, sans-serif',
    boxShadow: '0 8px 24px rgba(15, 23, 42, 0.07)',
    boxShadowSecondary: '0 24px 70px rgba(15, 23, 42, 0.12)',
  },
  components: {
    Button: {
      fontWeight: 600,
      paddingInline: 18,
      borderRadius: 10,
      primaryShadow: '0 8px 18px rgba(91, 91, 214, 0.22)',
    },
    Input: { paddingBlock: 8, borderRadius: 10 },
    InputNumber: { borderRadius: 10 },
    Select: { borderRadius: 10, optionSelectedBg: '#eef2ff' },
    Card: { borderRadiusLG: 20 },
    Modal: { borderRadiusLG: 20, paddingContentHorizontalLG: 24 },
    Drawer: { paddingLG: 24 },
    Table: {
      headerBg: '#f8fafc',
      headerColor: '#64748b',
      headerSplitColor: 'transparent',
      rowHoverBg: '#f8faff',
      borderColor: '#eef1f7',
      cellPaddingBlock: 15,
    },
    Tabs: { inkBarColor: '#5b5bd6', itemSelectedColor: '#4338ca' },
    Tag: { borderRadiusSM: 999 },
    Segmented: { itemSelectedBg: '#ffffff', trackBg: '#f1f5f9' },
    Progress: { remainingColor: '#eef2ff' },
    Menu: { itemBorderRadius: 12 },
  },
}

function routeTitle(pathname: string): string {
  if (pathname === '/') return '发现值得投入的下一份工作'
  if (pathname === '/jobs') return '找职位'
  if (pathname.startsWith('/jobs/')) return '职位详情'
  if (pathname === '/companies') return '找企业'
  if (pathname.startsWith('/companies/')) return '企业详情'
  if (pathname === '/login') return '登录'
  if (pathname === '/register') return '注册'
  if (pathname === '/seeker') return '求职者工作台'
  if (pathname.startsWith('/seeker/profile')) return '个人资料'
  if (pathname.startsWith('/seeker/resume')) return '我的简历'
  if (pathname.startsWith('/seeker/applications')) return '我的投递'
  if (pathname.startsWith('/seeker/notifications')) return '通知中心'
  if (pathname === '/company') return '企业工作台'
  if (pathname.startsWith('/company/profile')) return '企业资料'
  if (pathname.startsWith('/company/jobs')) return '职位管理'
  if (pathname.startsWith('/company/applications')) return '投递管理'
  if (pathname.startsWith('/company/notifications')) return '通知中心'
  if (pathname === '/admin') return '运营工作台'
  if (pathname.startsWith('/admin/users')) return '用户管理'
  if (pathname.startsWith('/admin/companies')) return '企业管理'
  if (pathname.startsWith('/admin/jobs')) return '职位管理'
  if (pathname.startsWith('/admin/dictionaries')) return '字典管理'
  if (pathname.startsWith('/admin/notifications')) return '通知中心'
  return '页面未找到'
}

function AppRoutes() {
  const location = useLocation()

  useEffect(() => {
    document.title = `${routeTitle(location.pathname)} · TalentHub`
  }, [location.pathname])

  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/jobs" element={<JobsPage />} />
          <Route path="/jobs/:id" element={<JobDetailPage />} />
          <Route path="/companies" element={<CompaniesPage />} />
          <Route path="/companies/:id" element={<CompanyDetailPage />} />
        </Route>

        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route
          path="/seeker"
          element={
            <ProtectedRoute roles={['SEEKER']}>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<SeekerDashboardPage />} />
          <Route path="profile" element={<SeekerProfilePage />} />
          <Route path="resume" element={<SeekerResumePage />} />
          <Route path="applications" element={<SeekerApplicationsPage />} />
          <Route path="applications/:applicationId" element={<SeekerApplicationsPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
        </Route>

        <Route
          path="/company"
          element={
            <ProtectedRoute roles={['COMPANY']}>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<CompanyDashboardPage />} />
          <Route path="profile" element={<CompanyProfilePage />} />
          <Route path="jobs" element={<CompanyJobsPage />} />
          <Route path="applications" element={<CompanyApplicationsPage />} />
          <Route path="applications/:applicationId" element={<CompanyApplicationsPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
        </Route>

        <Route
          path="/admin"
          element={
            <ProtectedRoute roles={['ADMIN']}>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminDashboardPage />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="companies" element={<AdminCompaniesPage />} />
          <Route path="jobs" element={<AdminJobsPage />} />
          <Route path="dictionaries" element={<AdminDictionariesPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
        </Route>

        <Route path="/dashboard" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  )
}

export default function App() {
  const { language } = useLanguage()
  return (
    <ConfigProvider theme={theme} locale={language === 'en' ? enUS : zhCN} button={{ autoInsertSpace: false }}>
      <AntdApp>
        <AuthProvider>
          <DictionariesProvider>
            <BrowserRouter>
              <AppRoutes />
            </BrowserRouter>
          </DictionariesProvider>
        </AuthProvider>
      </AntdApp>
    </ConfigProvider>
  )
}
