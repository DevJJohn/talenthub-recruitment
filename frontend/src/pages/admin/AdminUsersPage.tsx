import { useState } from 'react'
import {
  App,
  Button,
  Drawer,
  Input,
  Modal,
  Pagination,
  Select,
  Skeleton,
  Space,
  Table,
  Tag,
  Typography,
  type TableColumnsType,
} from 'antd'
import {
  KeyOutlined,
  SearchOutlined,
  StopOutlined,
  UnlockOutlined,
  UserOutlined,
} from '@ant-design/icons'
import { adminApi } from '@/api/admin'
import type {
  AccountStatus,
  AdminUserDetail,
  User,
  UserRole,
} from '@/api/types'
import { useAuth } from '@/auth/AuthContext'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { PageHeader } from '@/components/PageHeader'
import { AccountStatusTag } from '@/components/StatusTag'
import { useAsyncData } from '@/hooks/useAsyncData'
import {
  ACCOUNT_STATUS_OPTIONS,
  EDUCATION_LABELS,
  USER_ROLE_LABELS,
  USER_ROLE_OPTIONS,
} from '@/utils/constants'
import { formatDateTime } from '@/utils/format'

const PAGE_SIZE = 10

export function AdminUsersPage() {
  const { message, modal } = App.useApp()
  const { user: currentAdmin } = useAuth()
  const [role, setRole] = useState<UserRole | 'ALL'>('ALL')
  const [status, setStatus] = useState<AccountStatus | 'ALL'>('ALL')
  const [keywordInput, setKeywordInput] = useState('')
  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState(1)
  const [detailId, setDetailId] = useState<number | null>(null)
  const [detail, setDetail] = useState<AdminUserDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [resetResult, setResetResult] = useState<{ user: User; password: string } | null>(null)

  const state = useAsyncData(
    () =>
      adminApi.users({
        role,
        status,
        keyword: keyword || undefined,
        page,
        page_size: PAGE_SIZE,
      }),
    [role, status, keyword, page],
  )

  const openDetail = async (row: User) => {
    setDetailId(row.id)
    setDetail(null)
    setDetailLoading(true)
    try {
      const data = await adminApi.user(row.id)
      setDetail(data)
    } catch (error) {
      message.error(error instanceof Error ? error.message : '加载用户详情失败')
    } finally {
      setDetailLoading(false)
    }
  }

  const toggleStatus = (row: User) => {
    const nextStatus: AccountStatus = row.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE'
    modal.confirm({
      title: `${nextStatus === 'DISABLED' ? '禁用' : '启用'}账号 ${row.email || row.phone}？`,
      content:
        nextStatus === 'DISABLED'
          ? '禁用后该账号无法登录，已有 Token 会立即失效。'
          : '启用后该账号可以重新登录。',
      okText: nextStatus === 'DISABLED' ? '确认禁用' : '确认启用',
      okButtonProps: { danger: nextStatus === 'DISABLED' },
      cancelText: '取消',
      onOk: async () => {
        try {
          await adminApi.setUserStatus(row.id, nextStatus)
          message.success(nextStatus === 'DISABLED' ? '账号已禁用' : '账号已启用')
          state.reload()
        } catch (error) {
          message.error(error instanceof Error ? error.message : '操作失败')
        }
      },
    })
  }

  const resetPassword = (row: User) => {
    modal.confirm({
      title: `重置 ${row.email || row.phone} 的密码？`,
      content: '系统会生成一个临时密码，并使该用户所有现有登录会话失效。',
      okText: '生成临时密码',
      cancelText: '取消',
      onOk: async () => {
        try {
          const result = await adminApi.resetUserPassword(row.id)
          setResetResult({ user: row, password: result.temporary_password })
          state.reload()
        } catch (error) {
          message.error(error instanceof Error ? error.message : '重置密码失败')
        }
      },
    })
  }

  const columns: TableColumnsType<User> = [
    {
      title: '用户',
      key: 'user',
      width: 300,
      render: (_, record) => (
        <div className="table-title-cell">
          <strong>{record.email || record.phone || `用户 #${record.id}`}</strong>
          <span>{record.email && record.phone ? record.phone : `ID ${record.id}`}</span>
        </div>
      ),
    },
    {
      title: '角色',
      dataIndex: 'role',
      key: 'role',
      width: 110,
      render: (value: UserRole) => (
        <Tag bordered={false} className={`soft-tag role-${value.toLowerCase()}`}>
          {USER_ROLE_LABELS[value]}
        </Tag>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (value: AccountStatus) => <AccountStatusTag status={value} />,
    },
    {
      title: '注册时间',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 160,
      render: (value: string) => <span className="muted small-text">{formatDateTime(value)}</span>,
    },
    {
      title: '操作',
      key: 'actions',
      width: 280,
      render: (_, record) => (
        <Space size={2}>
          <Button type="link" size="small" icon={<UserOutlined />} onClick={() => openDetail(record)}>
            详情
          </Button>
          <Button
            type="link"
            size="small"
            icon={record.status === 'ACTIVE' ? <StopOutlined /> : <UnlockOutlined />}
            danger={record.status === 'ACTIVE'}
            disabled={record.id === currentAdmin?.id && record.status === 'ACTIVE'}
            onClick={() => toggleStatus(record)}
          >
            {record.status === 'ACTIVE' ? '禁用' : '启用'}
          </Button>
          <Button type="link" size="small" icon={<KeyOutlined />} onClick={() => resetPassword(record)}>
            重置密码
          </Button>
        </Space>
      ),
    },
  ]

  return (
    <div className="dashboard-page">
      <PageHeader
        eyebrow="USER MANAGEMENT"
        title="用户管理"
        subtitle="按角色、状态与关键词查询账号，支持禁用 / 启用与重置密码。"
      />

      <div className="filter-inline panel">
        <div className="filter-inline-left">
          <Input
            allowClear
            prefix={<SearchOutlined className="muted-icon" />}
            placeholder="搜索邮箱或手机号"
            value={keywordInput}
            onChange={(event) => setKeywordInput(event.target.value)}
            onPressEnter={() => {
              setKeyword(keywordInput.trim())
              setPage(1)
            }}
            style={{ width: 240 }}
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
            value={role}
            onChange={(value) => {
              setRole(value)
              setPage(1)
            }}
            style={{ minWidth: 130 }}
            options={[{ value: 'ALL', label: '全部角色' }, ...USER_ROLE_OPTIONS]}
          />
          <Select
            value={status}
            onChange={(value) => {
              setStatus(value)
              setPage(1)
            }}
            style={{ minWidth: 130 }}
            options={[{ value: 'ALL', label: '全部状态' }, ...ACCOUNT_STATUS_OPTIONS]}
          />
        </div>
        <span className="muted small-text">共 {state.data?.total ?? 0} 个账号</span>
      </div>

      <div className="panel data-panel">
        {state.loading ? (
          <Skeleton active paragraph={{ rows: 8 }} />
        ) : state.error ? (
          <ErrorState message={state.error} onRetry={state.reload} />
        ) : state.data && state.data.items.length > 0 ? (
          <>
            <Table<User>
              rowKey="id"
              columns={columns}
              dataSource={state.data.items}
              pagination={false}
              scroll={{ x: 960 }}
            />
            <div className="pagination-wrap">
              <Pagination
                current={page}
                pageSize={PAGE_SIZE}
                total={state.data.total}
                showSizeChanger={false}
                onChange={setPage}
                showTotal={(count) => `共 ${count} 个账号`}
              />
            </div>
          </>
        ) : (
          <EmptyState title="没有匹配的用户" description="尝试调整角色、状态或关键词。" />
        )}
      </div>

      <Drawer
        open={detailId !== null}
        onClose={() => setDetailId(null)}
        width={520}
        title="用户详情"
        destroyOnHidden
      >
        {detailLoading ? (
          <Skeleton active avatar paragraph={{ rows: 8 }} />
        ) : detail ? (
          <div className="user-detail">
            <div className="drawer-detail-head">
              <div>
                <span className="eyebrow">USER #{detail.id}</span>
                <h2>{detail.email || detail.phone}</h2>
                <p>{USER_ROLE_LABELS[detail.role]}</p>
              </div>
              <AccountStatusTag status={detail.status} />
            </div>
            <div className="account-info-list">
              <div><span>用户 ID</span><strong>{detail.id}</strong></div>
              <div><span>邮箱</span><strong>{detail.email || '未绑定'}</strong></div>
              <div><span>手机号</span><strong>{detail.phone || '未绑定'}</strong></div>
              <div><span>注册时间</span><strong>{formatDateTime(detail.created_at)}</strong></div>
              <div><span>更新时间</span><strong>{formatDateTime(detail.updated_at)}</strong></div>
            </div>
            {detail.seeker_profile && (
              <div className="drawer-section">
                <h3>求职者资料（只读）</h3>
                <div className="account-info-list">
                  <div><span>姓名</span><strong>{detail.seeker_profile.full_name || '未填写'}</strong></div>
                  <div><span>简历手机</span><strong>{detail.seeker_profile.phone || '未填写'}</strong></div>
                  <div><span>城市</span><strong>{detail.seeker_profile.city_name || '未设置'}</strong></div>
                  <div><span>最高学历</span><strong>{EDUCATION_LABELS[detail.seeker_profile.education_level]}</strong></div>
                  <div><span>工作年限</span><strong>{detail.seeker_profile.work_years} 年</strong></div>
                </div>
              </div>
            )}
            {detail.company && (
              <div className="drawer-section">
                <h3>所属企业</h3>
                <div className="account-info-list">
                  <div><span>企业名称</span><strong>{detail.company.name}</strong></div>
                  <div><span>行业 / 城市</span><strong>{detail.company.industry_name} · {detail.company.city_name}</strong></div>
                </div>
              </div>
            )}
            <p className="aside-note">
              管理员可查看用户基本资料，但不会读取该用户的投递记录或简历快照。
            </p>
          </div>
        ) : null}
      </Drawer>

      <Modal
        open={Boolean(resetResult)}
        title="临时密码已生成"
        onCancel={() => setResetResult(null)}
        onOk={() => setResetResult(null)}
        okText="我已保存"
        cancelButtonProps={{ style: { display: 'none' } }}
      >
        <p className="modal-lead">
          请将临时密码安全地交给 <strong>{resetResult?.user.email || resetResult?.user.phone}</strong>。
          该用户原有登录会话已全部失效。
        </p>
        <div className="temp-password-box">
          <Typography.Text copyable={{ text: resetResult?.password }}>
            {resetResult?.password}
          </Typography.Text>
        </div>
        <p className="muted small-text">临时密码只在此刻展示，关闭后无法再次查看。</p>
      </Modal>
    </div>
  )
}
