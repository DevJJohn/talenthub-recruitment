import { Tag } from 'antd'
import type { ApplicationStatus, CompanyStatus, JobStatus, AccountStatus } from '@/api/types'
import {
  ACCOUNT_STATUS_META,
  APPLICATION_STATUS_META,
  COMPANY_STATUS_META,
  JOB_STATUS_META,
  type StatusMeta,
} from '@/utils/constants'

function Pill({ meta }: { meta: StatusMeta }) {
  return (
    <Tag bordered={false} className={`status-pill tone-${meta.tone}`}>
      <span className="status-dot" />
      {meta.label}
    </Tag>
  )
}

export function ApplicationStatusTag({ status }: { status: ApplicationStatus }) {
  return <Pill meta={APPLICATION_STATUS_META[status]} />
}

export function JobStatusTag({ status }: { status: JobStatus }) {
  return <Pill meta={JOB_STATUS_META[status]} />
}

export function CompanyStatusTag({ status }: { status: CompanyStatus }) {
  return <Pill meta={COMPANY_STATUS_META[status]} />
}

export function AccountStatusTag({ status }: { status: AccountStatus }) {
  return <Pill meta={ACCOUNT_STATUS_META[status]} />
}
