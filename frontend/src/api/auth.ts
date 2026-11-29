import { apiGet, apiPost, apiPut } from '@/api/client'
import type { AuthResponse, CurrentUser, UserRole } from '@/api/types'

export interface RegisterPayload {
  email?: string | null
  phone?: string | null
  password: string
  role: Exclude<UserRole, 'ADMIN'>
  full_name?: string | null
}

export const authApi = {
  login(account: string, password: string) {
    return apiPost<AuthResponse>('/auth/login', { account, password })
  },
  register(payload: RegisterPayload) {
    return apiPost<{ user_id: number; role: UserRole }>('/auth/register', payload)
  },
  me() {
    return apiGet<CurrentUser>('/auth/me')
  },
  changePassword(old_password: string, new_password: string) {
    return apiPut<{ session_version: number }>('/auth/password', {
      old_password,
      new_password,
    })
  },
  logout() {
    return apiPost<void>('/auth/logout')
  },
}
