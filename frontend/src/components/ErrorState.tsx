import { Button, Result } from 'antd'
import { ReloadOutlined } from '@ant-design/icons'

export function ErrorState({
  message,
  onRetry,
  title = '加载失败',
}: {
  message?: string | null
  onRetry?: () => void
  title?: string
}) {
  return (
    <Result
      status="warning"
      title={title}
      subTitle={message || '请检查网络或稍后重试'}
      extra={
        onRetry ? (
          <Button icon={<ReloadOutlined />} onClick={onRetry} type="primary">
            重新加载
          </Button>
        ) : undefined
      }
    />
  )
}
