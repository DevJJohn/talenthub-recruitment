import axios, { AxiosError, type AxiosRequestConfig } from 'axios'
import type { Envelope } from '@/api/types'
import { clearStoredAuth, getStoredToken } from '@/utils/storage'

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api'

export class ApiError extends Error {
  status: number
  code: number
  details: unknown

  constructor(message: string, status = 0, code = 0, details: unknown = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

const API_MESSAGE_ZH: Record<string, string> = {
  'Invalid account or password': '账号或密码错误',
  'Old password is incorrect': '原密码不正确',
  'Account is disabled': '账号已被禁用，请联系管理员',
  'Job not found': '职位不存在或已不可见',
  'Company not found': '企业不存在或已停用',
  'User not found': '用户不存在',
  'Application not found': '投递记录不存在',
  'This job is not open for applications': '该职位当前不接受投递',
  'Only published jobs can be edited': '只有招聘中的职位可以编辑',
  'Only published jobs can be closed': '只有招聘中的职位可以关闭',
  'Only published jobs can be removed': '只有招聘中的职位可以下架',
}

function localizeMessage(message: string | undefined, status: number): string {
  if (message && API_MESSAGE_ZH[message]) return API_MESSAGE_ZH[message]
  if (message && /[\u4e00-\u9fff]/.test(message)) return message
  if (status === 0) return '无法连接服务器，请检查后端是否运行'
  return message || '请求失败，请稍后重试'
}

const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
})

http.interceptors.request.use((config) => {
  const token = getStoredToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

http.interceptors.response.use(
  (response) => {
    if (response.status === 204 || !response.data) return response
    const payload = response.data as Envelope<unknown>
    if (payload && typeof payload === 'object' && 'code' in payload && payload.code !== 0) {
      return Promise.reject(
        new ApiError(
          localizeMessage(payload.message, response.status),
          response.status,
          payload.code,
          payload.data,
        ),
      )
    }
    return response
  },
  (error: AxiosError<Envelope<unknown>>) => {
    const status = error.response?.status ?? 0
    const payload = error.response?.data
    const message = localizeMessage(payload?.message, status)

    if (status === 401) {
      const url = error.config?.url || ''
      const isCredentialAttempt = url.includes('/auth/login') || url.includes('/auth/register') ||
        (url.includes('/auth/password') && payload?.message === 'Old password is incorrect')
      if (!isCredentialAttempt) {
        clearStoredAuth()
        window.dispatchEvent(new Event('auth:unauthorized'))
        // ProtectedRoute redirects when the auth state becomes empty. A hard
        // location change here would also kick visitors with a stale token out
        // of public pages, and can race with the router's own redirect.
      }
    }

    return Promise.reject(new ApiError(message, status, payload?.code ?? status, payload?.data))
  },
)

function unwrap<T>(response: { status: number; data: unknown }): T {
  if (response.status === 204) return undefined as T
  const body = response.data as Envelope<T>
  return body?.data as T
}

export interface QueryParams {
  [key: string]: string | number | boolean | null | undefined
}

export async function apiGet<T>(url: string, params?: object): Promise<T> {
  const response = await http.get<Envelope<T>>(url, { params })
  return unwrap<T>(response)
}

export async function apiPost<T>(
  url: string,
  body?: unknown,
  config?: AxiosRequestConfig,
): Promise<T> {
  const response = await http.post<Envelope<T>>(url, body, config)
  return unwrap<T>(response)
}

export async function apiPut<T>(url: string, body?: unknown): Promise<T> {
  const response = await http.put<Envelope<T>>(url, body)
  return unwrap<T>(response)
}

export async function apiDelete<T = void>(url: string): Promise<T> {
  const response = await http.delete<Envelope<T>>(url)
  return unwrap<T>(response)
}

export { http }
