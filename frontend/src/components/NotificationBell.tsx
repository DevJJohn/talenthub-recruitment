import { useCallback, useEffect, useState } from 'react'
import { Badge, Button } from 'antd'
import { BellOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { notificationApi } from '@/api/notifications'
import { useAuth } from '@/auth/AuthContext'
import { notificationsPath } from '@/utils/constants'

export function NotificationBell({ className }: { className?: string }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [count, setCount] = useState(0)

  const load = useCallback(() => {
    if (!user) {
      setCount(0)
      return
    }
    notificationApi
      .unreadCount()
      .then((data) => setCount(data.unread))
      .catch(() => undefined)
  }, [user])

  useEffect(() => {
    load()
    const handler = () => load()
    window.addEventListener('notifications:changed', handler)
    const timer = window.setInterval(load, 60000)
    return () => {
      window.removeEventListener('notifications:changed', handler)
      window.clearInterval(timer)
    }
  }, [load])

  if (!user) return null

  return (
    <Badge count={count} size="small" offset={[-4, 4]} className={className}>
      <Button
        type="text"
        shape="circle"
        className="icon-button"
        icon={<BellOutlined />}
        aria-label="通知中心"
        onClick={() => navigate(notificationsPath(user.role))}
      />
    </Badge>
  )
}
