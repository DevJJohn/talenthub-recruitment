import { apiGet, apiPut } from '@/api/client'
import type { NotificationItem, Paginated } from '@/api/types'

export const notificationApi = {
  list(params: { unread_only?: boolean; page?: number; page_size?: number }) {
    const query: Record<string, string | number | boolean> = {}
    if (params.unread_only) query.unread_only = true
    if (params.page) query.page = params.page
    if (params.page_size) query.page_size = params.page_size
    return apiGet<Paginated<NotificationItem>>('/notifications', query)
  },
  unreadCount() {
    return apiGet<{ unread: number }>('/notifications/unread-count')
  },
  markRead(id: number) {
    return apiPut<NotificationItem>(`/notifications/${id}/read`)
  },
  markAllRead() {
    return apiPut<{ updated: number }>('/notifications/read-all')
  },
}
