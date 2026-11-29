import { Button, Skeleton } from 'antd'
import {
  ArrowLeftOutlined,
  BankOutlined,
  EnvironmentOutlined,
  GlobalOutlined,
  TeamOutlined,
} from '@ant-design/icons'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { publicApi } from '@/api/public'
import { CompanyAvatar } from '@/components/CompanyAvatar'
import { EmptyState } from '@/components/EmptyState'
import { JobCard } from '@/components/JobCard'
import { CompanyStatusTag } from '@/components/StatusTag'
import { useAsyncData } from '@/hooks/useAsyncData'
import { COMPANY_SIZE_LABELS } from '@/utils/constants'

export function CompanyDetailPage() {
  const { id } = useParams()
  const companyId = Number(id)
  const navigate = useNavigate()
  const state = useAsyncData(() => publicApi.company(companyId), [companyId])
  const company = state.data

  if (state.loading) {
    return (
      <div className="container detail-loading">
        <Skeleton active avatar={{ size: 88, shape: 'square' }} paragraph={{ rows: 8 }} />
      </div>
    )
  }

  if (state.error || !company) {
    return (
      <div className="container section-pad">
        <EmptyState
          title="企业不存在或暂不可见"
          description={state.error || '该企业可能已停用，或只对企业所有者/管理员可见。'}
          action={
            <Button type="primary" onClick={() => navigate('/companies')}>
              返回企业列表
            </Button>
          }
        />
      </div>
    )
  }

  const jobsWithCompany = company.jobs.map((job) => ({
    ...job,
    company_name: company.name,
  }))

  return (
    <div className="company-detail-page">
      <section className="company-detail-hero">
        <div className="container">
          <Link to="/companies" className="back-link light">
            <ArrowLeftOutlined /> 返回企业列表
          </Link>
          <div className="company-detail-head">
            <CompanyAvatar name={company.name} logoUrl={company.logo_url} size="xl" />
            <div className="company-detail-copy">
              <div className="company-name-row">
                <h1>{company.name}</h1>
                {company.status !== 'ACTIVE' && <CompanyStatusTag status={company.status} />}
              </div>
              <div className="company-detail-meta">
                <span><BankOutlined /> {company.industry_name || '行业未设置'}</span>
                <span><EnvironmentOutlined /> {company.city_name || '城市未设置'}</span>
                <span><TeamOutlined /> {COMPANY_SIZE_LABELS[company.size_code]}</span>
              </div>
              <div className="company-detail-tags">
                <span className="glass-chip">{company.jobs.length} 个在招职位</span>
                <span className="glass-chip">正在认真招聘</span>
              </div>
            </div>
           {company.website && (
              <a
                href={company.website}
                target="_blank"
                rel="noreferrer"
                className="btn-ghost-light company-site-button"
              >
                <GlobalOutlined /> 企业官网
              </a>
            )}
          </div>
        </div>
      </section>

      <div className="container company-detail-body">
        <section className="panel company-about">
          <h2>企业简介</h2>
          <div className="rich-text">
            {company.description || '这家企业还没有填写简介。'}
          </div>
        </section>

        <div className="results-heading">
          <div>
            <h2>在招职位</h2>
            <p>{company.jobs.length > 0 ? `共 ${company.jobs.length} 个公开职位` : '暂无公开职位'}</p>
          </div>
          <Link to={`/jobs?keyword=${encodeURIComponent(company.name)}`} className="text-action">
            搜索该企业职位
          </Link>
        </div>

        {jobsWithCompany.length > 0 ? (
          <div className="job-list-grid">
            {jobsWithCompany.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="暂无在招职位"
            description="企业发布新职位后会显示在这里。"
            action={
              <Button onClick={() => navigate('/jobs')}>浏览其他职位</Button>
            }
          />
        )}
      </div>
    </div>
  )
}
