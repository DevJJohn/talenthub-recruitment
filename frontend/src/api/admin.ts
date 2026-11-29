import { apiDelete, apiGet, apiPost, apiPut } from '@/api/client'
import type {
  AccountStatus,
  AdminCompanyDetail,
  AdminDictionaries,
  AdminDictionaryItem,
  AdminUserDetail,
  CompanyPayload,
  CompanyStatus,
  CompanySummary,
  DictionaryKind,
  JobDetail,
  JobPayload,
  JobStatus,
  JobSummary,
  Paginated,
  User,
  UserRole,
} from '@/api/types'

export const adminApi = {
  users(params: {
    role?: UserRole | 'ALL'
    status?: AccountStatus | 'ALL'
    keyword?: string
    page?: number
    page_size?: number
  }) {
    const query: Record<string, string | number> = {}
    if (params.role && params.role !== 'ALL') query.role = params.role
    if (params.status && params.status !== 'ALL') query.status = params.status
    if (params.keyword) query.keyword = params.keyword
    if (params.page) query.page = params.page
    if (params.page_size) query.page_size = params.page_size
    return apiGet<Paginated<User>>('/admin/users', query)
  },
  user(id: number) {
    return apiGet<AdminUserDetail>(`/admin/users/${id}`)
  },
  setUserStatus(id: number, status: AccountStatus) {
    return apiPut<User>(`/admin/users/${id}/status`, { status })
  },
  resetUserPassword(id: number) {
    return apiPost<{ user_id: number; temporary_password: string; session_version: number }>(
      `/admin/users/${id}/reset-password`,
    )
  },

  companies(params: {
    keyword?: string
    industry_id?: number
    city_id?: number
    status?: CompanyStatus | 'ALL'
    page?: number
    page_size?: number
  }) {
    const query: Record<string, string | number> = {}
    if (params.keyword) query.keyword = params.keyword
    if (params.industry_id) query.industry_id = params.industry_id
    if (params.city_id) query.city_id = params.city_id
    if (params.status && params.status !== 'ALL') query.status = params.status
    if (params.page) query.page = params.page
    if (params.page_size) query.page_size = params.page_size
    return apiGet<Paginated<CompanySummary>>('/admin/companies', query)
  },
  company(id: number) {
    return apiGet<AdminCompanyDetail>(`/admin/companies/${id}`)
  },
  updateCompany(id: number, payload: CompanyPayload) {
    return apiPut<AdminCompanyDetail>(`/admin/companies/${id}`, payload)
  },
  setCompanyStatus(id: number, status: CompanyStatus) {
    return apiPut<CompanySummary>(`/admin/companies/${id}/status`, { status })
  },

  jobs(params: {
    company_id?: number
    status?: JobStatus | 'ALL'
    keyword?: string
    page?: number
    page_size?: number
  }) {
    const query: Record<string, string | number> = {}
    if (params.company_id) query.company_id = params.company_id
    if (params.status && params.status !== 'ALL') query.status = params.status
    if (params.keyword) query.keyword = params.keyword
    if (params.page) query.page = params.page
    if (params.page_size) query.page_size = params.page_size
    return apiGet<Paginated<JobSummary>>('/admin/jobs', query)
  },
  job(id: number) {
    return apiGet<JobDetail>(`/admin/jobs/${id}`)
  },
  updateJob(id: number, payload: JobPayload) {
    return apiPut<JobDetail>(`/admin/jobs/${id}`, payload)
  },
  removeJob(id: number) {
    return apiPost<JobDetail>(`/admin/jobs/${id}/remove`)
  },

  dictionaries() {
    return apiGet<AdminDictionaries>('/admin/dictionaries')
  },
  createDictionary(
    kind: DictionaryKind,
    payload: { name: string; code?: string; is_active?: boolean },
  ) {
    return apiPost<AdminDictionaryItem>(`/admin/dictionaries/${kind}`, payload)
  },
  updateDictionary(
    kind: DictionaryKind,
    id: number,
    payload: { name?: string; code?: string; is_active?: boolean },
  ) {
    return apiPut<AdminDictionaryItem>(`/admin/dictionaries/${kind}/${id}`, payload)
  },
  deleteDictionary(kind: DictionaryKind, id: number) {
    return apiDelete(`/admin/dictionaries/${kind}/${id}`)
  },
}
