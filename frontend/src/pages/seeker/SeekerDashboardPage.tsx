import { Button, Progress, Skeleton } from 'antd'
import {
  ArrowRightOutlined,
  BellOutlined,
  CheckCircleOutlined,
  EyeOutlined,
  FileTextOutlined,
  SendOutlined,
  ThunderboltOutlined,
  UserOutlined,
} from '@ant-design/icons'
import { Link, useNavigate } from 'react-router-dom'
import { seekerApi } from '@/api/seeker'
import { notificationApi } from '@/api/notifications'
import { useAuth } from '@/auth/AuthContext'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { StatCard } from '@/components/StatCard'
import { ApplicationStatusTag } from '@/components/StatusTag'
import { useAsyncData } from '@/hooks/useAsyncData'
import { calculateCompleteness } from '@/utils/profile'
import { formatSalary, fromNow } from '@/utils/format'

export function SeekerDashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()

  const state = useAsyncData(async () => {
    const [
      profile,
      educations,
      experiences,
      skills,
      recentApplications,
      submitted,
      viewed,
      passed,
      unread,
      notifications,
      recommendedJobs,
    ] = await Promise.all([
      seekerApi.getProfile(),
      seekerApi.educations(),
      seekerApi.experiences(),
      seekerApi.skills(),
      seekerApi.applications({ page: 1, page_size: 5 }),
      seekerApi.applications({ status: 'SUBMITTED', page: 1, page_size: 1 }),
      seekerApi.applications({ status: 'VIEWED', page: 1, page_size: 1 }),
      seekerApi.applications({ status: 'PASSED', page: 1, page_size: 1 }),
      notificationApi.unreadCount(),
      notificationApi.list({ page: 1, page_size: 4 }),
      seekerApi.recommendedJobs(6),
    ])
    return {
      profile,
      educations,
      experiences,
      skills,
      recentApplications,
      submitted,
      viewed,
      passed,
      unread,
      notifications,
      recommendedJobs,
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

  const data = state.data
  const completeness = calculateCompleteness(
    data.profile,
    data.educations.length,
    data.experiences.length,
    data.skills.length,
  )
  const displayName = data.profile.full_name || user?.email?.split('@')[0] || '求职者'

  return (
    <div className="dashboard-page">
      <section className="welcome-banner seeker-welcome">
        <div className="welcome-copy">
          <span className="eyebrow light">SEEKER WORKSPACE</span>
          <h1>你好，{displayName}</h1>
          <p>
            {completeness.percent < 100
              ? '把在线简历补充完整，让企业更快看到你的亮点。'
              : '你的在线简历已经很完整，去发现下一份值得投入的工作吧。'}
          </p>
          <div className="welcome-actions">
            <Button className="btn-light" onClick={() => navigate('/jobs')}>
              浏览职位 <ArrowRightOutlined />
            </Button>
            <Button className="btn-ghost-light" onClick={() => navigate('/seeker/resume')}>
              管理简历
            </Button>
          </div>
        </div>
        <div className="welcome-progress">
          <Progress
            type="circle"
            percent={completeness.percent}
            size={128}
            strokeWidth={9}
            strokeColor={{ '0%': '#c4b5fd', '100%': '#ffffff' }}
            trailColor="rgba(255,255,255,0.18)"
            format={(value) => (
              <span className="progress-inner">
                <strong>{value}%</strong>
                <small>资料完整度</small>
              </span>
            )}
          />
        </div>
        <div className="welcome-decoration"><UserOutlined /></div>
      </section>

      <div className="stats-grid">
        <StatCard
          tone="indigo"
          icon={<SendOutlined />}
          label="累计投递"
          value={data.recentApplications.total}
          hint="查看全部投递记录"
        />
        <StatCard
          tone="amber"
          icon={<EyeOutlined />}
          label="等待企业查看"
          value={data.submitted.total + data.viewed.total}
          hint={`${data.submitted.total} 条未查看 · ${data.viewed.total} 条已查看`}
        />
        <StatCard
          tone="emerald"
          icon={<CheckCircleOutlined />}
          label="初筛通过"
          value={data.passed.total}
          hint="PASSED 表示简历初筛通过"
        />
        <StatCard
          tone="rose"
          icon={<BellOutlined />}
          label="未读通知"
          value={data.unread.unread}
          hint="审核结果会在这里提醒"
        />
      </div>

      <div className="dashboard-columns">
        <div className="dashboard-col-main">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>最近投递</h2>
                <p>跟进每一条投递的查看与审核状态</p>
              </div>
              <Link to="/seeker/applications" className="text-action">
                全部投递 <ArrowRightOutlined />
              </Link>
            </div>
            {data.recentApplications.items.length > 0 ? (
              <div className="list-stack">
                {data.recentApplications.items.map((application) => (
                  <Link
                    to={`/seeker/applications/${application.id}`}
                    className="application-row"
                    key={application.id}
                  >
                    <div className="application-row-main">
                      <h3>{application.job_title}</h3>
                      <span>{application.company_name} · {fromNow(application.applied_at)}</span>
                    </div>
                    <ApplicationStatusTag status={application.status} />
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState
                title="还没有投递记录"
                description="先去浏览职位，投出你的第一份简历吧。"
                action={<Button type="primary" onClick={() => navigate('/jobs')}>发现职位</Button>}
              />
            )}
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>为你推荐</h2>
                <p>基于城市、技能、期望薪资、学历与经验的可解释匹配</p>
              </div>
              <Link to="/jobs" className="text-action">
                更多职位 <ArrowRightOutlined />
              </Link>
            </div>
            {data.recommendedJobs.length > 0 ? (
              <div className="recommend-list">
                {data.recommendedJobs.slice(0, 3).map((job) => (
                  <Link to={`/jobs/${job.id}`} className="recommend-row" key={job.id}>
                    <div className={`match-score-badge ${job.match_score >= 80 ? 'high' : job.match_score >= 60 ? 'mid' : 'low'}`}>
                      <strong>{job.match_score}</strong>
                      <span>匹配度</span>
                    </div>
                    <div className="recommend-main">
                      <div className="recommend-title-row">
                        <strong>{job.title}</strong>
                        <span>{formatSalary(job.salary_min, job.salary_max)}</span>
                      </div>
                      <span className="recommend-meta">
                        {job.company_name} · {job.city_name} · {job.job_type === 'FULL_TIME' ? '全职' : job.job_type === 'PART_TIME' ? '兼职' : job.job_type === 'INTERNSHIP' ? '实习' : '合同制'}
                      </span>
                      <div className="match-reasons">
                        {job.match_reasons.map((reason) => (
                          <span key={reason}>{reason}</span>
                        ))}
                      </div>
                    </div>
                    <ArrowRightOutlined className="recommend-arrow" />
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState
                title="暂无推荐职位"
                description="完善城市、技能与期望薪资后，再来看看与你匹配的机会。"
                action={<Button onClick={() => navigate('/seeker/profile')}>完善求职期望</Button>}
              />
            )}
          </section>
        </div>

        <aside className="dashboard-col-side">
          <section className="panel profile-completeness-card">
            <div className="panel-head">
              <div>
                <h2>简历完整度</h2>
                <p>完整资料更容易被企业看见</p>
              </div>
              <span className="completeness-value">{completeness.percent}%</span>
            </div>
            <Progress
              percent={completeness.percent}
              showInfo={false}
              strokeColor={{ '0%': '#6366f1', '100%': '#a855f7' }}
              trailColor="#eef2ff"
            />
            <div className="checklist">
              {completeness.items.map((item) => (
                <Link
                  to={item.path}
                  key={item.label}
                  className={`checklist-item ${item.done ? 'done' : ''}`}
                >
                  <span className="checklist-dot">{item.done ? <CheckCircleOutlined /> : null}</span>
                  <span>
                    <strong>{item.label}</strong>
                    <small>{item.hint}</small>
                  </span>
                </Link>
              ))}
            </div>
            <Button block onClick={() => navigate('/seeker/resume')}>
              完善我的简历
            </Button>
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>最新通知</h2>
                <p>审核结果与平台消息</p>
              </div>
              <Link to="/seeker/notifications" className="text-action">
                全部
              </Link>
            </div>
            {data.notifications.items.length > 0 ? (
              <div className="notification-mini-list">
                {data.notifications.items.map((notification) => (
                  <Link
                    to="/seeker/notifications"
                    key={notification.id}
                    className={`notification-mini ${notification.is_read ? '' : 'unread'}`}
                  >
                    <span className="notification-mini-icon"><BellOutlined /></span>
                    <div>
                      <strong>{notification.title}</strong>
                      <p>{notification.body}</p>
                      <span>{fromNow(notification.created_at)}</span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState title="暂无通知" description="审核结果会第一时间通知你。" />
            )}
          </section>

        </aside>
      </div>

      <div className="dashboard-bottom-grid single">
          <section className="panel quick-links-panel">
            <div className="panel-head">
              <div>
                <h2>快捷入口</h2>
              </div>
            </div>
            <div className="quick-link-list">
              <Link to="/seeker/profile"><UserOutlined /> 编辑个人资料</Link>
              <Link to="/seeker/resume"><FileTextOutlined /> 管理教育与经历</Link>
              <Link to="/seeker/applications"><SendOutlined /> 查看投递进度</Link>
              <Link to="/jobs"><ThunderboltOutlined /> 发现新职位</Link>
            </div>
          </section>
      </div>
    </div>
  )
}
