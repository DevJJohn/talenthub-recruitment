import {
  ArrowRightOutlined,
  ClockCircleOutlined,
  EnvironmentOutlined,
} from '@ant-design/icons'
import { Link } from 'react-router-dom'
import type { JobSummary } from '@/api/types'
import { CompanyAvatar } from '@/components/CompanyAvatar'
import {
  EDUCATION_LABELS,
  EXPERIENCE_LABELS,
  JOB_TYPE_LABELS,
} from '@/utils/constants'
import { formatSalary, fromNow } from '@/utils/format'

export function JobCard({ job }: { job: JobSummary }) {
  return (
    <Link to={`/jobs/${job.id}`} className="job-card">
      <div className="job-card-top">
        <CompanyAvatar name={job.company_name} size="md" />
        <div className="job-card-heading">
          <h3>{job.title}</h3>
          <span className="company-name">{job.company_name || '企业'}</span>
        </div>
        <div className="job-salary">{formatSalary(job.salary_min, job.salary_max)}</div>
      </div>
      <div className="chip-row">
        <span className="soft-chip">
          <EnvironmentOutlined /> {job.city_name || '城市不限'}
        </span>
        <span className="soft-chip">{JOB_TYPE_LABELS[job.job_type]}</span>
        <span className="soft-chip">{EXPERIENCE_LABELS[job.experience_level]}</span>
        <span className="soft-chip">{EDUCATION_LABELS[job.education_level]}</span>
      </div>
      <div className="job-card-footer">
        <span className="muted-inline">
          <ClockCircleOutlined /> {fromNow(job.published_at)}
        </span>
        <span className="card-link">
          查看详情 <ArrowRightOutlined />
        </span>
      </div>
    </Link>
  )
}
