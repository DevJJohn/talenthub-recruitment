import type { ReactNode } from 'react'

export type StatTone = 'indigo' | 'cyan' | 'amber' | 'emerald' | 'rose' | 'violet'

export function StatCard({
  icon,
  label,
  value,
  hint,
  tone = 'indigo',
}: {
  icon: ReactNode
  label: ReactNode
  value: ReactNode
  hint?: ReactNode
  tone?: StatTone
}) {
  return (
    <div className={`stat-card stat-${tone}`}>
      <div className="stat-icon">{icon}</div>
      <div className="stat-body">
        <span className="stat-label">{label}</span>
        <strong className="stat-value">{value}</strong>
        {hint && <span className="stat-hint">{hint}</span>}
      </div>
    </div>
  )
}
