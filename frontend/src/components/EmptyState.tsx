import { Empty } from 'antd'
import type { ReactNode } from 'react'

export function EmptyState({
  title = '暂时没有内容',
  description,
  action,
  icon,
}: {
  title?: ReactNode
  description?: ReactNode
  action?: ReactNode
  icon?: ReactNode
}) {
  return (
    <div className="empty-state">
      {icon ? (
        <div className="empty-icon">{icon}</div>
      ) : (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={null} />
      )}
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action && <div className="empty-action">{action}</div>}
    </div>
  )
}
