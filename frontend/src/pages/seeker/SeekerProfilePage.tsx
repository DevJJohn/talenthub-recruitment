import { useEffect, useState } from 'react'
import { App, Avatar, Button, Form, Input, InputNumber, Select, Skeleton } from 'antd'
import {
  IdcardOutlined,
  MailOutlined,
  PhoneOutlined,
  SafetyCertificateOutlined,
  UserOutlined,
} from '@ant-design/icons'
import { seekerApi } from '@/api/seeker'
import { useAuth } from '@/auth/AuthContext'
import { ErrorState } from '@/components/ErrorState'
import { PageHeader } from '@/components/PageHeader'
import { useAsyncData } from '@/hooks/useAsyncData'
import { useDictionaries } from '@/hooks/useDictionaries'
import { EDUCATION_OPTIONS } from '@/utils/constants'
import { getInitial } from '@/utils/format'

interface ProfileFormValues {
  full_name?: string
  phone?: string
  city_id?: number
  education_level: 'ANY' | 'COLLEGE' | 'BACHELOR' | 'MASTER' | 'PHD'
  work_years: number
  expected_salary_min?: number | null
  expected_salary_max?: number | null
  self_intro?: string
}

export function SeekerProfilePage() {
  const { message } = App.useApp()
  const { refreshUser } = useAuth()
  const { dictionaries } = useDictionaries()
  const [form] = Form.useForm<ProfileFormValues>()
  const [saving, setSaving] = useState(false)
  const state = useAsyncData(() => seekerApi.getProfile(), [])
  const profile = state.data

  useEffect(() => {
    if (!profile) return
    form.setFieldsValue({
      full_name: profile.full_name || undefined,
      phone: profile.phone || undefined,
      city_id: profile.city_id || undefined,
      education_level: profile.education_level,
      work_years: profile.work_years,
      expected_salary_min: profile.expected_salary_min,
      expected_salary_max: profile.expected_salary_max,
      self_intro: profile.self_intro || undefined,
    })
  }, [profile, form])

  if (state.loading) {
    return <div className="panel"><Skeleton active avatar paragraph={{ rows: 8 }} /></div>
  }
  if (state.error || !profile) {
    return <ErrorState message={state.error} onRetry={state.reload} />
  }

  const onFinish = async (values: ProfileFormValues) => {
    setSaving(true)
    try {
      await seekerApi.updateProfile({
        full_name: values.full_name?.trim() || null,
        phone: values.phone?.trim() || null,
        city_id: values.city_id ?? null,
        education_level: values.education_level,
        work_years: values.work_years ?? 0,
        expected_salary_min: values.expected_salary_min ?? null,
        expected_salary_max: values.expected_salary_max ?? null,
        self_intro: values.self_intro?.trim() || null,
      })
      message.success('个人资料已更新')
      await Promise.all([state.reload(), refreshUser()])
    } catch (error) {
      message.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="dashboard-page">
      <PageHeader
        eyebrow="PROFILE"
        title="个人资料"
        subtitle="这些信息会展示在你投递的简历快照中，请保持真实、完整。"
      />

      <div className="profile-layout">
        <section className="panel">
          <div className="profile-card-head">
            <Avatar size={72} className="large-user-avatar">
              {getInitial(profile.full_name || profile.email || profile.account_phone)}
            </Avatar>
            <div>
              <h2>{profile.full_name || '待完善姓名'}</h2>
              <p>{profile.email}{profile.account_phone ? ` · ${profile.account_phone}` : ''}</p>
            </div>
            <span className="profile-head-hint"><IdcardOutlined /> 在线简历</span>
          </div>

          <Form
            form={form}
            layout="vertical"
            requiredMark="optional"
            onFinish={onFinish}
            className="settings-form"
          >
            <div className="form-section-title">
              <h3>基本信息</h3>
              <p>用于企业了解你的背景与联系方式。</p>
            </div>
            <div className="form-grid">
              <Form.Item
                name="full_name"
                label="姓名"
                rules={[{ max: 100, message: '姓名最多 100 个字符' }]}
              >
                <Input prefix={<UserOutlined />} placeholder="请输入真实姓名" />
              </Form.Item>
              <Form.Item
                name="phone"
                label="简历联系手机"
                extra="与登录手机号相互独立，可填写希望企业联系你的号码。"
                rules={[{ pattern: /^[+\d][\d\s\-()]{5,30}$/, message: '请输入有效的手机号' }]}
              >
                <Input prefix={<PhoneOutlined />} placeholder="例如 13800000000" />
              </Form.Item>
              <Form.Item name="city_id" label="所在城市">
                <Select
                  allowClear
                  placeholder="选择城市"
                  options={(dictionaries?.cities ?? []).map((city) => ({
                    value: city.id,
                    label: city.name,
                  }))}
                />
              </Form.Item>
              <Form.Item name="education_level" label="最高学历">
                <Select options={EDUCATION_OPTIONS} placeholder="选择最高学历" />
              </Form.Item>
              <Form.Item name="work_years" label="工作年限（年）">
                <InputNumber min={0} max={99.9} step={0.5} precision={1} style={{ width: '100%' }} />
              </Form.Item>
            </div>

            <div className="form-section-title">
              <h3>求职期望</h3>
              <p>填写期望月薪区间，职位推荐会按薪资重叠程度给出匹配分。</p>
            </div>
            <div className="form-grid">
              <Form.Item
                name="expected_salary_min"
                label="期望最低月薪（元）"
                dependencies={['expected_salary_max']}
                rules={[
                  { type: 'number', min: 0, message: '期望薪资不能为负数' },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      const max = getFieldValue('expected_salary_max')
                      if ((value == null) !== (max == null)) {
                        return Promise.reject(new Error('请同时填写期望最低与最高月薪'))
                      }
                      if (value != null && max != null && value > max) {
                        return Promise.reject(new Error('最低期望月薪不能高于最高月薪'))
                      }
                      return Promise.resolve()
                    },
                  }),
                ]}
              >
                <InputNumber
                  min={0}
                  step={1000}
                  precision={0}
                  style={{ width: '100%' }}
                  prefix="¥"
                  placeholder="例如 20000"
                />
              </Form.Item>
              <Form.Item
                name="expected_salary_max"
                label="期望最高月薪（元）"
                dependencies={['expected_salary_min']}
                rules={[
                  { type: 'number', min: 0, message: '期望薪资不能为负数' },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      const min = getFieldValue('expected_salary_min')
                      if ((value == null) !== (min == null)) {
                        return Promise.reject(new Error('请同时填写期望最低与最高月薪'))
                      }
                      if (value != null && min != null && value < min) {
                        return Promise.reject(new Error('最高期望月薪不能低于最低月薪'))
                      }
                      return Promise.resolve()
                    },
                  }),
                ]}
              >
                <InputNumber
                  min={0}
                  step={1000}
                  precision={0}
                  style={{ width: '100%' }}
                  prefix="¥"
                  placeholder="例如 32000"
                />
              </Form.Item>
            </div>

            <div className="form-section-title">
              <h3>自我介绍</h3>
              <p>用几句话概括你的经验、优势与求职方向。</p>
            </div>
            <Form.Item
              name="self_intro"
              rules={[{ max: 5000, message: '自我介绍最多 5000 个字符' }]}
            >
              <Input.TextArea
                rows={5}
                showCount
                maxLength={5000}
                placeholder="例如：3 年后端开发经验，熟悉 Python / FastAPI / PostgreSQL，希望寻找数据平台方向的机会。"
              />
            </Form.Item>

            <div className="form-actions">
              <Button type="primary" htmlType="submit" loading={saving} className="btn-gradient">
                保存资料
              </Button>
              <Button onClick={() => state.reload()}>撤销修改</Button>
            </div>
          </Form>
        </section>

        <aside className="profile-aside">
          <section className="panel">
            <h3 className="aside-title">账号与登录</h3>
            <div className="account-info-list">
              <div>
                <span><MailOutlined /> 登录邮箱</span>
                <strong>{profile.email || '未绑定'}</strong>
              </div>
              <div>
                <span><PhoneOutlined /> 登录手机号</span>
                <strong>{profile.account_phone || '未绑定'}</strong>
              </div>
              <div>
                <span><IdcardOutlined /> 简历联系手机</span>
                <strong>{profile.phone || '未填写'}</strong>
              </div>
              <div>
                <span>期望月薪</span>
                <strong>
                  {profile.expected_salary_min != null && profile.expected_salary_max != null
                    ? `¥${profile.expected_salary_min} - ¥${profile.expected_salary_max}`
                    : '未填写'}
                </strong>
              </div>
            </div>
            <p className="aside-note">
              登录邮箱 / 手机号仅用于登录；企业只会看到你在简历中填写的联系手机。
            </p>
          </section>

          <section className="panel tip-panel">
            <SafetyCertificateOutlined className="tip-panel-icon" />
            <h3>资料填写建议</h3>
            <ul>
              <li>姓名与联系手机请真实有效，便于企业后续联系。</li>
              <li>最高学历、工作年限会直接影响企业初筛判断。</li>
              <li>自我介绍建议突出与目标职位相关的经验与技能。</li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  )
}
