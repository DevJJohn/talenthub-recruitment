import { Button, Skeleton } from 'antd'
import {
  ArrowRightOutlined,
  BellOutlined,
  CheckCircleOutlined,
  EyeOutlined,
  FileSearchOutlined,
  PlusOutlined,
  ProjectOutlined,
  SendOutlined,
  TeamOutlined,
} from '@ant-design/icons'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError } from '@/api/client'
import { companyApi } from '@/api/company'
import { notificationApi } from '@/api/notifications'
import type {
  CompanyApplicationItem,
  CompanyDetail,
  CompanyJobItem,
  NotificationItem,
  Paginated,
} from '@/api/types'
import { CompanyAvatar } from '@/components/CompanyAvatar'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { StatCard } from '@/components/StatCard'
import { ApplicationStatusTag, CompanyStatusTag, JobStatusTag } from '@/components/StatusTag'
import { useAsyncData } from '@/hooks/useAsyncData'
import { COMPANY_SIZE_LABELS } from '@/utils/constants'
import { formatSalary, fromNow } from '@/utils/format'

interface CompanyDashboardData {
  company: CompanyDetail
  publishedJobs: Paginated<CompanyJobItem>
  allJobs: Paginated<CompanyJobItem>
  applications: Paginated<CompanyApplicationItem>
  pending: Paginated<CompanyApplicationItem>
  unread: { unread: number }
  notifications: Paginated<NotificationItem>
}

type CompanyDashboardState = { company: null } | CompanyDashboardData

