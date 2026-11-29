import { RocketOutlined } from '@ant-design/icons'
import { Link } from 'react-router-dom'

export function Logo({ to = '/', compact = false }: { to?: string; compact?: boolean }) {
  return (
    <Link to={to} className={`brand ${compact ? 'brand-compact' : ''}`} aria-label="TalentHub 首页">
      <span className="brand-mark">
        <RocketOutlined />
      </span>
      {!compact && (
        <span className="brand-name">
          Talent<span>Hub</span>
        </span>
      )}
    </Link>
  )
}
