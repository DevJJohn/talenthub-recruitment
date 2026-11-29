import { useEffect, useState } from 'react'
import { Alert, App, Button, Form, Input, Select, Skeleton, Tag } from 'antd'
import {
  BankOutlined,
  CheckCircleOutlined,
  EnvironmentOutlined,
  GlobalOutlined,
  IdcardOutlined,
  TeamOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { ApiError } from '@/api/client'
import { companyApi } from '@/api/company'
import type { CompanyDetail, CompanyPayload, CompanySize } from '@/api/types'
import { useAuth } from '@/auth/AuthContext'
import { CompanyAvatar } from '@/components/CompanyAvatar'
import { ErrorState } from '@/components/ErrorState'
import { PageHeader } from '@/components/PageHeader'
import { CompanyStatusTag } from '@/components/StatusTag'
import { useAsyncData } from '@/hooks/useAsyncData'
import { useDictionaries } from '@/hooks/useDictionaries'
import { COMPANY_SIZE_OPTIONS } from '@/utils/constants'
import { formatDateTime } from '@/utils/format'

interface CompanyFormValues {
  name: string
  industry_id: number
  city_id: number
  size_code: CompanySize
  website?: string
  description?: string
  logo_url?: string
}

export function CompanyProfilePage() {
  const { message } = App.useApp()
  const { refreshUser } = useAuth()
  const navigate = useNavigate()
  const { dictionaries } = useDictionaries()
  const [form] = Form.useForm<CompanyFormValues>()
  const watchedName = Form.useWatch('name', form)
  const [saving, setSaving] = useState(false)

  const state = useAsyncData<CompanyDetail | null>(async () => {
    try {
      return await companyApi.getCompany()
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null
      throw error
    }
  }, [])

  const company = state.data

  useEffect(() => {
    if (state.loading) return
    if (company) {
      form.setFieldsValue({
        name: company.name,
        industry_id: company.industry_id,
        city_id: company.city_id,
        size_code: company.size_code,
        website: company.website || undefined,
        description: company.description || undefined,
        logo_url: company.logo_url || undefined,
      })
    } else {
      form.setFieldsValue({ size_code: 'S20_99' })
    }
  }, [company, state.loading, form])

  if (state.loading) {
    return <div className="panel"><Skeleton active avatar paragraph={{ rows: 8 }} /></div>
  }
  if (state.error) {
    return <ErrorState message={state.error} onRetry={state.reload} />
  }

  const onFinish = async (values: CompanyFormValues) => {
    const payload: CompanyPayload = {
      name: values.name.trim(),
      industry_id: values.industry_id,
      city_id: values.city_id,
      size_code: values.size_code,
      website: values.website?.trim() || null,
      description: values.description?.trim() || null,
      logo_url: values.logo_url?.trim() || null,
    }
    setSaving(true)
    try {
      if (company) {
        await companyApi.updateCompany(payload)
        message.success('企业资料已更新')
      } else {
        await companyApi.createCompany(payload)
        message.success('企业资料创建成功，现在可以发布职位了')
      }
      await Promise.all([state.reload(), refreshUser()])
    } catch (error) {
      message.error(error instanceof Error ? error.message : '保存企业资料失败')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="dashboard-page">
      <PageHeader
        eyebrow="COMPANY PROFILE"
        title={company ? '企业资料' : '创建企业资料'}
        subtitle={
          company
            ? '这些信息会展示在公开企业页与职位详情中。'
            : '一个企业账号只能创建一家企业，创建后即可发布职位。'
        }
        extra={
          company ? (
            <Button onClick={() => navigate(`/companies/${company.id}`)}>
              查看公开企业页
            </Button>
          ) : undefined
        }
      />

      {company?.status === 'DISABLED' && (
        <Alert
          type="warning"
          showIcon
          message="企业当前已被管理员停用"
          description="停用期间企业及其职位不会出现在公开搜索中，恢复后已发布职位会重新可见。"
          className="page-alert"
        />
      )}

      <div className="profile-layout">
        <section className="panel">
          <div className="profile-card-head">
            <CompanyAvatar
              name={company?.name || watchedName || '新企业'}
              logoUrl={company?.logo_url}
              size="lg"
            />
            <div>
              <h2>{company?.name || '新企业'}</h2>
              <p>
                {company
                  ? `${company.industry_name || '行业未设置'} · ${company.city_name || '城市未设置'}`
                  : '完善资料后会出现在公开企业列表'}
              </p>
            </div>
            {company && <CompanyStatusTag status={company.status} />}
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
              <p>企业名称在同一城市内不能重复。</p>
            </div>
            <Form.Item
              name="name"
              label="企业名称"
              rules={[{ required: true, message: '请输入企业名称' }, { max: 200, message: '最多 200 个字符' }]}
            >
              <Input prefix={<IdcardOutlined />} placeholder="例如 Acme 科技有限公司" maxLength={200} />
            </Form.Item>
            <div className="form-grid">
              <Form.Item name="industry_id" label="所属行业" rules={[{ required: true, message: '请选择行业' }]}>
                <Select
                  showSearch
                  optionFilterProp="label"
                  placeholder="选择行业"
                  options={(dictionaries?.industries ?? []).map((industry) => ({
                    value: industry.id,
                    label: industry.name,
                  }))}
                />
              </Form.Item>
              <Form.Item name="city_id" label="所在城市" rules={[{ required: true, message: '请选择城市' }]}>
                <Select
                  showSearch
                  optionFilterProp="label"
                  placeholder="选择城市"
                  suffixIcon={<EnvironmentOutlined />}
                  options={(dictionaries?.cities ?? []).map((city) => ({
                    value: city.id,
                    label: city.name,
                  }))}
                />
              </Form.Item>
              <Form.Item name="size_code" label="团队规模" rules={[{ required: true, message: '请选择团队规模' }]}>
                <Select options={COMPANY_SIZE_OPTIONS} placeholder="选择团队规模" />
              </Form.Item>
              <Form.Item
                name="website"
                label="企业官网"
                rules={[{ type: 'url', message: '请输入有效的网址（包含 https://）' }]}
              >
                <Input prefix={<GlobalOutlined />} placeholder="https://example.com" maxLength={255} />
              </Form.Item>
            </div>

            <div className="form-section-title">
              <h3>企业介绍</h3>
              <p>介绍业务方向、团队文化或招聘理念，让求职者更了解你。</p>
            </div>
            <Form.Item
              name="description"
              rules={[{ max: 10000, message: '企业介绍最多 10000 个字符' }]}
            >
              <Input.TextArea rows={5} showCount maxLength={10000} placeholder="介绍你的企业…" />
            </Form.Item>

            <div className="form-section-title">
              <h3>品牌展示</h3>
            </div>
            <Form.Item
              name="logo_url"
              label="Logo 图片链接"
              extra="可选。未填写时使用企业名称首字母生成的渐变占位图。"
              rules={[{ type: 'url', message: '请输入有效的图片链接' }]}
            >
              <Input prefix={<BankOutlined />} placeholder="https://example.com/logo.png" maxLength={2000} />
            </Form.Item>

            <div className="form-actions">
              <Button type="primary" htmlType="submit" loading={saving} className="btn-gradient">
                {company ? '保存企业资料' : '创建企业资料'}
              </Button>
              {company && <Button onClick={() => state.reload()}>撤销修改</Button>}
            </div>
          </Form>
        </section>

        <aside className="profile-aside">
          {company ? (
            <section className="panel">
              <h3 className="aside-title">企业状态</h3>
              <div className="account-info-list">
                <div><span>当前状态</span><strong>{company.status === 'ACTIVE' ? '正常运营' : '已停用'}</strong></div>
                <div><span>公开在招职位</span><strong>{company.jobs.filter((job) => job.status === 'PUBLISHED').length} 个</strong></div>
                <div><span>创建时间</span><strong>{formatDateTime(company.created_at)}</strong></div>
                <div><span>最近更新</span><strong>{formatDateTime(company.updated_at)}</strong></div>
              </div>
              <p className="aside-note">
                企业停用后，企业资料与职位会从公开搜索隐藏；管理员可重新启用。
              </p>
            </section>
          ) : (
            <section className="panel">
              <h3 className="aside-title">创建后可以做什么</h3>
              <div className="onboarding-mini-list">
                <div><CheckCircleOutlined /><span>创建并发布职位</span></div>
                <div><CheckCircleOutlined /><span>接收求职者在线简历</span></div>
                <div><CheckCircleOutlined /><span>查看简历快照并初筛</span></div>
                <div><CheckCircleOutlined /><span>将结果通知求职者</span></div>
              </div>
            </section>
          )}

          <section className="panel tip-panel">
            <TeamOutlined className="tip-panel-icon" />
            <h3>填写建议</h3>
            <ul>
              <li>企业名称请使用招聘时对外展示的正式名称。</li>
              <li>企业介绍建议说明业务方向与团队氛围。</li>
              <li>官网与 Logo 用于增强可信度，可选填写。</li>
            </ul>
            {!company && (
              <Tag bordered={false} className="soft-tag">
                一个企业账号只能创建一家企业
              </Tag>
            )}
          </section>
        </aside>
      </div>
    </div>
  )
}
