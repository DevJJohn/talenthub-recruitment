import { Skeleton } from 'antd'

export function LoadingGrid({ count = 6, variant = 'card' }: { count?: number; variant?: 'card' | 'list' }) {
  if (variant === 'list') {
    return (
      <div className="skeleton-list">
        {Array.from({ length: count }).map((_, index) => (
          <div className="panel skeleton-panel" key={index}>
            <Skeleton active avatar={{ size: 48, shape: 'square' }} paragraph={{ rows: 2 }} />
          </div>
        ))}
      </div>
    )
  }
  return (
    <div className="cards-grid">
      {Array.from({ length: count }).map((_, index) => (
        <div className="panel skeleton-panel" key={index}>
          <Skeleton active avatar={{ size: 46, shape: 'square' }} paragraph={{ rows: 3 }} />
        </div>
      ))}
    </div>
  )
}
