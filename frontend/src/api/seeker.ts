import { apiDelete, apiGet, apiPost, apiPut } from '@/api/client'
import type {
  ApplicationStatus,
  EducationItem,
  EducationPayload,
  ExperienceItem,
  ExperiencePayload,
  Paginated,
  ProfilePayload,
  SeekerApplicationDetail,
  SeekerApplicationItem,
  RecommendedJob,
  SeekerProfile,
  SkillItem,
} from '@/api/types'

export const seekerApi = {
  getProfile() {
    return apiGet<SeekerProfile>('/seeker/profile')
  },
  updateProfile(payload: ProfilePayload) {
    return apiPut<SeekerProfile>('/seeker/profile', payload)
  },

  educations() {
    return apiGet<EducationItem[]>('/seeker/educations')
  },
  createEducation(payload: EducationPayload) {
    return apiPost<EducationItem>('/seeker/educations', payload)
  },
  updateEducation(id: number, payload: EducationPayload) {
    return apiPut<EducationItem>(`/seeker/educations/${id}`, payload)
  },
  deleteEducation(id: number) {
    return apiDelete(`/seeker/educations/${id}`)
  },

  experiences() {
    return apiGet<ExperienceItem[]>('/seeker/experiences')
  },
  createExperience(payload: ExperiencePayload) {
    return apiPost<ExperienceItem>('/seeker/experiences', payload)
  },
  updateExperience(id: number, payload: ExperiencePayload) {
    return apiPut<ExperienceItem>(`/seeker/experiences/${id}`, payload)
  },
  deleteExperience(id: number) {
    return apiDelete(`/seeker/experiences/${id}`)
  },

  skills() {
    return apiGet<SkillItem[]>('/seeker/skills')
  },
  recommendedJobs(limit = 6) {
    return apiGet<RecommendedJob[]>('/seeker/recommended-jobs', { limit })
  },
  replaceSkills(skillIds: number[]) {
    return apiPut<SkillItem[]>('/seeker/skills', { skill_ids: skillIds })
  },

  applications(params: {
    status?: ApplicationStatus | 'ALL'
    page?: number
    page_size?: number
  }) {
    const query: Record<string, string | number> = {}
    if (params.status && params.status !== 'ALL') query.status = params.status
    if (params.page) query.page = params.page
    if (params.page_size) query.page_size = params.page_size
    return apiGet<Paginated<SeekerApplicationItem>>('/seeker/applications', query)
  },
  application(id: number) {
    return apiGet<SeekerApplicationDetail>(`/seeker/applications/${id}`)
  },
  apply(jobId: number) {
    return apiPost<{ application_id: number; status: ApplicationStatus }>(
      `/jobs/${jobId}/applications`,
    )
  },
}
