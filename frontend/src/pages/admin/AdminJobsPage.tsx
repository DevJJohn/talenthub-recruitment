import { useState } from 'react'
import {
  App,
  Button,
  Input,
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
  SearchOutlined,
  StopOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { adminApi } from '@/api/admin'
import type { JobDetail, JobPayload, JobStatus, JobSummary } from '@/api/types'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { JobFormModal } from '@/components/JobFormModal'
import { PageHeader } from '@/components/PageHeader'
import { JobStatusTag } from '@/components/StatusTag'
import { useAsyncData } from '@/hooks/useAsyncData'
import { JOB_STATUS_META, JOB_TYPE_LABELS } from '@/utils/constants'
import { formatDateTime, formatSalary } from '@/utils/format'

const PAGE_SIZE = 10

export function AdminJobsPage() {
  const { message, modal } = App.useApp()
  const navigate = useNavigate()
  const [keywordInput, setKeywordInput] = useState('')
  const [keyword, setKeyword] = useState('')
  const [companyId, setCompanyId] = useState<number | undefined>()
  const [status, setStatus] = useState<JobStatus | 'ALL'>('ALL')
  const [page, setPage] = useState(1)
  const [editingJob, setEditingJob] = useState<JobDetail | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [editLoading, setEditLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  const companiesState = useAsyncData(() => adminApi.companies({ page: 1, page_size: 50 }), [])
  const state = useAsyncData(
    () =>
      adminApi.jobs({
        keyword: keyword || undefined,
        company_id: companyId,
        status,
        page,
        page_size: PAGE_SIZE,
      }),
    [keyword, companyId, status, page],
  )

  const openEdit = async (row: JobSummary) => {
    setEditLoading(true)
    try {
      const detail = await adminApi.job(row.id)
      setEditingJob(detail)
      setEditOpen(true)
    } catch (error) {
      message.error(error instanceof Error ? error.message : '加载职位详情失败')
    } finally {
      setEditLoading(false)
    }
  }

  const saveJob = async (payload: JobPayload) => {
    if (!editingJob) return
    setSaving(true)
    try {
      await adminApi.updateJob(editingJob.id, payload)
      message.success('职位内容已更新')
      setEditOpen(false)
      setEditingJob(null)
      state.reload()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '保存职位失败')
      throw error
    } finally {
      setSaving(false)
    }
  }

  const removeJob = (row: JobSummary) => {
    modal.confirm({
      title: `下架职位「${row.title}」？`,
      content: '下架后职位立即从公开搜索隐藏，且不可重新发布；已收到的投递仍会保留。',
      okText: '确认下架',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        try {
          await adminApi.removeJob(row.id)
          message.success('职位已下架')
          state.reload()
        } catch (error) {
          message.error(error instanceof Error ? error.message : '下架失败')
        }
      },
    })
  }

  const columns: TableColumnsType<JobSummary> = [
    {
      title: '职位',
      key: 'job',
      width: 260,
      render: (_, record) => (
        <div className="table-title-cell">
          <strong>{record.title}</strong>
          <span>{record.city_name} · {JOB_TYPE_LABELS[record.job_type]}</span>
        </div>
      ),
    },
    {
      title: '企业',
      dataIndex: 'company_name',
      key: 'company',
      width: 170,
      render: (value: string | null) => <span>{value || '—'}</span>,
    },
    {
      title: '薪资',
      key: 'salary',
      width: 135,
      render: (_, record) => (
        <span className="salary-cell">{formatSalary(record.salary_min, record.salary_max)}</span>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (value: JobStatus) => <JobStatusTag status={value} />,
    },
    {
      title: '发布时间',
      dataIndex: 'published_at',
      key: 'published_at',
      width: 150,
      render: (value: string | null) => (
        <span className="muted small-text">{value ? formatDateTime(value) : '未发布'}</span>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 270,
      render: (_, record) => (
        <Space size={0}>
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => navigate(`/jobs/${record.id}`)}>
            查看
          </Button>
          {record.status === 'PUBLISHED' && (
            <Button
              type="link"
              size="small"
              icon={<EditOutlined />}
              loading={editLoading}
              onClick={() => openEdit(record)}
            >
              编辑
            </Button>
          )}
          <Button
            type="link"
            size="small"
            danger
            icon={<StopOutlined />}
            disabled={record.status !== 'PUBLISHED'}
            onClick={() => removeJob(record)}
          >
            下架
          </Button>
        </Space>
      ),
    },
  ]

  return (
    <div className="dashboard-page">
      <PageHeader
        eyebrow="JOB ADMINISTRATION"
        title="职位管理"
        subtitle="查看全平台职位，管理员只能编辑内容字段或下架职位，不能创建职位。"
      />

      <div className="filter-inline panel">
        <div className="filter-inline-left">
          <Input
            allowClear
            prefix={<SearchOutlined className="muted-icon" />}
            placeholder="搜索职位或企业"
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
            showSearch
            optionFilterProp="label"
            placeholder="全部企业"
            value={companyId}
            onChange={(value) => {
              setCompanyId(value)
              setPage(1)
            }}
            style={{ minWidth: 220 }}
            options={(companiesState.data?.items ?? []).map((company) => ({
              value: company.id,
              label: company.name,
            }))}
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
              ...Object.entries(JOB_STATUS_META).map(([value, meta]) => ({
                value,
                label: meta.label,
              })),
            ]}
          />
        </div>
        <span className="muted small-text">共 {state.data?.total ?? 0} 个职位</span>
      </div>

      <div className="panel data-panel">
        {state.loading ? (
          <Skeleton active paragraph={{ rows: 8 }} />
        ) : state.error ? (
          <ErrorState message={state.error} onRetry={state.reload} />
        ) : state.data && state.data.items.length > 0 ? (
          <>
            <Table<JobSummary>
              rowKey="id"
              columns={columns}
              dataSource={state.data.items}
              pagination={false}
              scroll={{ x: 1100 }}
            />
            <div className="pagination-wrap">
              <Pagination
                current={page}
                pageSize={PAGE_SIZE}
                total={state.data.total}
                showSizeChanger={false}
                onChange={setPage}
                showTotal={(count) => `共 ${count} 个职位`}
              />
            </div>
          </>
        ) : (
          <EmptyState title="没有匹配的职位" description="尝试调整企业、状态或关键词。" />
        )}
      </div>

      <div className="job-status-guide">
        <span>管理员只能编辑或下架招聘中的职位；已关闭/已下架职位为终态。</span>
      </div>

      <JobFormModal
        open={editOpen}
        title="编辑职位内容"
        initial={editingJob}
        saving={saving}
        onCancel={() => {
          setEditOpen(false)
          setEditingJob(null)
        }}
        onSubmit={saveJob}
      />
    </div>
  )
}
