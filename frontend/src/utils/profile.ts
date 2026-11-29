import type { SeekerProfile } from '@/api/types'

export interface CompletenessItem {
  label: string
  done: boolean
  hint: string
  path: string
}

export interface CompletenessResult {
  percent: number
  items: CompletenessItem[]
}

export function calculateCompleteness(
  profile: SeekerProfile | null,
  educationCount: number,
  experienceCount: number,
  skillCount: number,
): CompletenessResult {
  const items: CompletenessItem[] = [
    {
      label: '填写姓名',
      done: Boolean(profile?.full_name),
      hint: '让企业知道如何称呼你',
      path: '/seeker/profile',
    },
    {
      label: '添加联系手机',
      done: Boolean(profile?.phone),
      hint: '用于企业后续联系',
      path: '/seeker/profile',
    },
    {
      label: '选择所在城市',
      done: Boolean(profile?.city_id),
      hint: '帮助匹配附近机会',
      path: '/seeker/profile',
    },
    {
      label: '设置最高学历',
      done: Boolean(profile?.education_level && profile.education_level !== 'ANY'),
      hint: '完善教育背景',
      path: '/seeker/profile',
    },
    {
      label: '填写自我介绍',
      done: Boolean(profile?.self_intro),
      hint: '用几句话介绍你的优势',
      path: '/seeker/profile',
    },
    {
      label: '添加教育经历',
      done: educationCount > 0,
      hint: '学校、专业与起止时间',
      path: '/seeker/resume',
    },
    {
      label: '添加工作 / 实习经历',
      done: experienceCount > 0,
      hint: '让经历更有说服力',
      path: '/seeker/resume',
    },
    {
      label: '选择至少 3 项技能',
      done: skillCount >= 3,
      hint: '展示你的核心能力',
      path: '/seeker/resume',
    },
  ]

  const weights = [12, 12, 12, 12, 12, 15, 15, 10]
  const percent = items.reduce((total, item, index) => total + (item.done ? weights[index] : 0), 0)
  return { percent, items }
}
