export type UserRole = 'SEEKER' | 'COMPANY' | 'ADMIN'
export type AccountStatus = 'ACTIVE' | 'DISABLED'
export type CompanyStatus = 'ACTIVE' | 'DISABLED'
export type JobStatus = 'PUBLISHED' | 'CLOSED' | 'REMOVED'
export type JobType = 'FULL_TIME' | 'PART_TIME' | 'INTERNSHIP' | 'CONTRACT'
export type ExperienceLevel =
  | 'ANY'
  | 'FRESH_GRAD'
  | 'LT_1'
  | 'Y1_3'
  | 'Y3_5'
  | 'Y5_10'
  | 'GT_10'
export type EducationLevel = 'ANY' | 'COLLEGE' | 'BACHELOR' | 'MASTER' | 'PHD'
export type CompanySize = 'LT_20' | 'S20_99' | 'S100_499' | 'S500_999' | 'S1000_PLUS'
export type ApplicationStatus = 'SUBMITTED' | 'VIEWED' | 'PASSED' | 'REJECTED'
export type NotificationType = 'APPLICATION_RECEIVED' | 'APPLICATION_STATUS_CHANGED'
export type DictionaryKind = 'industries' | 'cities' | 'skills'

export interface Envelope<T> {
  code: number
  message: string
  data: T
}

export interface Paginated<T> {
  items: T[]
  total: number
  page: number
  page_size: number
}

export interface User {
  id: number
  email: string | null
  phone: string | null
  role: UserRole
  status: AccountStatus
  created_at?: string
  updated_at?: string
}

export interface AuthResponse {
  access_token: string
  token_type: string
  expires_in: number
  user: Pick<User, 'id' | 'email' | 'phone' | 'role' | 'status'>
}

export interface SeekerProfile {
  user_id: number
  email: string | null
  account_phone?: string | null
  full_name: string | null
  phone: string | null
  city_id: number | null
  city_name: string | null
  education_level: EducationLevel
  work_years: number
  expected_salary_min: number | null
  expected_salary_max: number | null
  self_intro: string | null
  created_at?: string
  updated_at?: string
}

export interface CurrentUser extends User {
  profile?: {
    full_name: string | null
    phone: string | null
    city_id: number | null
    city_name: string | null
    education_level: EducationLevel
    work_years: number
    expected_salary_min: number | null
    expected_salary_max: number | null
    self_intro: string | null
  }
  company?: {
    id: number
    name: string
    status: CompanyStatus
    industry_name: string | null
    city_name: string | null
  }
}

export interface DictionaryItem {
  id: number
  name: string
  code?: string
}

export interface AdminDictionaryItem extends DictionaryItem {
  is_active: boolean
}

export interface Dictionaries {
  industries: DictionaryItem[]
  cities: DictionaryItem[]
  skills: DictionaryItem[]
  job_types: JobType[]
  experience_levels: ExperienceLevel[]
  education_levels: EducationLevel[]
  company_sizes: CompanySize[]
}

export interface AdminDictionaries {
  industries: AdminDictionaryItem[]
  cities: AdminDictionaryItem[]
  skills: AdminDictionaryItem[]
  job_types: JobType[]
  experience_levels: ExperienceLevel[]
  education_levels: EducationLevel[]
  company_sizes: CompanySize[]
}

export interface CompanySummary {
  id: number
  name: string
  industry_id: number
  industry_name: string | null
  city_id: number
  city_name: string | null
  size_code: CompanySize
  logo_url: string | null
  status: CompanyStatus
  open_jobs: number | null
}

export interface CompanyDetail {
  id: number
  name: string
  logo_url: string | null
  industry_id: number
  industry_name: string | null
  city_id: number
  city_name: string | null
  size_code: CompanySize
  website: string | null
  description: string | null
  status: CompanyStatus
  created_at: string
  updated_at: string
  jobs: JobSummary[]
  owner_user_id?: number
  owner_email?: string | null
}

export interface AdminCompanyDetail extends CompanyDetail {
  owner_user_id?: number
  owner_email?: string | null
}

export interface JobSummary {
  id: number
  title: string
  company_id: number
  company_name: string | null
  city_id: number
  city_name: string | null
  salary_min: number
  salary_max: number
  job_type: JobType
  experience_level: ExperienceLevel
  education_level: EducationLevel
  status: JobStatus
  published_at: string | null
}

export interface JobCompanyInfo {
  id: number
  name: string
  logo_url: string | null
  industry_id: number
  industry_name: string | null
  city_id: number
  city_name: string | null
  size_code: CompanySize
  website: string | null
  description: string | null
  status: CompanyStatus
}

export interface RecommendedJob extends JobSummary {
  match_score: number
  match_reasons: string[]
}

