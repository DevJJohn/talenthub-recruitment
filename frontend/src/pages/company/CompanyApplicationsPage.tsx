import { useCallback, useEffect, useRef, useState } from 'react'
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
  Tabs,
  Tag,
  Timeline,
} from 'antd'
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  EyeOutlined,
  InboxOutlined,
  PhoneOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { companyApi } from '@/api/company'
import type {
  ApplicationStatus,
  CompanyApplicationDetail,
  CompanyApplicationItem,
} from '@/api/types'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { PageHeader } from '@/components/PageHeader'
import { ApplicationStatusTag } from '@/components/StatusTag'
import { useAsyncData } from '@/hooks/useAsyncData'
import { APPLICATION_STATUS_META, EDUCATION_LABELS } from '@/utils/constants'
import { formatDate, formatDateTime, formatWorkYears, fromNow } from '@/utils/format'

const PAGE_SIZE = 10

function parseApplicationId(value: string | undefined): number | null {
  if (!value || !/^\d+$/.test(value)) return null
  const parsed = Number(value)
  return parsed > 0 ? parsed : null
}

export function CompanyApplicationsPage() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const { applicationId } = useParams()
  const routeApplicationId = parseApplicationId(applicationId)
  const [searchParams, setSearchParams] = useSearchParams()
  const [jobId, setJobId] = useState<number | undefined>(() => {
    const value = Number(searchParams.get('job_id'))
    return Number.isFinite(value) && value > 0 ? value : undefined
  })
  const [status, setStatus] = useState<ApplicationStatus | 'ALL' | 'PENDING'>(() =>
    searchParams.get('pending') === '1' ? 'PENDING' : 'ALL',
  )
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState<number | null>(routeApplicationId)
  const [detail, setDetail] = useState<CompanyApplicationDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)
  const [reviewDecision, setReviewDecision] = useState<'PASSED' | 'REJECTED'>('PASSED')
  const [reviewNote, setReviewNote] = useState('')
  const [reviewOpen, setReviewOpen] = useState(false)
  const [reviewing, setReviewing] = useState(false)
  const detailRequest = useRef(0)
  const selectedIdRef = useRef<number | null>(routeApplicationId)
  const reviewTarget = useRef<number | null>(null)
  const reviewInFlight = useRef(false)
  const mounted = useRef(true)
  const appliedRoute = useRef<number | null | undefined>(undefined)

  const jobsState = useAsyncData(() => companyApi.jobs({ page: 1, page_size: 50 }), [])
  const state = useAsyncData(
    () =>
      companyApi.applications({
        job_id: jobId,
        status: status === 'ALL' || status === 'PENDING' ? undefined : status,
        pending: status === 'PENDING',
        page,
        page_size: PAGE_SIZE,
      }),
    [jobId, status, page],
  )

  useEffect(() => {
    const raw = Number(searchParams.get('job_id'))
    setJobId(Number.isFinite(raw) && raw > 0 ? raw : undefined)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams.toString()])

  const pendingParam = searchParams.get('pending') === '1'
  useEffect(() => {
    if (pendingParam) setStatus('PENDING')
  }, [pendingParam])

  const changeStatus = (value: ApplicationStatus | 'ALL' | 'PENDING') => {
    setStatus(value)
    setPage(1)
    const next = new URLSearchParams(searchParams)
    if (value === 'PENDING') next.set('pending', '1')
    else next.delete('pending')
    setSearchParams(next, { replace: true })
  }

  const changeJob = (value?: number) => {
    setJobId(value)
    setPage(1)
    const next = new URLSearchParams(searchParams)
    if (value) next.set('job_id', String(value))
    else next.delete('job_id')
    setSearchParams(next, { replace: true })
  }

  const clearDetail = useCallback(() => {
    detailRequest.current += 1
    selectedIdRef.current = null
    reviewTarget.current = null
    setSelectedId(null)
    setDetail(null)
    setDetailError(null)
    setDetailLoading(false)
    setReviewOpen(false)
    setReviewNote('')
  }, [])

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      appliedRoute.current = undefined
      detailRequest.current += 1
    }
  }, [])

  const loadDetail = useCallback(
    async (id: number) => {
      if (reviewInFlight.current) return
      const requestId = ++detailRequest.current
      selectedIdRef.current = id
      reviewTarget.current = null
      setSelectedId(id)
      setDetail(null)
      setDetailError(null)
      setDetailLoading(true)
      setReviewOpen(false)
      setReviewNote('')
      try {
        const data = await companyApi.application(id)
        if (!mounted.current) return
        // Opening an application may change its read state, even for an older request.
        state.reload()
        window.dispatchEvent(new Event('notifications:changed'))
        if (requestId !== detailRequest.current || selectedIdRef.current !== id) return
        if (data.id !== id) throw new Error('投递详情与当前选择不一致，请重试')
        setDetail(data)
      } catch (error) {
        if (!mounted.current || requestId !== detailRequest.current) return
        const text = error instanceof Error ? error.message : '加载投递详情失败'
        setDetailError(text)
        message.error(text)
      } finally {
        if (mounted.current && requestId === detailRequest.current) setDetailLoading(false)
      }
    },
    [message, state.reload],
  )

  // Keep deep links and browser navigation consistent with the selected drawer.
  useEffect(() => {
    if (reviewing || appliedRoute.current === routeApplicationId) return
    appliedRoute.current = routeApplicationId
    if (routeApplicationId === null) {
      clearDetail()
      return
    }
    void loadDetail(routeApplicationId)
  }, [routeApplicationId, loadDetail, clearDetail, reviewing])

  const openDetail = (application: CompanyApplicationItem) => {
    if (reviewInFlight.current) return
    if (routeApplicationId === application.id) {
      void loadDetail(application.id)
      return
    }
    detailRequest.current += 1
    selectedIdRef.current = application.id
    reviewTarget.current = null
    setSelectedId(application.id)
    setDetail(null)
    setDetailError(null)
    setDetailLoading(true)
    setReviewOpen(false)
    const query = searchParams.toString()
    navigate(`/company/applications/${application.id}${query ? `?${query}` : ''}`)
  }

  const closeDrawer = () => {
    if (reviewInFlight.current) return
    clearDetail()
    if (routeApplicationId !== null) {
      const query = searchParams.toString()
      navigate(`/company/applications${query ? `?${query}` : ''}`, { replace: true })
    }
  }

  const openReview = (decision: 'PASSED' | 'REJECTED') => {
    if (reviewInFlight.current || !detail || detail.id !== selectedIdRef.current || detail.status !== 'VIEWED') return
    reviewTarget.current = detail.id
    setReviewDecision(decision)
    setReviewNote('')
    setReviewOpen(true)
  }

  const submitReview = async () => {
    const id = reviewTarget.current
    if (reviewInFlight.current || id === null || !detail || detail.id !== id || selectedIdRef.current !== id) return
    reviewInFlight.current = true
    setReviewing(true)
    try {
      const updated = await companyApi.reviewApplication(id, {
        status: reviewDecision,
        review_note: reviewNote.trim() || null,
      })
      if (!mounted.current) return
      if (updated.id !== id) throw new Error('投递详情与当前选择不一致，请重试')
      if (selectedIdRef.current === id) setDetail(updated)
      reviewTarget.current = null
      setReviewOpen(false)
      state.reload()
      window.dispatchEvent(new Event('notifications:changed'))
      message.success(reviewDecision === 'PASSED' ? '已标记为初筛通过' : '已标记为初筛不通过')
    } catch (error) {
      if (mounted.current) message.error(error instanceof Error ? error.message : '提交审核结果失败')
    } finally {
      reviewInFlight.current = false
      if (mounted.current) setReviewing(false)
    }
  }

  const items = state.data?.items ?? []
  const unreadCount = items.filter((item) => item.unread).length

  return (
    <div className="dashboard-page">
      <PageHeader
        eyebrow="APPLICATION INBOX"
        title="投递管理"
        subtitle="查看本企业收到的所有投递，打开简历即自动标记为已查看。"
        extra={
          <div className="page-summary-chip">
            <InboxOutlined />
            <span>{state.data?.total ?? 0} 份投递</span>
            {unreadCount > 0 && <em>{unreadCount} 未读</em>}
          </div>
        }
      />

      <div className="filter-inline panel">
        <div className="filter-inline-left">
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="全部职位"
            value={jobId}
            onChange={changeJob}
            style={{ minWidth: 240 }}
            options={(jobsState.data?.items ?? []).map((job) => ({
              value: job.id,
              label: job.title,
            }))}
          />
          <Select
            value={status}
            onChange={changeStatus}
            style={{ minWidth: 160 }}
            options={[
              { value: 'ALL', label: '全部状态' },
              { value: 'PENDING', label: '待审核' },
              ...Object.entries(APPLICATION_STATUS_META).map(([value, meta]) => ({
                value,
                label: meta.label,
              })),
            ]}
          />
        </div>
        <span className="muted small-text">共 {state.data?.total ?? 0} 份投递</span>
      </div>

      {state.loading ? (
        <div className="skeleton-list">
          {[1, 2, 3].map((item) => (
            <div className="panel" key={item}><Skeleton active avatar paragraph={{ rows: 2 }} /></div>
          ))}
        </div>
      ) : state.error ? (
        <ErrorState message={state.error} onRetry={state.reload} />
      ) : items.length > 0 ? (
        <>
          <div className="application-list">
            {items.map((application) => (
              <button
                type="button"
                className={`application-card company-application-card ${application.unread ? 'unread' : ''}`}
                key={application.id}
                disabled={reviewing}
                onClick={() => openDetail(application)}
              >
                <span className="candidate-mark large">{Array.from(application.seeker_name)[0]}</span>
                <div className="application-card-main">
                  <div className="application-card-title">
                    <h3>{application.seeker_name}</h3>
                    {application.unread && <span className="unread-label">NEW</span>}
                    <ApplicationStatusTag status={application.status} />
                  </div>
                  <div className="application-card-meta">
                    <span>{application.job_title}</span>
                    <span><PhoneOutlined /> {application.seeker_phone_masked || '未提供联系手机'}</span>
                    <span>投递于 {formatDateTime(application.applied_at)}</span>
                  </div>
                </div>
                <span className="application-card-action">
                  <EyeOutlined /> 查看简历
                </span>
              </button>
            ))}
          </div>
          <div className="pagination-wrap">
            <Pagination
              current={page}
              pageSize={PAGE_SIZE}
              total={state.data?.total ?? 0}
              showSizeChanger={false}
              hideOnSinglePage={(state.data?.total ?? 0) <= PAGE_SIZE}
              onChange={setPage}
              showTotal={(count) => `共 ${count} 份投递`}
            />
          </div>
        </>
      ) : (
        <EmptyState
          icon={<TeamOutlined />}
          title="还没有收到投递"
          description="发布职位后，求职者的投递会出现在这里。打开简历即可查看快照并进行初筛。"
          action={<Button type="primary" onClick={() => window.location.assign('/company/jobs')}>去发布职位</Button>}
        />
      )}

      <Drawer
        open={selectedId !== null}
        onClose={closeDrawer}
        closable={!reviewing}
        maskClosable={!reviewing}
        keyboard={!reviewing}
        width={760}
        title="投递详情"
        className="detail-drawer application-drawer"
        destroyOnHidden
      >
        {detailLoading ? (
          <Skeleton active avatar paragraph={{ rows: 12 }} />
        ) : detailError ? (
          <ErrorState
            message={detailError}
            onRetry={() => {
              if (selectedId !== null) void loadDetail(selectedId)
            }}
          />
        ) : detail && detail.id === selectedId ? (
          <div className="drawer-detail">
            <div className="drawer-detail-head candidate-head">
              <div className="candidate-head-main">
                <span className="candidate-mark xl">{Array.from(detail.resume_snapshot.profile.full_name || '求')[0]}</span>
                <div>
                  <span className="eyebrow">CANDIDATE #{detail.seeker_id}</span>
                  <h2>{detail.resume_snapshot.profile.full_name || '求职者'}</h2>
                  <p>{detail.job.title}</p>
                </div>
              </div>
              <ApplicationStatusTag status={detail.status} />
            </div>

            <div className="candidate-contact-strip">
              <span><PhoneOutlined /> {detail.resume_snapshot.profile.phone || '未提供手机'}</span>
              <span><TeamOutlined /> {formatWorkYears(detail.resume_snapshot.profile.work_years)}</span>
              <span><UserOutlined /> {EDUCATION_LABELS[detail.resume_snapshot.profile.education_level]}</span>
            </div>

            <div className="meta-strip">
              <div><span>投递时间</span><strong>{formatDateTime(detail.applied_at)}</strong></div>
              <div><span>查看时间</span><strong>{detail.viewed_at ? formatDateTime(detail.viewed_at) : '尚未查看'}</strong></div>
              <div><span>审核时间</span><strong>{detail.reviewed_at ? formatDateTime(detail.reviewed_at) : '尚未审核'}</strong></div>
            </div>

            {detail.status === 'PASSED' || detail.status === 'REJECTED' ? (
              <div className={`review-note-box ${detail.status === 'PASSED' ? 'success' : 'danger'}`}>
                <strong>{detail.status === 'PASSED' ? '初筛已通过' : '初筛未通过'}</strong>
                <p>{detail.review_note || '未填写审核备注'}</p>
              </div>
            ) : detail.status === 'VIEWED' ? (
              <div className="review-action-bar">
                <div>
                  <strong>给出初筛结果</strong>
                  <p>审核结果为终态，提交后不可修改；备注将对求职者可见。</p>
                </div>
                <Space>
                  <Button type="primary" icon={<CheckCircleOutlined />} onClick={() => openReview('PASSED')}>
                    初筛通过
                  </Button>
                  <Button danger icon={<CloseCircleOutlined />} onClick={() => openReview('REJECTED')}>
                    不通过
                  </Button>
                </Space>
              </div>
            ) : (
              <div className="info-banner">
                <EyeOutlined />
                <div>
                  <strong>该投递尚未查看</strong>
                  <p>刷新或重新打开详情后，系统会自动记录查看时间。</p>
                </div>
              </div>
            )}

            <Tabs
              className="drawer-tabs"
              items={[
                {
                  key: 'resume',
                  label: '简历快照',
                  children: (
                    <div className="resume-snapshot">
                      <div className="snapshot-section">
                        <h3>基本信息</h3>
                        <div className="snapshot-profile">
                          <div><span>姓名</span><strong>{detail.resume_snapshot.profile.full_name || '未填写'}</strong></div>
                          <div><span>联系手机</span><strong>{detail.resume_snapshot.profile.phone || '未填写'}</strong></div>
                          <div><span>所在城市</span><strong>{detail.resume_snapshot.profile.city || '未填写'}</strong></div>
                          <div><span>最高学历</span><strong>{EDUCATION_LABELS[detail.resume_snapshot.profile.education_level]}</strong></div>
                          <div><span>工作年限</span><strong>{formatWorkYears(detail.resume_snapshot.profile.work_years)}</strong></div>
                        </div>
                        {detail.resume_snapshot.profile.self_intro && (
                          <p className="snapshot-intro">{detail.resume_snapshot.profile.self_intro}</p>
                        )}
                      </div>

                      <div className="snapshot-section">
                        <h3>教育经历</h3>
                        {detail.resume_snapshot.education.length > 0 ? (
                          detail.resume_snapshot.education.map((item, index) => (
                            <div className="snapshot-row" key={`${item.school}-${index}`}>
                              <div>
                                <strong>{item.school}</strong>
                                <span>{item.major || '专业未填写'} · {EDUCATION_LABELS[item.degree]}</span>
                              </div>
                              <span>{formatDate(item.start_date)} - {item.end_date ? formatDate(item.end_date) : '至今'}</span>
                              {item.description && <p>{item.description}</p>}
                            </div>
                          ))
                        ) : (
                          <p className="muted">无教育经历</p>
                        )}
                      </div>

                      <div className="snapshot-section">
                        <h3>工作经历</h3>
                        {detail.resume_snapshot.experience.length > 0 ? (
                          detail.resume_snapshot.experience.map((item, index) => (
                            <div className="snapshot-row" key={`${item.company_name}-${index}`}>
                              <div>
                                <strong>{item.company_name} · {item.position}</strong>
                                {item.is_internship && <Tag bordered={false} className="soft-tag">实习</Tag>}
                              </div>
                              <span>{formatDate(item.start_date)} - {item.end_date ? formatDate(item.end_date) : '至今'}</span>
                              {item.description && <p>{item.description}</p>}
                            </div>
                          ))
                        ) : (
                          <p className="muted">无工作经历</p>
                        )}
                      </div>

                      <div className="snapshot-section">
                        <h3>技能标签</h3>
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
                  ),
                },
                {
                  key: 'history',
                  label: '状态历史',
                  children: (
                    <Timeline
                      items={detail.history.map((item) => ({
                        color:
                          item.to_status === 'PASSED'
                            ? 'green'
                            : item.to_status === 'REJECTED'
                              ? 'red'
                              : 'blue',
                        children: (
                          <div className="timeline-child">
                            <div>
                              <strong>{APPLICATION_STATUS_META[item.to_status].label}</strong>
                              {item.from_status && (
                                <span className="muted"> · 从 {APPLICATION_STATUS_META[item.from_status].label}</span>
                              )}
                            </div>
                            <span>{formatDateTime(item.created_at)}</span>
                            {item.note && <p>{item.note}</p>}
                          </div>
                        ),
                      }))}
                    />
                  ),
                },
              ]}
            />

            <div className="drawer-actions">
              <span className="muted small-text">投递于 {fromNow(detail.applied_at)}</span>
              <Button disabled={reviewing} onClick={closeDrawer}>关闭</Button>
            </div>
          </div>
        ) : null}
      </Drawer>

      <Modal
        open={reviewOpen}
        title={reviewDecision === 'PASSED' ? '确认初筛通过' : '确认初筛不通过'}
        onCancel={() => {
          if (reviewInFlight.current) return
          reviewTarget.current = null
          setReviewOpen(false)
        }}
        closable={!reviewing}
        maskClosable={!reviewing}
        keyboard={!reviewing}
        cancelButtonProps={{ disabled: reviewing }}
        onOk={submitReview}
        okText={reviewDecision === 'PASSED' ? '确认通过' : '确认不通过'}
        cancelText="取消"
        okButtonProps={{ danger: reviewDecision === 'REJECTED' }}
        confirmLoading={reviewing}
        width={520}
        className="review-modal"
        destroyOnHidden
      >
        <p className="modal-lead">
          {reviewDecision === 'PASSED'
            ? '通过后，求职者会收到站内通知。PASSED 仅表示简历初筛通过，不代表录用。'
            : '不通过后，求职者会收到站内通知，且审核结果不可再次修改。'}
        </p>
        <Input.TextArea
          rows={4}
          maxLength={2000}
          showCount
          value={reviewNote}
          onChange={(event) => setReviewNote(event.target.value)}
          placeholder="填写对求职者可见的审核备注（可选）"
        />
      </Modal>
    </div>
  )
}
