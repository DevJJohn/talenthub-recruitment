import type {
  AccountStatus,
  ApplicationStatus,
  CompanySize,
  CompanyStatus,
  EducationLevel,
  ExperienceLevel,
  JobStatus,
  JobType,
  UserRole,
} from '@/api/types'

export const JOB_TYPE_LABELS: Record<JobType, string> = {
  FULL_TIME: '全职',
  PART_TIME: '兼职',
  INTERNSHIP: '实习',
  CONTRACT: '合同制',
}

export const EXPERIENCE_LABELS: Record<ExperienceLevel, string> = {
  ANY: '经验不限',
  FRESH_GRAD: '应届生',
  LT_1: '1 年以内',
  Y1_3: '1-3 年',
  Y3_5: '3-5 年',
  Y5_10: '5-10 年',
  GT_10: '10 年以上',
}

export const EDUCATION_LABELS: Record<EducationLevel, string> = {
  ANY: '学历不限',
  COLLEGE: '大专',
  BACHELOR: '本科',
  MASTER: '硕士',
  PHD: '博士',
}

export const COMPANY_SIZE_LABELS: Record<CompanySize, string> = {
  LT_20: '20 人以下',
  S20_99: '20-99 人',
  S100_499: '100-499 人',
  S500_999: '500-999 人',
  S1000_PLUS: '1000 人以上',
}

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  SEEKER: '求职者',
  COMPANY: '企业',
  ADMIN: '管理员',
}

export interface StatusMeta {
  label: string
  tone: 'blue' | 'gold' | 'green' | 'red' | 'gray' | 'purple' | 'cyan'
}

export const APPLICATION_STATUS_META: Record<ApplicationStatus, StatusMeta> = {
  SUBMITTED: { label: '已投递', tone: 'blue' },
  VIEWED: { label: '已查看', tone: 'gold' },
  PASSED: { label: '初筛通过', tone: 'green' },
  REJECTED: { label: '未通过', tone: 'red' },
}

export const JOB_STATUS_META: Record<JobStatus, StatusMeta> = {
  PUBLISHED: { label: '招聘中', tone: 'green' },
  CLOSED: { label: '已关闭', tone: 'gray' },
  REMOVED: { label: '已下架', tone: 'red' },
}

export const ACCOUNT_STATUS_META: Record<AccountStatus, StatusMeta> = {
  ACTIVE: { label: '正常', tone: 'green' },
  DISABLED: { label: '已禁用', tone: 'red' },
}

export const COMPANY_STATUS_META: Record<CompanyStatus, StatusMeta> = {
  ACTIVE: { label: '正常运营', tone: 'green' },
  DISABLED: { label: '已停用', tone: 'red' },
}

export function roleHomePath(role: UserRole): string {
  if (role === 'ADMIN') return '/admin'
  if (role === 'COMPANY') return '/company'
  return '/seeker'
}

export function notificationsPath(role: UserRole): string {
  if (role === 'ADMIN') return '/admin/notifications'
  if (role === 'COMPANY') return '/company/notifications'
  return '/seeker/notifications'
}

export const JOB_TYPE_OPTIONS = Object.entries(JOB_TYPE_LABELS).map(([value, label]) => ({
  value,
  label,
}))

export const EXPERIENCE_OPTIONS = Object.entries(EXPERIENCE_LABELS).map(([value, label]) => ({
  value,
  label,
}))

export const EDUCATION_OPTIONS = Object.entries(EDUCATION_LABELS).map(([value, label]) => ({
  value,
  label,
}))

export const COMPANY_SIZE_OPTIONS = Object.entries(COMPANY_SIZE_LABELS).map(
  ([value, label]) => ({ value, label }),
)

export const JOB_STATUS_OPTIONS = Object.entries(JOB_STATUS_META).map(([value, meta]) => ({
  value,
  label: meta.label,
}))

export const APPLICATION_STATUS_OPTIONS = Object.entries(APPLICATION_STATUS_META).map(
  ([value, meta]) => ({ value, label: meta.label }),
)

export const USER_ROLE_OPTIONS = Object.entries(USER_ROLE_LABELS).map(([value, label]) => ({
  value,
  label,
}))

export const ACCOUNT_STATUS_OPTIONS = Object.entries(ACCOUNT_STATUS_META).map(
  ([value, meta]) => ({ value, label: meta.label }),
)

export const COMPANY_STATUS_OPTIONS = Object.entries(COMPANY_STATUS_META).map(
  ([value, meta]) => ({ value, label: meta.label }),
)
