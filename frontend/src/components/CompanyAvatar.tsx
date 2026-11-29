import { Avatar } from 'antd'
import { getInitial } from '@/utils/format'

const PALETTES = [
  ['#6366f1', '#a855f7'],
  ['#0ea5e9', '#22d3ee'],
  ['#f97316', '#facc15'],
  ['#10b981', '#84cc16'],
  ['#ec4899', '#f43f5e'],
  ['#8b5cf6', '#6366f1'],
]

function paletteFor(name: string): string[] {
  let hash = 0
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) % 100000
  return PALETTES[hash % PALETTES.length]
}

export function CompanyAvatar({
  name,
  logoUrl,
  size = 'md',
}: {
  name?: string | null
  logoUrl?: string | null
  size?: 'sm' | 'md' | 'lg' | 'xl'
}) {
  const safeName = name || '企业'
  const [from, to] = paletteFor(safeName)
  const style = { background: `linear-gradient(135deg, ${from}, ${to})` }
  return (
    <Avatar
      shape="square"
      size={size === 'sm' ? 36 : size === 'md' ? 46 : size === 'lg' ? 64 : 88}
      src={logoUrl || undefined}
      style={{ ...style, flexShrink: 0, borderRadius: 14, fontWeight: 700 }}
      className={`company-avatar company-avatar-${size}`}
    >
      {getInitial(safeName)}
    </Avatar>
  )
}
