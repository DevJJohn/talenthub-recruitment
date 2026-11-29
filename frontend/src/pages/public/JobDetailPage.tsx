import { App, Button, Skeleton } from 'antd'
import {
  ArrowLeftOutlined,
  BankOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  EnvironmentOutlined,
  GlobalOutlined,
  SafetyCertificateOutlined,
  SendOutlined,
  TeamOutlined,
} from '@ant-design/icons'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { publicApi } from '@/api/public'
import { seekerApi } from '@/api/seeker'
import { useAuth } from '@/auth/AuthContext'
import { CompanyAvatar } from '@/components/CompanyAvatar'
import { EmptyState } from '@/components/EmptyState'
import { ApplicationStatusTag, JobStatusTag } from '@/components/StatusTag'
import { useAsyncData } from '@/hooks/useAsyncData'
import {
  COMPANY_SIZE_LABELS,
  EDUCATION_LABELS,
  EXPERIENCE_LABELS,
  JOB_TYPE_LABELS,
} from '@/utils/constants'
import { formatDateTime, formatSalary } from '@/utils/format'

export function JobDetailPage() {
  const { id } = useParams()
  const jobId = Number(id)
  const navigate = useNavigate()
  const { user } = useAuth()
  const { message, modal } = App.useApp()

  const state = useAsyncData(() => publicApi.job(jobId), [jobId])
  const job = state.data

  const goLogin = () => {
    navigate(`/login?redirect=${encodeURIComponent(`/jobs/${jobId}`)}`)
  }

  const apply = () => {
    if (!job) return
    if (!user) {
      message.info('登录后即可投递该职位')
      goLogin()
      return
    }
    if (user.role !== 'SEEKER') {
      message.warning('只有求职者账号可以投递职位')
      return
    }
    modal.confirm({
      title: `确认投递「${job.title}」？`,
      content: '系统会使用你当前最新的资料、教育、经历和技能生成简历快照，投递后不可撤回。',
      okText: '确认投递',
      cancelText: '再想想',
      centered: true,
      onOk: async () => {
        try {
          await seekerApi.apply(job.id)
          message.success('投递成功，企业已收到你的简历')
          state.reload()
        } catch (error) {
          message.error(error instanceof Error ? error.message : '投递失败，请稍后重试')
          throw error
        }
      },
    })
  }

  if (state.loading) {
    return (
      <div className="container detail-loading">
        <Skeleton active paragraph={{ rows: 10 }} />
      </div>
    )
  }

  if (state.error || !job) {
    return (
      <div className="container section-pad">
        <EmptyState
          title="职位不存在或暂不可见"
          description={state.error || '该职位可能已关闭，或仅对企业所有者/管理员可见。'}
          action={
            <Button type="primary" onClick={() => navigate('/jobs')}>
              返回职位列表
            </Button>
          }
        />
      </div>
    )
  }

  const renderApplyArea = () => {
    if (job.has_applied) {
      return (
        <div className="applied-box">
          <span className="applied-icon">
            <CheckCircleOutlined />
          </span>
          <div>
            <strong>你已投递该职位</strong>
            <span className="applied-status-row">
              当前状态 {job.application_status && <ApplicationStatusTag status={job.application_status} />}
            </span>
          </div>
          <Link to="/seeker/applications">
            <Button block>查看我的投递</Button>
          </Link>
        </div>
      )
    }
    if (!user) {
      return (
        <Button type="primary" size="large" block className="btn-gradient" onClick={goLogin}>
          登录后投递
        </Button>
      )
    }
    if (user.role !== 'SEEKER') {
      return (
        <Button size="large" block disabled>
          仅求职者账号可投递
        </Button>
      )
    }
    return (
      <Button
        type="primary"
        size="large"
        block
        className="btn-gradient"
        icon={<SendOutlined />}
        disabled={!job.can_apply}
        onClick={apply}
      >
        {job.can_apply ? '立即投递' : '该职位暂不可投递'}
      </Button>
    )
  }

  return (
    <div className="detail-page">
      <section className="detail-hero">
        <div className="container">
          <Link to="/jobs" className="back-link">
            <ArrowLeftOutlined /> 返回职位列表
          </Link>
          <div className="detail-hero-card">
            <div className="detail-hero-main">
              <CompanyAvatar
                name={job.company.name}
                logoUrl={job.company.logo_url}
                size="xl"
              />
              <div className="detail-hero-copy">
                <div className="detail-title-line">
                  <h1>{job.title}</h1>
                  {job.status !== 'PUBLISHED' && <JobStatusTag status={job.status} />}
                </div>
                <div className="detail-company-line">
                  <Link to={`/companies/${job.company.id}`}>{job.company.name}</Link>
                  <span className="dot-separator" />
                  <span>
                    <EnvironmentOutlined /> {job.city_name}
                  </span>
                  <span className="dot-separator" />
                  <span>
                    <ClockCircleOutlined /> {formatDateTime(job.published_at)} 发布于
                  </span>
                </div>
                <div className="chip-row">
                  <span className="soft-chip strong">{JOB_TYPE_LABELS[job.job_type]}</span>
                  <span className="soft-chip">{EXPERIENCE_LABELS[job.experience_level]}</span>
                  <span className="soft-chip">{EDUCATION_LABELS[job.education_level]}</span>
                  <span className="soft-chip">
                    {job.company.industry_name || '行业未设置'}
                  </span>
                </div>
              </div>
            </div>
            <div className="detail-hero-side">
              <span className="detail-salary">{formatSalary(job.salary_min, job.salary_max)}</span>
              <span className="detail-salary-note">人民币 · 月薪</span>
              {renderApplyArea()}
            </div>
          </div>
        </div>
      </section>

      <div className="container detail-grid">
        <div className="detail-main">
          <section className="panel detail-section">
            <h2>职位描述</h2>
            <div className="rich-text">{job.description}</div>
          </section>
          <section className="panel detail-section">
            <h2>任职要求</h2>
            {job.requirements ? (
              <div className="rich-text">{job.requirements}</div>
            ) : (
              <p className="muted">企业暂未填写具体任职要求。</p>
            )}
          </section>
          <section className="panel detail-section">
            <h2>职位信息</h2>
            <div className="info-grid">
              <div className="info-item">
                <span className="info-icon"><BankOutlined /></span>
                <div><span>所属企业</span><strong>{job.company.name}</strong></div>
              </div>
              <div className="info-item">
                <span className="info-icon"><TeamOutlined /></span>
                <div><span>团队规模</span><strong>{COMPANY_SIZE_LABELS[job.company.size_code]}</strong></div>
              </div>
              <div className="info-item">
                <span className="info-icon"><EnvironmentOutlined /></span>
                <div><span>工作城市</span><strong>{job.city_name}</strong></div>
              </div>
              <div className="info-item">
                <span className="info-icon"><CalendarOutlined /></span>
                <div><span>职位状态</span><strong>{job.status === 'PUBLISHED' ? '招聘中' : '暂不公开'}</strong></div>
              </div>
            </div>
          </section>
        </div>

        <aside className="detail-aside">
          <section className="panel company-side-card">
            <div className="company-side-head">
              <CompanyAvatar
                name={job.company.name}
                logoUrl={job.company.logo_url}
                size="lg"
              />
              <div>
                <h3>{job.company.name}</h3>
                <span>{job.company.industry_name || '行业未设置'}</span>
              </div>
            </div>
            <p>{job.company.description || '这家企业还没有填写简介。'}</p>
            <div className="company-side-meta">
              <span><EnvironmentOutlined /> {job.company.city_name || '所在地未设置'}</span>
              <span><TeamOutlined /> {COMPANY_SIZE_LABELS[job.company.size_code]}</span>
            </div>
            {job.company.website && (
              <a
                className="company-website"
                href={job.company.website}
                target="_blank"
                rel="noreferrer"
              >
                <GlobalOutlined /> 访问企业官网
              </a>
            )}
            <Link to={`/companies/${job.company.id}`}>
              <Button block>查看企业与在招职位</Button>
            </Link>
          </section>

          <section className="panel apply-side-card">
            <h3>对这个职位感兴趣？</h3>
            <p>投递前请确认在线简历已完善，企业看到的是投递当时的简历快照。</p>
            {renderApplyArea()}
            {user?.role === 'SEEKER' && (
              <Link to="/seeker/resume" className="side-link">
                先去完善在线简历
              </Link>
            )}
          </section>

          <div className="tip-card">
            <SafetyCertificateOutlined />
            <div>
              <strong>求职安全提示</strong>
              <p>平台不会以任何名义向求职者收取费用。请勿向企业提供银行卡、验证码等敏感信息。</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
