import { Button, Progress, Skeleton } from 'antd'
import {
  ApartmentOutlined,
  ArrowRightOutlined,
  AuditOutlined,
  BarChartOutlined,
  SafetyCertificateOutlined,
  TagsOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons'
import { Link, useNavigate } from 'react-router-dom'
import { adminApi } from '@/api/admin'
import { ErrorState } from '@/components/ErrorState'
import { PageHeader } from '@/components/PageHeader'
import { StatCard } from '@/components/StatCard'
import {
  AccountStatusTag,
  CompanyStatusTag,
  JobStatusTag,
} from '@/components/StatusTag'
import { useAsyncData } from '@/hooks/useAsyncData'
import { USER_ROLE_LABELS } from '@/utils/constants'
import { formatDateTime } from '@/utils/format'

export function AdminDashboardPage() {
  const navigate = useNavigate()
  const state = useAsyncData(async () => {
    const [
      recentUsers,
      activeUsers,
      disabledUsers,
      recentCompanies,
      activeCompanies,
      disabledCompanies,
      recentJobs,
      publishedJobs,
      closedJobs,
      removedJobs,
      dictionaries,
    ] = await Promise.all([
      adminApi.users({ page: 1, page_size: 5 }),
      adminApi.users({ status: 'ACTIVE', page: 1, page_size: 1 }),
      adminApi.users({ status: 'DISABLED', page: 1, page_size: 1 }),
      adminApi.companies({ page: 1, page_size: 5 }),
      adminApi.companies({ status: 'ACTIVE', page: 1, page_size: 1 }),
      adminApi.companies({ status: 'DISABLED', page: 1, page_size: 1 }),
      adminApi.jobs({ page: 1, page_size: 5 }),
      adminApi.jobs({ status: 'PUBLISHED', page: 1, page_size: 1 }),
      adminApi.jobs({ status: 'CLOSED', page: 1, page_size: 1 }),
      adminApi.jobs({ status: 'REMOVED', page: 1, page_size: 1 }),
      adminApi.dictionaries(),
    ])
    return {
      recentUsers,
      activeUsers,
      disabledUsers,
      recentCompanies,
      activeCompanies,
      disabledCompanies,
      recentJobs,
      publishedJobs,
      closedJobs,
      removedJobs,
      dictionaries,
    }
  }, [])

  if (state.loading) {
    return (
      <div className="dashboard-page">
        <div className="panel"><Skeleton active paragraph={{ rows: 4 }} /></div>
        <div className="stats-grid">
          {[1, 2, 3, 4].map((item) => <div className="panel" key={item}><Skeleton active paragraph={{ rows: 1 }} /></div>)}
        </div>
      </div>
    )
  }

  if (state.error || !state.data) {
    return <ErrorState message={state.error} onRetry={state.reload} />
  }

  const data = state.data
  const dictCount =
    data.dictionaries.industries.length +
    data.dictionaries.cities.length +
    data.dictionaries.skills.length

  const userTotal = data.recentUsers.total
  const activeUserCount = data.activeUsers.total
  const companyTotal = data.recentCompanies.total
  const jobTotal = data.recentJobs.total

  return (
    <div className="dashboard-page">
      <section className="welcome-banner admin-welcome">
        <div className="welcome-copy">
          <span className="eyebrow light">PLATFORM OPERATIONS</span>
          <h1>平台运营概览</h1>
          <p>管理账号、企业与职位，维护行业、城市和技能字典。管理员不会读取求职者投递简历。</p>
          <div className="welcome-actions">
            <Button className="btn-light" onClick={() => navigate('/admin/users')}>
              用户管理 <ArrowRightOutlined />
            </Button>
            <Button className="btn-ghost-light" onClick={() => navigate('/admin/dictionaries')}>
              字典管理
            </Button>
          </div>
        </div>
        <div className="welcome-decoration"><BarChartOutlined /></div>
      </section>

      <div className="stats-grid">
        <StatCard
          tone="indigo"
          icon={<UserOutlined />}
          label="平台用户"
          value={userTotal}
          hint={`${activeUserCount} 个正常 · ${data.disabledUsers.total} 个禁用`}
        />
        <StatCard
          tone="cyan"
          icon={<ApartmentOutlined />}
          label="入驻企业"
          value={companyTotal}
          hint={`${data.activeCompanies.total} 家运营中 · ${data.disabledCompanies.total} 家停用`}
        />
        <StatCard
          tone="amber"
          icon={<AuditOutlined />}
          label="职位总数"
          value={jobTotal}
          hint={`${data.publishedJobs.total} 个招聘中`}
        />
        <StatCard
          tone="violet"
          icon={<TagsOutlined />}
          label="字典条目"
          value={dictCount}
          hint={`${data.dictionaries.industries.length} 行业 · ${data.dictionaries.cities.length} 城市 · ${data.dictionaries.skills.length} 技能`}
        />
      </div>

      <div className="dashboard-columns">
        <div className="dashboard-col-main">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>最近注册用户</h2>
                <p>按注册时间倒序展示</p>
              </div>
              <Link to="/admin/users" className="text-action">全部用户 <ArrowRightOutlined /></Link>
            </div>
            <div className="admin-list">
              {data.recentUsers.items.map((user) => (
                <div className="admin-list-row" key={user.id}>
                  <span className="admin-avatar">{Array.from(user.email || user.phone || 'U')[0]}</span>
                  <div className="admin-list-main">
                    <strong>{user.email || user.phone || `用户 #${user.id}`}</strong>
                    <span>{USER_ROLE_LABELS[user.role]} · {formatDateTime(user.created_at)}</span>
                  </div>
                  <AccountStatusTag status={user.status} />
                </div>
              ))}
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>最近入驻企业</h2>
                <p>企业资料与公开状态</p>
              </div>
              <Link to="/admin/companies" className="text-action">全部企业 <ArrowRightOutlined /></Link>
            </div>
            <div className="admin-list">
              {data.recentCompanies.items.map((company) => (
                <div className="admin-list-row" key={company.id}>
                  <span className="admin-avatar company">{Array.from(company.name)[0]}</span>
                  <div className="admin-list-main">
                    <strong>{company.name}</strong>
                    <span>{company.industry_name} · {company.city_name} · {company.open_jobs ?? 0} 个在招</span>
                  </div>
                  <CompanyStatusTag status={company.status} />
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="dashboard-col-side">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>职位状态分布</h2>
                <p>实时统计当前职位状态</p>
              </div>
            </div>
            <div className="status-distribution">
              {[
                { label: '招聘中', value: data.publishedJobs.total, color: '#10b981' },
                { label: '已关闭', value: data.closedJobs.total, color: '#64748b' },
                { label: '已下架', value: data.removedJobs.total, color: '#ef4444' },
              ].map((item) => {
                const percent = jobTotal ? Math.round((item.value / jobTotal) * 100) : 0
                return (
                  <div className="distribution-row" key={item.label}>
                    <div><span>{item.label}</span><strong>{item.value}</strong></div>
                    <Progress percent={percent} showInfo={false} strokeColor={item.color} size="small" />
                  </div>
                )
              })}
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>最近职位</h2>
                <p>包含所有状态</p>
              </div>
              <Link to="/admin/jobs" className="text-action">全部</Link>
            </div>
            <div className="notification-mini-list">
              {data.recentJobs.items.map((job) => (
                <div className="mini-job-row static" key={job.id}>
                  <div>
                    <strong>{job.title}</strong>
                    <span>{job.company_name} · {job.city_name}</span>
                  </div>
                  <JobStatusTag status={job.status} />
                </div>
              ))}
            </div>
          </section>

        </aside>
      </div>

      <div className="dashboard-bottom-grid">
          <section className="panel privacy-panel">
            <SafetyCertificateOutlined />
            <div>
              <h3>隐私边界</h3>
              <p>管理员可管理用户、企业与职位，但不提供投递简历读取入口，避免查看求职者隐私内容。</p>
            </div>
          </section>

          <section className="panel quick-links-panel">
            <div className="panel-head"><div><h2>快捷操作</h2></div></div>
            <div className="quick-link-list">
              <Link to="/admin/users"><UserOutlined /> 查询与禁用用户</Link>
              <Link to="/admin/companies"><ApartmentOutlined /> 编辑与停用企业</Link>
              <Link to="/admin/jobs"><AuditOutlined /> 编辑与下架职位</Link>
              <Link to="/admin/dictionaries"><TagsOutlined /> 维护业务字典</Link>
            </div>
          </section>
      </div>
    </div>
  )
}