export function CompanyDashboardPage() {
  const navigate = useNavigate()

  const state = useAsyncData<CompanyDashboardState>(async () => {
    let company: CompanyDetail | null = null
    try {
      company = await companyApi.getCompany()
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 404)) throw error
    }
    if (!company) return { company: null }

    const [publishedJobs, allJobs, applications, pending, unread, notifications] =
      await Promise.all([
        companyApi.jobs({ status: 'PUBLISHED', page: 1, page_size: 1 }),
        companyApi.jobs({ page: 1, page_size: 4 }),
        companyApi.applications({ page: 1, page_size: 5 }),
        companyApi.applications({ pending: true, page: 1, page_size: 3 }),
        notificationApi.unreadCount(),
        notificationApi.list({ page: 1, page_size: 4 }),
      ])
    return {
      company,
      publishedJobs,
      allJobs,
      applications,
      pending,
      unread,
      notifications,
    }
  }, [])

  if (state.loading) {
    return (
      <div className="dashboard-page">
        <div className="panel"><Skeleton active paragraph={{ rows: 4 }} /></div>
        <div className="stats-grid">
          {[1, 2, 3, 4].map((item) => (
            <div className="panel" key={item}><Skeleton active paragraph={{ rows: 1 }} /></div>
          ))}
        </div>
      </div>
    )
  }

  if (state.error || !state.data) {
    return <ErrorState message={state.error} onRetry={state.reload} />
  }

  const snapshot = state.data
  if (!snapshot.company) {
    return (
      <div className="dashboard-page">
        <div className="onboarding-panel">
          <div className="onboarding-icon"><ProjectOutlined /></div>
          <span className="eyebrow">GET STARTED</span>
          <h1>先创建企业资料，开始招聘</h1>
          <p>
            企业资料会展示在公开企业页和职位详情中。创建后即可发布职位、接收投递并进行初筛。
          </p>
          <div className="onboarding-steps">
            <div><span>01</span><strong>完善企业资料</strong><p>名称、行业、城市与团队规模</p></div>
            <div><span>02</span><strong>创建并发布职位</strong><p>保存后立即出现在公开职位页</p></div>
            <div><span>03</span><strong>查看简历并初筛</strong><p>打开投递详情后给出结果</p></div>
          </div>
          <Button type="primary" size="large" className="btn-gradient" onClick={() => navigate('/company/profile')}>
            创建企业资料 <ArrowRightOutlined />
          </Button>
        </div>
      </div>
    )
  }

  const data: CompanyDashboardData = snapshot
  const company = snapshot.company
  const publicOpenJobCount = company.status === 'ACTIVE' ? data.publishedJobs.total : 0
  const hasPublicJobs = company.status === 'ACTIVE' && company.jobs.some((job) => job.status === 'PUBLISHED')

  return (
    <div className="dashboard-page">
      <section className="welcome-banner company-welcome">
        <div className="welcome-copy">
          <span className="eyebrow light">COMPANY WORKSPACE</span>
          <div className="welcome-title-row">
            <h1>{company.name}</h1>
            <CompanyStatusTag status={company.status} />
          </div>
          <p>
            {company.status === 'ACTIVE'
              ? '持续维护职位与投递反馈，让合适的人更快找到你。'
              : '企业当前处于停用状态，公开页面与职位将暂时隐藏。'}
          </p>
          <div className="welcome-actions">
            <Button className="btn-light" onClick={() => navigate('/company/jobs')}>
              <PlusOutlined /> 管理职位
            </Button>
            <Button className="btn-ghost-light" onClick={() => navigate('/company/applications')}>
              处理投递
            </Button>
          </div>
        </div>
        <div className="company-welcome-brand">
          <CompanyAvatar name={company.name} logoUrl={company.logo_url} size="xl" />
          <div>
            <strong>{company.industry_name || '行业未设置'}</strong>
            <span>{company.city_name || '城市未设置'} · {COMPANY_SIZE_LABELS[company.size_code]}</span>
          </div>
        </div>
        <div className="welcome-decoration"><TeamOutlined /></div>
      </section>

      <div className="stats-grid">
        <StatCard
          tone="indigo"
          icon={<ProjectOutlined />}
          label="公开在招职位"
          value={publicOpenJobCount}
          hint={company.status === 'ACTIVE' ? `全部职位 ${data.allJobs.total} 个` : '企业已停用，职位暂不公开'}
        />
        <StatCard
          tone="cyan"
          icon={<SendOutlined />}
          label="累计收到投递"
          value={data.applications.total}
          hint="来自本企业所有职位"
        />
        <StatCard
          tone="amber"
          icon={<EyeOutlined />}
          label="待审核投递"
          value={data.pending.total}
          hint="尚未查看或已查看但未审核"
        />
        <StatCard
          tone="rose"
          icon={<BellOutlined />}
          label="未读通知"
          value={data.unread.unread}
          hint="新投递会实时通知"
        />
      </div>

      <div className="dashboard-columns">
        <div className="dashboard-col-main">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>最新投递</h2>
                <p>打开简历后可进行初筛</p>
              </div>
              <Link to="/company/applications" className="text-action">
                全部投递 <ArrowRightOutlined />
              </Link>
            </div>
            {data.applications.items.length > 0 ? (
              <div className="list-stack">
                {data.applications.items.map((application) => (
                  <Link
                    to={`/company/applications/${application.id}`}
                    className={`application-row ${application.unread ? 'unread' : ''}`}
                    key={application.id}
                  >
                    <span className="candidate-mark">{Array.from(application.seeker_name)[0]}</span>
                    <div className="application-row-main">
                      <h3>{application.seeker_name}</h3>
                      <span>{application.job_title} · {fromNow(application.applied_at)}</span>
                    </div>
                    <ApplicationStatusTag status={application.status} />
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState
                title="还没有收到投递"
                description="发布职位后，求职者的投递会出现在这里。"
                action={<Button type="primary" onClick={() => navigate('/company/jobs')}>管理职位</Button>}
              />
            )}
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>职位概览</h2>
                <p>最近创建或更新的职位</p>
              </div>
              <Link to="/company/jobs" className="text-action">
                职位管理 <ArrowRightOutlined />
              </Link>
            </div>
            {data.allJobs.items.length > 0 ? (
              <div className="mini-job-list">
                {data.allJobs.items.map((job) => (
                  <Link to="/company/jobs" className="mini-job-row" key={job.id}>
                    <div>
                      <strong>{job.title}</strong>
                      <span>{job.city_name} · {job.applications_count} 份投递</span>
                    </div>
                    <JobStatusTag status={job.status} />
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState
                title="还没有职位"
                description="创建并发布第一个职位，即可开始接收投递。"
                action={<Button type="primary" onClick={() => navigate('/company/jobs')}>发布职位</Button>}
              />
            )}
          </section>
        </div>

        <aside className="dashboard-col-side">
          <section className="panel company-summary-card">
            <div className="company-summary-head">
              <CompanyAvatar name={company.name} logoUrl={company.logo_url} size="lg" />
              <div>
                <h3>{company.name}</h3>
                <span>{company.industry_name}</span>
              </div>
            </div>
            <div className="account-info-list compact">
              <div><span>所在城市</span><strong>{company.city_name || '未设置'}</strong></div>
              <div><span>团队规模</span><strong>{COMPANY_SIZE_LABELS[company.size_code]}</strong></div>
              <div><span>公开在招职位</span><strong>{publicOpenJobCount} 个</strong></div>
            </div>
            <Button block onClick={() => navigate('/company/profile')}>编辑企业资料</Button>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>最新通知</h2>
                <p>新投递与审核动态</p>
              </div>
              <Link to="/company/notifications" className="text-action">全部</Link>
            </div>
            {data.notifications.items.length > 0 ? (
              <div className="notification-mini-list">
                {data.notifications.items.map((notification) => (
                  <Link
                    to="/company/notifications"
                    key={notification.id}
                    className={`notification-mini ${notification.is_read ? '' : 'unread'}`}
                  >
                    <span className="notification-mini-icon"><FileSearchOutlined /></span>
                    <div>
                      <strong>{notification.title}</strong>
                      <p>{notification.body}</p>
                      <span>{fromNow(notification.created_at)}</span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState title="暂无通知" description="收到新投递后会在这里提醒你。" />
            )}
          </section>

        </aside>
      </div>

      <div className={`dashboard-bottom-grid ${hasPublicJobs ? '' : 'single'}`}>
        {hasPublicJobs && (
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>公开在招职位</h2>
                <p>这些职位正在公开页面展示</p>
              </div>
              <Link to="/jobs" className="text-action">浏览职位广场</Link>
            </div>
            <div className="inline-job-strip">
              {company.jobs
                .filter((job) => job.status === 'PUBLISHED')
                .slice(0, 4)
                .map((job) => (
                  <Link to={`/jobs/${job.id}`} key={job.id} className="inline-job-chip">
                    <strong>{job.title}</strong>
                    <span>{formatSalary(job.salary_min, job.salary_max)}</span>
                  </Link>
                ))}
            </div>
          </section>
        )}
        <section className="panel quick-links-panel">
          <div className="panel-head"><div><h2>快捷入口</h2></div></div>
          <div className="quick-link-list">
            <Link to="/company/jobs?create=1"><PlusOutlined /> 发布新职位</Link>
            <Link to="/company/applications?pending=1"><CheckCircleOutlined /> 处理待审核投递</Link>
            <Link to="/company/profile"><TeamOutlined /> 更新企业资料</Link>
            <Link to="/"><ArrowRightOutlined /> 查看公开企业页</Link>
          </div>
        </section>
      </div>

    </div>
  )
}
