import { apiGet, apiPost, apiPut } from '@/api/client'
import type {
  ApplicationStatus,
  CompanyApplicationDetail,
  CompanyApplicationItem,
  CompanyDetail,
  CompanyJobItem,
  CompanyPayload,
  JobPayload,
  JobStatus,
  Paginated,
  ReviewPayload,
} from '@/api/types'

export interface CompanyJobQuery {
  status?: JobStatus | 'ALL'
  keyword?: string
  page?: number
  page_size?: number
}

export const companyApi = {
  getCompany() {
    return apiGet<CompanyDetail>('/company')
  },
  createCompany(payload: CompanyPayload) {
    return apiPost<CompanyDetail>('/company', payload)
  },
  updateCompany(payload: CompanyPayload) {
    return apiPut<CompanyDetail>('/company', payload)
  },

  jobs(params: CompanyJobQuery = {}) {
    const query: Record<string, string | number> = {}
    if (params.status && params.status !== 'ALL') query.status = params.status
    if (params.keyword) query.keyword = params.keyword
    if (params.page) query.page = params.page
    if (params.page_size) query.page_size = params.page_size
    return apiGet<Paginated<CompanyJobItem>>('/company/jobs', query)
  },
  job(id: number) {
    return apiGet<CompanyJobItem>(`/company/jobs/${id}`)
  },
  createJob(payload: JobPayload) {
    return apiPost<CompanyJobItem>('/company/jobs', payload)
  },
  updateJob(id: number, payload: JobPayload) {
    return apiPut<CompanyJobItem>(`/company/jobs/${id}`, payload)
  },
  closeJob(id: number) {
    return apiPost<CompanyJobItem>(`/company/jobs/${id}/close`)
  },

  applications(params: {
    job_id?: number
    status?: ApplicationStatus | 'ALL'
    pending?: boolean
    page?: number
    page_size?: number
  }) {
    const query: Record<string, string | number> = {}
    if (params.job_id) query.job_id = params.job_id
    if (params.status && params.status !== 'ALL') query.status = params.status
    if (params.pending) query.pending = 1
    if (params.page) query.page = params.page
    if (params.page_size) query.page_size = params.page_size
    return apiGet<Paginated<CompanyApplicationItem>>('/company/applications', query)
  },
  application(id: number) {
    return apiGet<CompanyApplicationDetail>(`/company/applications/${id}`)
  },
  reviewApplication(id: number, payload: ReviewPayload) {
    return apiPut<CompanyApplicationDetail>(`/company/applications/${id}/status`, payload)
  },
}
