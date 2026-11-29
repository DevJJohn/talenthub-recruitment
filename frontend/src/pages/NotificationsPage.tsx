import { useEffect, useState } from 'react'
import { App, Button, Pagination, Segmented, Switch } from 'antd'
import {
  BellOutlined,
  CheckCircleOutlined,
  InboxOutlined,
  NotificationOutlined,
  SwapOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { notificationApi } from '@/api/notifications'
import type { NotificationItem } from '@/api/types'
import { useAuth } from '@/auth/AuthContext'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { PageHeader } from '@/components/PageHeader'
import { useAsyncData } from '@/hooks/useAsyncData'
import { isSafeInternalPath } from '@/utils/format'
import { fromNow } from '@/utils/format'
import { notificationsPath } from '@/utils/constants'

const PAGE_SIZE = 10

export function NotificationsPage() {
  const { message } = App.useApp()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [page, setPage] = useState(1)
  const [markingAll, setMarkingAll] = useState(false)

  const state = useAsyncData(
    () => notificationApi.list({ unread_only: unreadOnly, page, page_size: PAGE_SIZE }),
    [unreadOnly, page],
  )

  const unreadState = useAsyncData(() => notificationApi.unreadCount(), [])
  const reloadUnread = unreadState.reload

  useEffect(() => {
    window.addEventListener('notifications:changed', reloadUnread)
    return () => window.removeEventListener('notifications:changed', reloadUnread)
  }, [reloadUnread])

  const notifyChanged = () => {
    window.dispatchEvent(new Event('notifications:changed'))
  }

  const markRead = async (notification: NotificationItem) => {
    if (notification.is_read) return
    try {
      await notificationApi.markRead(notification.id)
      if (unreadOnly) setPage(1)
      state.reload()
      notifyChanged()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '标记已读失败')
    }
  }

  const openNotification = async (notification: NotificationItem) => {
    await markRead(notification)
    if (isSafeInternalPath(notification.link_url)) {
      navigate(notification.link_url)
    }
  }

  const markAll = async () => {
    setMarkingAll(true)
    try {
      const result = await notificationApi.markAllRead()
      setPage(1)
      message.success(result.updated > 0 ? `已将 ${result.updated} 条通知标为已读` : '没有未读通知')
      state.reload()
      notifyChanged()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '操作失败')
    } finally {
      setMarkingAll(false)
    }
  }

  const items = state.data?.items ?? []

  return (
    <div className="dashboard-page">
      <PageHeader
        eyebrow="NOTIFICATION CENTER"
        title="通知中心"
        subtitle="投递到达、简历查看与审核结果都会在这里通知你。"
        extra={
          <Button
            icon={<CheckCircleOutlined />}
            loading={markingAll}
            onClick={markAll}
            disabled={markingAll || (unreadState.loading && !unreadState.data) || unreadState.data?.unread === 0}
          >
            全部标为已读
          </Button>
        }
      />

      <div className="filter-inline panel">
        <div className="filter-inline-left">
          <Segmented
            value={unreadOnly ? 'unread' : 'all'}
            onChange={(value) => {
              setUnreadOnly(value === 'unread')
              setPage(1)
            }}
            options={[
              { value: 'all', label: '全部通知' },
              { value: 'unread', label: '只看未读' },
            ]}
          />
          <span className="muted small-text">共 {state.data?.total ?? 0} 条</span>
        </div>
        <div className="filter-inline-right">
          <span className="muted small-text">只看未读</span>
          <Switch
            checked={unreadOnly}
            onChange={(checked) => {
              setUnreadOnly(checked)
              setPage(1)
            }}
          />
        </div>
      </div>

      {state.loading ? (
        <div className="skeleton-list">
          {[1, 2, 3].map((item) => (
            <div className="panel" key={item}>
              <div className="notification-skeleton-line" />
              <div className="notification-skeleton-line short" />
            </div>
          ))}
        </div>
      ) : state.error ? (
        <ErrorState message={state.error} onRetry={state.reload} />
      ) : items.length > 0 ? (
        <>
          <div className="notification-list">
            {items.map((notification) => (
              <button
                type="button"
                key={notification.id}
                className={`notification-card ${notification.is_read ? '' : 'unread'}`}
                onClick={() => openNotification(notification)}
              >
                <span className={`notification-icon ${notification.type === 'APPLICATION_RECEIVED' ? 'received' : 'status'}`}>
                  {notification.type === 'APPLICATION_RECEIVED' ? <InboxOutlined /> : <SwapOutlined />}
                </span>
                <div className="notification-content">
                  <div className="notification-heading">
                    <h3>{notification.title}</h3>
                    {!notification.is_read && <span className="unread-dot" />}
                    <span className="notification-time">{fromNow(notification.created_at)}</span>
                  </div>
                  <p>{notification.body || '查看详情'}</p>
                  <span className="notification-meta">
                    <NotificationOutlined /> {notification.type === 'APPLICATION_RECEIVED' ? '投递提醒' : '审核结果'}
                  </span>
                </div>
                {!notification.is_read && (
                  <span
                    className="notification-read-action"
                    role="button"
                    tabIndex={0}
                    onClick={(event) => {
                      event.stopPropagation()
                      markRead(notification)
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.stopPropagation()
                        markRead(notification)
                      }
                    }}
                  >
                    标为已读
                  </span>
                )}
              </button>
            ))}
          </div>
          <div className="pagination-wrap">
            <Pagination
              current={page}
              pageSize={PAGE_SIZE}
              total={state.data?.total ?? 0}
              showSizeChanger={false}
              hideOnSinglePage={(state.data?.total ?? 0) <= PAGE_SIZE}
              onChange={setPage}
              showTotal={(count) => `共 ${count} 条通知`}
            />
          </div>
        </>
      ) : (
        <EmptyState
          icon={<BellOutlined />}
          title={unreadOnly ? '没有未读通知' : '暂时没有通知'}
          description={
            user?.role === 'SEEKER'
              ? '投递后企业查看简历、给出审核结果时，你会在这里收到通知。'
              : '收到新投递或审核状态变化时，通知会出现在这里。'
          }
          action={
            unreadOnly ? (
              <Button onClick={() => { setUnreadOnly(false); setPage(1) }}>查看全部通知</Button>
            ) : user?.role === 'SEEKER' ? (
              <Button type="primary" onClick={() => navigate('/jobs')}>去发现职位</Button>
            ) : (
              <Button type="primary" onClick={() => navigate(notificationsPath(user?.role || 'SEEKER'))}>
                刷新
              </Button>
            )
          }
        />
      )}
    </div>
  )
}
