import { Button, Result } from 'antd'
import { useNavigate } from 'react-router-dom'

export function NotFoundPage() {
  const navigate = useNavigate()
  return (
    <div className="not-found-page">
      <Result
        status="404"
        title="页面走丢了"
        subTitle="你访问的页面不存在，或者已经被移动。"
        extra={[
          <Button key="home" type="primary" onClick={() => navigate('/')}>
            返回首页
          </Button>,
          <Button key="jobs" onClick={() => navigate('/jobs')}>
            去找职位
          </Button>,
        ]}
      />
    </div>
  )
}
