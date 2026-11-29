import { apiGet } from '@/api/client'
import type {
  CompanyDetail,
  CompanySummary,
  Dictionaries,
  JobDetail,
  JobSummary,
  Paginated,
} from '@/api/types'

export interface JobSearchParams {
  keyword?: string
  city_id?: number
  salary_min?: number
  salary_max?: number
  job_type?: string
  sort?: 'latest' | 'salary_desc'
  page?: number
  page_size?: number
}

export interface CompanySearchParams {
  keyword?: string
  industry_id?: number
  city_id?: number
  page?: number
  page_size?: number
}

export const publicApi = {
  dictionaries() {
    return apiGet<Dictionaries>('/dictionaries')
  },
  jobs(params: JobSearchParams = {}) {
    return apiGet<Paginated<JobSummary>>('/jobs', params)
  },
  job(id: number) {
    return apiGet<JobDetail>(`/jobs/${id}`)
  },
  companies(params: CompanySearchParams = {}) {
    return apiGet<Paginated<CompanySummary>>('/companies', params)
  },
  company(id: number) {
    return apiGet<CompanyDetail>(`/companies/${id}`)
  },
}
