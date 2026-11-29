import { useEffect, useState } from 'react'
import { Button, Drawer, Pagination, Select, Skeleton, Tag, Timeline } from 'antd'
import {
  BellOutlined,
  ClockCircleOutlined,
  FileTextOutlined,
  SendOutlined,
} from '@ant-design/icons'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { seekerApi } from '@/api/seeker'
import type { ApplicationStatus } from '@/api/types'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { PageHeader } from '@/components/PageHeader'
import { ApplicationStatusTag } from '@/components/StatusTag'
import { useAsyncData } from '@/hooks/useAsyncData'
import { APPLICATION_STATUS_META, EDUCATION_LABELS } from '@/utils/constants'
import { formatDate, formatDateTime, formatSalary } from '@/utils/format'

const PAGE_SIZE = 10

function parseApplicationId(value: string | undefined): number | null {
  if (!value || !/^\d+$/.test(value)) return null
  const parsed = Number(value)
  return parsed > 0 ? parsed : null
}

export function SeekerApplicationsPage() {
  const navigate = useNavigate()
  const { applicationId } = useParams()
  const routeApplicationId = parseApplicationId(applicationId)
  const [status, setStatus] = useState<ApplicationStatus | 'ALL'>('ALL')
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState<number | null>(routeApplicationId)

  // Notifications link straight to /seeker/applications/:id; keep the drawer
  // in sync when the route changes (including browser back/forward).
  useEffect(() => {
    setSelectedId(routeApplicationId)
  }, [routeApplicationId])

  const state = useAsyncData(
    () => seekerApi.applications({ status, page, page_size: PAGE_SIZE }),
    [status, page],
  )
  const detailState = useAsyncData(
    () => (selectedId ? seekerApi.application(selectedId) : Promise.resolve(null)),
    [selectedId],
  )
  const detail = detailState.data

  const changeStatus = (value: ApplicationStatus | 'ALL') => {
    setStatus(value)
    setPage(1)
  }

  const openDetail = (id: number) => {
    setSelectedId(id)
    navigate(`/seeker/applications/${id}`)
  }

  const closeDetail = () => {
    setSelectedId(null)
    // Drop the /:id part so refreshing or sharing no longer re-opens a drawer.
    if (routeApplicationId !== null) {
      navigate('/seeker/applications', { replace: true })
    }
  }

  return (
    <div className="dashboard-page">
      <PageHeader
        eyebrow="MY APPLICATIONS"
        title="我的投递"
        subtitle="查看每一条投递的进度、企业初筛结果与审核备注。"
        extra={
          <Link to="/jobs">
            <Button type="primary" className="btn-gradient" icon={<SendOutlined />}>
              继续找工作
            </Button>
          </Link>
        }
      />

      <div className="filter-inline panel">
        <div className="filter-inline-left">
          <span className="filter-label">投递状态</span>
          <Select
            value={status}
            onChange={changeStatus}
            style={{ minWidth: 160 }}
            options={[
              { value: 'ALL', label: '全部状态' },
              ...Object.entries(APPLICATION_STATUS_META).map(([value, meta]) => ({
                value,
                label: meta.label,
              })),
            ]}
          />
        </div>
        <span className="muted small-text">
          共 {state.data?.total ?? 0} 条投递记录
        </span>
      </div>

      {state.loading ? (
        <div className="skeleton-list">
          {[1, 2, 3].map((item) => (
            <div className="panel" key={item}>
              <Skeleton active avatar paragraph={{ rows: 2 }} />
            </div>
          ))}
        </div>
      ) : state.error ? (
        <ErrorState message={state.error} onRetry={state.reload} />
      ) : state.data && state.data.items.length > 0 ? (
        <>
          <div className="application-list">
            {state.data.items.map((application) => (
              <button
                type="button"
                className="application-card"
                key={application.id}
                onClick={() => openDetail(application.id)}
              >
                <span className="application-company-mark">
                  {Array.from(application.company_name)[0]}
                </span>
                <div className="application-card-main">
                  <div className="application-card-title">
                    <h3>{application.job_title}</h3>
                    <ApplicationStatusTag status={application.status} />
                  </div>
                  <div className="application-card-meta">
                    <span>{application.company_name}</span>
                    <span><ClockCircleOutlined /> 投递于 {formatDateTime(application.applied_at)}</span>
                  </div>
                  {application.review_note && (
                    <p className="application-note-preview">
                      审核备注：{application.review_note}
                    </p>
                  )}
                </div>
                <span className="application-card-action">查看详情</span>
              </button>
            ))}
          </div>
          <div className="pagination-wrap">
            <Pagination
              current={page}
              pageSize={PAGE_SIZE}
              total={state.data.total}
              showSizeChanger={false}
              hideOnSinglePage={state.data.total <= PAGE_SIZE}
              onChange={setPage}
              showTotal={(count) => `共 ${count} 条`}
            />
          </div>
        </>
      ) : (
        <EmptyState
          icon={<FileTextOutlined />}
          title="还没有投递记录"
          description="浏览正在招聘的职位，找到合适的机会后投出第一份简历。"
          action={
            <Link to="/jobs">
              <Button type="primary">浏览职位</Button>
            </Link>
          }
        />
      )}

      <Drawer
        open={selectedId !== null}
        onClose={closeDetail}
        width={680}
        title="投递详情"
        className="detail-drawer"
        destroyOnHidden
      >
        {detailState.loading ? (
          <Skeleton active paragraph={{ rows: 10 }} />
        ) : detailState.error ? (
          <ErrorState message={detailState.error} onRetry={detailState.reload} />
        ) : detail ? (
          <div className="drawer-detail">
            <div className="drawer-detail-head">
              <div>
                <span className="eyebrow">APPLICATION #{detail.id}</span>
                <h2>{detail.job.title}</h2>
                <p>{detail.job.company_name} · {formatSalary(detail.job.salary_min, detail.job.salary_max)}</p>
              </div>
              <ApplicationStatusTag status={detail.status} />
            </div>

            <div className="meta-strip">
              <div><span>投递时间</span><strong>{formatDateTime(detail.applied_at)}</strong></div>
              <div><span>企业查看</span><strong>{detail.viewed_at ? formatDateTime(detail.viewed_at) : '尚未查看'}</strong></div>
              <div><span>审核时间</span><strong>{detail.reviewed_at ? formatDateTime(detail.reviewed_at) : '尚未审核'}</strong></div>
            </div>

            {detail.review_note && (
              <div className={`review-note-box ${detail.status === 'PASSED' ? 'success' : 'danger'}`}>
                <strong>企业审核备注</strong>
                <p>{detail.review_note}</p>
              </div>
            )}

            {detail.status === 'SUBMITTED' && (
              <div className="info-banner">
                <BellOutlined />
                <div>
                  <strong>企业尚未查看你的简历</strong>
                  <p>简历快照已经送达企业投递箱，查看与审核结果会通过站内通知提醒你。</p>
                </div>
              </div>
            )}

            <div className="drawer-section">
              <h3>状态历史</h3>
              <Timeline
                className="application-timeline"
                items={detail.history.map((history) => ({
                  color:
                    history.to_status === 'PASSED'
                      ? 'green'
                      : history.to_status === 'REJECTED'
                        ? 'red'
                        : 'blue',
                  children: (
                    <div className="timeline-child">
                      <div>
                        <strong>{APPLICATION_STATUS_META[history.to_status].label}</strong>
                        {history.from_status && (
                          <span className="muted"> · 从 {APPLICATION_STATUS_META[history.from_status].label}</span>
                        )}
                      </div>
                      <span>{formatDateTime(history.created_at)}</span>
                      {history.note && <p>{history.note}</p>}
                    </div>
                  ),
                }))}
              />
            </div>

            <div className="drawer-section">
              <div className="drawer-section-head">
                <h3>投递时的简历快照</h3>
                <Tag bordered={false} className="soft-tag">不可变</Tag>
              </div>
              <div className="snapshot-profile">
                <div><span>姓名</span><strong>{detail.resume_snapshot.profile.full_name || '未填写'}</strong></div>
                <div><span>联系手机</span><strong>{detail.resume_snapshot.profile.phone || '未填写'}</strong></div>
                <div><span>所在城市</span><strong>{detail.resume_snapshot.profile.city || '未填写'}</strong></div>
                <div><span>最高学历</span><strong>{EDUCATION_LABELS[detail.resume_snapshot.profile.education_level]}</strong></div>
                <div><span>工作年限</span><strong>{detail.resume_snapshot.profile.work_years ?? 0} 年</strong></div>
              </div>
              {detail.resume_snapshot.profile.self_intro && (
                <p className="snapshot-intro">{detail.resume_snapshot.profile.self_intro}</p>
              )}

              <div className="snapshot-block">
                <h4>教育经历</h4>
                {detail.resume_snapshot.education.length > 0 ? (
                  detail.resume_snapshot.education.map((item, index) => (
                    <div className="snapshot-row" key={`${item.school}-${index}`}>
                      <strong>{item.school}</strong>
                      <span>{item.major || '专业未填写'} · {formatDate(item.start_date)} - {item.end_date ? formatDate(item.end_date) : '至今'}</span>
                    </div>
                  ))
                ) : (
                  <p className="muted">无教育经历</p>
                )}
              </div>
              <div className="snapshot-block">
                <h4>工作经历</h4>
                {detail.resume_snapshot.experience.length > 0 ? (
                  detail.resume_snapshot.experience.map((item, index) => (
                    <div className="snapshot-row" key={`${item.company_name}-${index}`}>
                      <strong>{item.company_name} · {item.position}</strong>
                      <span>{formatDate(item.start_date)} - {item.end_date ? formatDate(item.end_date) : '至今'}</span>
                    </div>
                  ))
                ) : (
                  <p className="muted">无工作经历</p>
                )}
              </div>
              <div className="snapshot-block">
                <h4>技能标签</h4>
                <div className="chip-row">
                  {detail.resume_snapshot.skills.length > 0 ? (
                    detail.resume_snapshot.skills.map((skill) => (
                      <Tag key={skill.skill_id} className="skill-chip">{skill.name}</Tag>
                    ))
                  ) : (
                    <p className="muted">无技能标签</p>
                  )}
                </div>
              </div>
            </div>

            <div className="drawer-actions">
              {detail.job.status === 'PUBLISHED' && detail.job.company_status === 'ACTIVE' ? (
                <Link to={`/jobs/${detail.job.id}`}>
                  <Button>查看职位</Button>
                </Link>
              ) : (
                <Tag color="default">
                  {detail.job.company_status !== 'ACTIVE'
                    ? '企业已停用'
                    : detail.job.status === 'CLOSED'
                      ? '职位已关闭'
                      : '职位已下架'}
                </Tag>
              )}
              <Button onClick={closeDetail}>关闭</Button>
            </div>
          </div>
        ) : null}
      </Drawer>
    </div>
  )
}
