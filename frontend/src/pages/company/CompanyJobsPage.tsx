import { useEffect, useState } from 'react'
import {
  App,
  Button,
  Input,
  Pagination,
  Select,
  Skeleton,
  Space,
  Table,
  Tag,
  type TableColumnsType,
} from 'antd'
import {
  EditOutlined,
  EyeOutlined,
  PlusOutlined,
  SearchOutlined,
  StopOutlined,
} from '@ant-design/icons'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { companyApi } from '@/api/company'
import type { CompanyJobItem, JobPayload, JobStatus } from '@/api/types'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { JobFormModal } from '@/components/JobFormModal'
import { PageHeader } from '@/components/PageHeader'
import { JobStatusTag } from '@/components/StatusTag'
import { useAsyncData } from '@/hooks/useAsyncData'
import { JOB_STATUS_META, JOB_TYPE_LABELS } from '@/utils/constants'
import { formatDateTime, formatSalary } from '@/utils/format'

const PAGE_SIZE = 10

export function CompanyJobsPage() {
  const { message, modal } = App.useApp()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [status, setStatus] = useState<JobStatus | 'ALL'>('ALL')
  const [keywordInput, setKeywordInput] = useState('')
  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState(1)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingJob, setEditingJob] = useState<CompanyJobItem | null>(null)
  const [saving, setSaving] = useState(false)

  const state = useAsyncData(
    () =>
      companyApi.jobs({
        status,
        keyword: keyword || undefined,
        page,
        page_size: PAGE_SIZE,
      }),
    [status, keyword, page],
  )

  const openCreate = () => {
    setEditingJob(null)
    setModalOpen(true)
  }

  const openEdit = (job: CompanyJobItem) => {
    setEditingJob(job)
    setModalOpen(true)
  }

  useEffect(() => {
    if (searchParams.get('create') !== '1') return
    setEditingJob(null)
    setModalOpen(true)
    const next = new URLSearchParams(searchParams)
    next.delete('create')
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams])

  const submitJob = async (payload: JobPayload) => {
    setSaving(true)
    try {
      if (editingJob) {
        await companyApi.updateJob(editingJob.id, payload)
        message.success('职位已更新')
      } else {
        await companyApi.createJob(payload)
        message.success('职位已创建并发布，求职者现在可以看到')
      }
      setModalOpen(false)
      state.reload()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '保存职位失败')
      throw error
    } finally {
      setSaving(false)
    }
  }

  const close = (job: CompanyJobItem) => {
    modal.confirm({
      title: `关闭职位「${job.title}」？`,
      content: '关闭后职位将从公开页面隐藏，且不可重新发布；已收到的投递仍可查看和审核。',
      okText: '确认关闭',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        try {
          await companyApi.closeJob(job.id)
          message.success('职位已关闭')
          state.reload()
        } catch (error) {
          message.error(error instanceof Error ? error.message : '关闭失败')
        }
      },
    })
  }

  const search = () => {
    setKeyword(keywordInput.trim())
    setPage(1)
  }

  const columns: TableColumnsType<CompanyJobItem> = [
    {
      title: '职位',
      dataIndex: 'title',
      key: 'title',
      width: 280,
      render: (_, record) => (
        <div className="table-title-cell">
          <strong>{record.title}</strong>
          <span>
            {record.city_name} · {JOB_TYPE_LABELS[record.job_type]} · {record.applications_count} 份投递
          </span>
        </div>
      ),
    },
    {
      title: '薪资',
      key: 'salary',
      width: 150,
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
      title: '投递',
      dataIndex: 'applications_count',
      key: 'applications',
      width: 100,
      render: (value: number, record) =>
        value > 0 ? (
          <Link to={`/company/applications?job_id=${record.id}`} className="table-link">
            {value} 份
          </Link>
        ) : (
          <span className="muted">{value} 份</span>
        ),
    },
    {
      title: '发布时间',
      dataIndex: 'published_at',
      key: 'published_at',
      width: 160,
      render: (value: string | null) => (
        <span className="muted small-text">{value ? formatDateTime(value) : '尚未发布'}</span>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 260,
      render: (_, record) => (
        <Space size={2} wrap>
          {record.status === 'PUBLISHED' && (
            <>
              <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => navigate(`/jobs/${record.id}`)}>
                查看
              </Button>
              <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(record)}>
                编辑
              </Button>
              <Button type="link" size="small" danger icon={<StopOutlined />} onClick={() => close(record)}>
                关闭
              </Button>
            </>
          )}
        </Space>
      ),
    },
  ]

  return (
    <div className="dashboard-page">
      <PageHeader
        eyebrow="JOB MANAGEMENT"
        title="职位管理"
        subtitle="创建职位后立即发布，可继续编辑内容或关闭招聘。"
        extra={
          <Button type="primary" className="btn-gradient" icon={<PlusOutlined />} onClick={openCreate}>
            发布职位
          </Button>
        }
      />

      <div className="filter-inline panel">
        <div className="filter-inline-left">
          <Input
            allowClear
            prefix={<SearchOutlined className="muted-icon" />}
            placeholder="搜索职位名称"
            value={keywordInput}
            onChange={(event) => setKeywordInput(event.target.value)}
            onPressEnter={search}
            style={{ width: 260 }}
          />
          <Button type="primary" icon={<SearchOutlined />} onClick={search}>搜索</Button>
          <Select
            value={status}
            onChange={(value) => {
              setStatus(value)
              setPage(1)
            }}
            style={{ minWidth: 150 }}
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
            <Table<CompanyJobItem>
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
                showTotal={(count) => `共 ${count} 个职位`}
              />
            </div>
          </>
        ) : (
          <EmptyState
            title="还没有职位"
            description="创建并发布第一个职位，即可开始接收投递。"
            action={<Button type="primary" onClick={openCreate}>发布职位</Button>}
          />
        )}
      </div>

      <div className="job-status-guide">
        {Object.entries(JOB_STATUS_META).map(([key, meta]) => (
          <Tag key={key} bordered={false} className={`status-pill tone-${meta.tone}`}>
            <span className="status-dot" /> {meta.label}
          </Tag>
        ))}
        <span>招聘中职位可编辑；关闭后不可重新发布。</span>
      </div>

      <JobFormModal
        open={modalOpen}
        title={editingJob ? '编辑职位' : '发布职位'}
        initial={editingJob}
        saving={saving}
        onCancel={() => setModalOpen(false)}
        onSubmit={submitJob}
      />
    </div>
  )
}