export interface JobDetail {
  id: number
  title: string
  company_id: number
  city_id: number
  city_name: string | null
  salary_min: number
  salary_max: number
  job_type: JobType
  experience_level: ExperienceLevel
  education_level: EducationLevel
  description: string
  requirements: string | null
  status: JobStatus
  published_at: string | null
  closed_at: string | null
  created_at: string
  updated_at: string
  company: JobCompanyInfo
  can_apply: boolean
  has_applied: boolean
  application_id: number | null
  application_status: ApplicationStatus | null
}

export interface CompanyJobItem extends JobSummary {
  description: string
  requirements: string | null
  closed_at: string | null
  created_at: string
  updated_at: string
  applications_count: number
}

export interface EducationItem {
  id: number
  school: string
  major: string | null
  degree: EducationLevel
  start_date: string
  end_date: string | null
  description: string | null
  sort_order: number
}

export interface ExperienceItem {
  id: number
  company_name: string
  position: string
  start_date: string
  end_date: string | null
  description: string | null
  is_internship: boolean
  sort_order: number
}

export interface SkillItem {
  skill_id: number
  name: string
}

export interface ApplicationHistoryItem {
  id: number
  from_status: ApplicationStatus | null
  to_status: ApplicationStatus
  changed_by: number
  note: string | null
  created_at: string
}

export interface SnapshotEducation {
  id?: number
  school: string
  major: string | null
  degree: EducationLevel
  start_date: string
  end_date: string | null
  description: string | null
  sort_order?: number
}

export interface SnapshotExperience {
  id?: number
  company_name: string
  position: string
  start_date: string
  end_date: string | null
  description: string | null
  is_internship: boolean
  sort_order?: number
}

export interface ResumeSnapshot {
  profile: {
    full_name: string | null
    phone: string | null
    city_id: number | null
    city: string | null
    education_level: EducationLevel
    work_years: number | null
    self_intro: string | null
  }
  education: SnapshotEducation[]
  experience: SnapshotExperience[]
  skills: SkillItem[]
}

export interface SeekerApplicationItem {
  id: number
  job_id: number
  job_title: string
  company_id: number
  company_name: string
  status: ApplicationStatus
  review_note: string | null
  applied_at: string
  viewed_at: string | null
  reviewed_at: string | null
}

export interface SeekerApplicationDetail {
  id: number
  job: {
    id: number
    title: string
    company_id: number
    company_name: string
    city_id: number
    salary_min: number
    salary_max: number
    job_type: JobType
    status: JobStatus
    company_status: CompanyStatus
  }
  status: ApplicationStatus
  review_note: string | null
  resume_snapshot: ResumeSnapshot
  applied_at: string
  viewed_at: string | null
  reviewed_at: string | null
  history: ApplicationHistoryItem[]
}

export interface CompanyApplicationItem {
  id: number
  job_id: number
  job_title: string
  seeker_id: number
  seeker_name: string
  seeker_phone_masked: string | null
  status: ApplicationStatus
  unread: boolean
  applied_at: string
  viewed_at: string | null
  reviewed_at: string | null
}

export interface CompanyApplicationDetail {
  id: number
  job: { id: number; title: string; company_id: number }
  /** Stable identity only; name/phone must be read from resume_snapshot. */
  seeker_id: number
  status: ApplicationStatus
  review_note: string | null
  resume_snapshot: ResumeSnapshot
  applied_at: string
  viewed_at: string | null
  reviewed_at: string | null
  history: ApplicationHistoryItem[]
}

export interface NotificationItem {
  id: number
  type: NotificationType
  title: string
  body: string | null
  link_url: string | null
  related_type: string | null
  related_id: number | null
  is_read: boolean
  created_at: string
}

export interface AdminUserDetail extends User {
  seeker_profile?: SeekerProfile
  company?: {
    id: number
    name: string
    status: CompanyStatus
    industry_name: string | null
    city_name: string | null
  }
}

export interface CompanyPayload {
  name: string
  industry_id: number
  city_id: number
  size_code: CompanySize
  website?: string | null
  description?: string | null
  logo_url?: string | null
}

export interface JobPayload {
  title: string
  city_id: number
  salary_min: number
  salary_max: number
  job_type: JobType
  experience_level: ExperienceLevel
  education_level: EducationLevel
  description: string
  requirements?: string | null
}

export interface EducationPayload {
  school: string
  major?: string | null
  degree: EducationLevel
  start_date: string
  end_date?: string | null
  description?: string | null
  sort_order?: number
}

export interface ExperiencePayload {
  company_name: string
  position: string
  start_date: string
  end_date?: string | null
  description?: string | null
  is_internship: boolean
  sort_order?: number
}

export interface ProfilePayload {
  full_name?: string | null
  phone?: string | null
  city_id?: number | null
  education_level?: EducationLevel
  work_years?: number
  expected_salary_min?: number | null
  expected_salary_max?: number | null
  self_intro?: string | null
}

export interface ReviewPayload {
  status: 'PASSED' | 'REJECTED'
  review_note?: string | null
}
