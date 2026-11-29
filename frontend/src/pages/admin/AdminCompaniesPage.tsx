import { useEffect, useState } from 'react'
import {
  App,
  Button,
  Form,
  Input,
  Modal,
  Pagination,
  Select,
  Skeleton,
  Space,
  Table,
  type TableColumnsType,
} from 'antd'
import {
  EditOutlined,
  EyeOutlined,
  GlobalOutlined,
  SearchOutlined,
  StopOutlined,
  UnlockOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { adminApi } from '@/api/admin'
import type {
  AdminCompanyDetail,
  CompanyPayload,
  CompanySize,
  CompanyStatus,
  CompanySummary,
} from '@/api/types'
import { CompanyAvatar } from '@/components/CompanyAvatar'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { PageHeader } from '@/components/PageHeader'
import { CompanyStatusTag } from '@/components/StatusTag'
import { useAsyncData } from '@/hooks/useAsyncData'
import { useDictionaries } from '@/hooks/useDictionaries'
import {
  COMPANY_SIZE_LABELS,
  COMPANY_SIZE_OPTIONS,
  COMPANY_STATUS_META,
} from '@/utils/constants'

const PAGE_SIZE = 10

interface CompanyEditForm {
  name: string
  industry_id: number
  city_id: number
  size_code: CompanySize
  website?: string
  description?: string
  logo_url?: string
}

export function AdminCompaniesPage() {
  const { message, modal } = App.useApp()
  const navigate = useNavigate()
  const { dictionaries } = useDictionaries()
  const [form] = Form.useForm<CompanyEditForm>()
  const [keywordInput, setKeywordInput] = useState('')
  const [keyword, setKeyword] = useState('')
  const [industryId, setIndustryId] = useState<number | undefined>()
  const [cityId, setCityId] = useState<number | undefined>()
  const [status, setStatus] = useState<CompanyStatus | 'ALL'>('ALL')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<AdminCompanyDetail | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [editLoading, setEditLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  const state = useAsyncData(
    () =>
      adminApi.companies({
        keyword: keyword || undefined,
        industry_id: industryId,
        city_id: cityId,
        status,
        page,
        page_size: PAGE_SIZE,
      }),
    [keyword, industryId, cityId, status, page],
  )

  useEffect(() => {
    if (!editing) return
    form.setFieldsValue({
      name: editing.name,
      industry_id: editing.industry_id,
      city_id: editing.city_id,
      size_code: editing.size_code,
      website: editing.website || undefined,
      description: editing.description || undefined,
      logo_url: editing.logo_url || undefined,
    })
  }, [editing, form])

  const openEdit = async (row: CompanySummary) => {
    setEditLoading(true)
    try {
      const detail = await adminApi.company(row.id)
      setEditing(detail)
      setEditOpen(true)
    } catch (error) {
      message.error(error instanceof Error ? error.message : '加载企业详情失败')
    } finally {
      setEditLoading(false)
    }
  }

  const saveEdit = async (values: CompanyEditForm) => {
    if (!editing) return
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
      await adminApi.updateCompany(editing.id, payload)
      message.success('企业资料已更新')
      setEditOpen(false)
      setEditing(null)
      state.reload()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '保存企业资料失败')
    } finally {
      setSaving(false)
    }
  }

  const toggleStatus = (row: CompanySummary) => {
    const next: CompanyStatus = row.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE'
    modal.confirm({
      title: `${next === 'DISABLED' ? '停用' : '启用'}企业 ${row.name}？`,
      content:
        next === 'DISABLED'
          ? '停用后企业及其职位会从公开搜索中隐藏，企业账号仍可登录后台。'
          : '启用后企业资料与已发布职位会重新公开可见。',
      okText: next === 'DISABLED' ? '确认停用' : '确认启用',
      okButtonProps: { danger: next === 'DISABLED' },
      cancelText: '取消',
      onOk: async () => {
        try {
          await adminApi.setCompanyStatus(row.id, next)
          message.success(next === 'DISABLED' ? '企业已停用' : '企业已启用')
          state.reload()
        } catch (error) {
          message.error(error instanceof Error ? error.message : '操作失败')
        }
      },
    })
  }

  const columns: TableColumnsType<CompanySummary> = [
    {
      title: '企业',
      key: 'company',
      width: 300,
      render: (_, record) => (
        <div className="table-company-cell">
          <CompanyAvatar name={record.name} logoUrl={record.logo_url} size="sm" />
          <div className="table-title-cell">
            <strong>{record.name}</strong>
            <span>{record.industry_name} · {record.city_name}</span>
          </div>
        </div>
      ),
    },
    {
      title: '规模',
      dataIndex: 'size_code',
      key: 'size',
      width: 130,
      render: (value: CompanySize) => <span className="muted small-text">{COMPANY_SIZE_LABELS[value]}</span>,
    },
    {
      title: '在招职位',
      dataIndex: 'open_jobs',
      key: 'open_jobs',
      width: 110,
      render: (value: number | null) => <strong>{value ?? 0}</strong>,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (value: CompanyStatus) => <CompanyStatusTag status={value} />,
    },
    {
      title: '操作',
      key: 'actions',
      width: 280,
      render: (_, record) => (
        <Space size={2} wrap>
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => navigate(`/companies/${record.id}`)}>
            查看
          </Button>
          <Button type="link" size="small" icon={<EditOutlined />} loading={editLoading} onClick={() => openEdit(record)}>
            编辑
          </Button>
          <Button
            type="link"
            size="small"
            danger={record.status === 'ACTIVE'}
            icon={record.status === 'ACTIVE' ? <StopOutlined /> : <UnlockOutlined />}
            onClick={() => toggleStatus(record)}
          >
            {record.status === 'ACTIVE' ? '停用' : '启用'}
          </Button>
        </Space>
      ),
    },
  ]

  return (
    <div className="dashboard-page">
      <PageHeader
        eyebrow="COMPANY MANAGEMENT"
        title="企业管理"
        subtitle="查询企业资料，编辑内容并控制公开状态。管理员不能创建企业。"
      />

      <div className="filter-inline panel">
        <div className="filter-inline-left">
          <Input
            allowClear
            prefix={<SearchOutlined className="muted-icon" />}
            placeholder="搜索企业名称"
            value={keywordInput}
            onChange={(event) => setKeywordInput(event.target.value)}
            onPressEnter={() => {
              setKeyword(keywordInput.trim())
              setPage(1)
            }}
            style={{ width: 220 }}
          />
          <Button
            type="primary"
            icon={<SearchOutlined />}
            onClick={() => {
              setKeyword(keywordInput.trim())
              setPage(1)
            }}
          >
            搜索
          </Button>
          <Select
            allowClear
            placeholder="全部行业"
            value={industryId}
            onChange={(value) => {
              setIndustryId(value)
              setPage(1)
            }}
            style={{ minWidth: 140 }}
            options={(dictionaries?.industries ?? []).map((item) => ({ value: item.id, label: item.name }))}
          />
          <Select
            allowClear
            placeholder="全部城市"
            value={cityId}
            onChange={(value) => {
              setCityId(value)
              setPage(1)
            }}
            style={{ minWidth: 130 }}
            options={(dictionaries?.cities ?? []).map((item) => ({ value: item.id, label: item.name }))}
          />
          <Select
            value={status}
            onChange={(value) => {
              setStatus(value)
              setPage(1)
            }}
            style={{ minWidth: 130 }}
            options={[
              { value: 'ALL', label: '全部状态' },
              ...Object.entries(COMPANY_STATUS_META).map(([value, meta]) => ({
                value,
                label: meta.label,
              })),
            ]}
          />
        </div>
        <span className="muted small-text">共 {state.data?.total ?? 0} 家企业</span>
      </div>

      <div className="panel data-panel">
        {state.loading ? (
          <Skeleton active paragraph={{ rows: 8 }} />
        ) : state.error ? (
          <ErrorState message={state.error} onRetry={state.reload} />
        ) : state.data && state.data.items.length > 0 ? (
          <>
            <Table<CompanySummary>
              rowKey="id"
              columns={columns}
              dataSource={state.data.items}
              pagination={false}
              scroll={{ x: 1000 }}
            />
            <div className="pagination-wrap">
              <Pagination
                current={page}
                pageSize={PAGE_SIZE}
                total={state.data.total}
                showSizeChanger={false}
                onChange={setPage}
                showTotal={(count) => `共 ${count} 家企业`}
              />
            </div>
          </>
        ) : (
          <EmptyState title="没有匹配的企业" description="尝试调整行业、城市、状态或关键词。" />
        )}
      </div>

      <Modal
        open={editOpen}
        title="编辑企业资料"
        onCancel={() => {
          setEditOpen(false)
          setEditing(null)
        }}
        onOk={() => form.submit()}
        okText="保存修改"
        cancelText="取消"
        confirmLoading={saving}
        width={700}
        forceRender
      >
        <Form form={form} layout="vertical" requiredMark="optional" onFinish={saveEdit}>
          <Form.Item
            name="name"
            label="企业名称"
            rules={[{ required: true, message: '请输入企业名称' }, { max: 200, message: '最多 200 个字符' }]}
          >
            <Input maxLength={200} />
          </Form.Item>
          <div className="form-grid">
            <Form.Item name="industry_id" label="所属行业" rules={[{ required: true, message: '请选择行业' }]}>
              <Select options={(dictionaries?.industries ?? []).map((item) => ({ value: item.id, label: item.name }))} />
            </Form.Item>
            <Form.Item name="city_id" label="所在城市" rules={[{ required: true, message: '请选择城市' }]}>
              <Select options={(dictionaries?.cities ?? []).map((item) => ({ value: item.id, label: item.name }))} />
            </Form.Item>
            <Form.Item name="size_code" label="团队规模" rules={[{ required: true, message: '请选择团队规模' }]}>
              <Select options={COMPANY_SIZE_OPTIONS} />
            </Form.Item>
            <Form.Item name="website" label="企业官网" rules={[{ type: 'url', message: '请输入有效网址' }]}>
              <Input prefix={<GlobalOutlined />} maxLength={255} />
            </Form.Item>
          </div>
          <Form.Item name="description" label="企业介绍">
            <Input.TextArea rows={4} maxLength={10000} showCount />
          </Form.Item>
          <Form.Item name="logo_url" label="Logo 图片链接" rules={[{ type: 'url', message: '请输入有效网址' }]}>
            <Input maxLength={2000} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
