import { ArrowRightOutlined, EnvironmentOutlined, TeamOutlined } from '@ant-design/icons'
import { Link } from 'react-router-dom'
import type { CompanySummary } from '@/api/types'
import { CompanyAvatar } from '@/components/CompanyAvatar'
import { COMPANY_SIZE_LABELS } from '@/utils/constants'

export function CompanyCard({ company }: { company: CompanySummary }) {
  return (
    <Link to={`/companies/${company.id}`} className="company-card">
      <div className="company-card-top">
        <CompanyAvatar name={company.name} logoUrl={company.logo_url} size="lg" />
        <div className="company-card-title">
          <h3 title={company.name}>{company.name}</h3>
          <span>{company.industry_name || '行业未设置'}</span>
        </div>
      </div>
      <div className="company-meta">
        <span>
          <EnvironmentOutlined /> {company.city_name || '城市未设置'}
        </span>
        <span>
          <TeamOutlined /> {COMPANY_SIZE_LABELS[company.size_code] || '规模未设置'}
        </span>
      </div>
      <div className="company-card-footer">
        <span className="open-jobs-badge">{company.open_jobs ?? 0} 个在招</span>
        <span className="card-link">查看企业 <ArrowRightOutlined /></span>
      </div>
    </Link>
  )
}
