import type { ReactNode } from 'react'

export function PageHeader({
  title,
  subtitle,
  extra,
  eyebrow,
}: {
  title: ReactNode
  subtitle?: ReactNode
  extra?: ReactNode
  eyebrow?: ReactNode
}) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {extra && <div className="page-heading-extra">{extra}</div>}
    </div>
  )
}

export function SectionTitle({
  title,
  subtitle,
  action,
  eyebrow,
}: {
  title: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  eyebrow?: ReactNode
}) {
  return (
    <div className="section-title">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action && <div className="section-title-action">{action}</div>}
    </div>
  )
}
