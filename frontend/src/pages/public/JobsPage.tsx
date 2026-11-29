import { useEffect, useMemo, useState } from 'react'
import { App, Button, Input, InputNumber, Pagination, Select } from 'antd'
import {
  EnvironmentOutlined,
  FilterOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons'
import { useSearchParams } from 'react-router-dom'
import { publicApi } from '@/api/public'
import type { JobType } from '@/api/types'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { JobCard } from '@/components/JobCard'
import { LoadingGrid } from '@/components/LoadingGrid'
import { PageHeader } from '@/components/PageHeader'
import { useAsyncData } from '@/hooks/useAsyncData'
import { useDictionaries } from '@/hooks/useDictionaries'
import { JOB_TYPE_OPTIONS } from '@/utils/constants'

const PAGE_SIZE = 12

interface Filters {
  keyword: string
  cityId?: number
  jobType?: JobType
  salaryMin?: number
  salaryMax?: number
  sort: 'latest' | 'salary_desc'
  page: number
}

function parseFilters(params: URLSearchParams): Filters {
  const number = (key: string) => {
    const value = Number(params.get(key))
    return Number.isFinite(value) && value > 0 ? value : undefined
  }
  const jobType = params.get('job_type') as JobType | null
  return {
    keyword: params.get('keyword') || '',
    cityId: number('city_id'),
    jobType: jobType || undefined,
    salaryMin: number('salary_min'),
    salaryMax: number('salary_max'),
    sort: params.get('sort') === 'salary_desc' ? 'salary_desc' : 'latest',
    page: number('page') || 1,
  }
}

export function JobsPage() {
  const { message } = App.useApp()
  const { dictionaries } = useDictionaries()
  const [searchParams, setSearchParams] = useSearchParams()
  const paramKey = searchParams.toString()
  const filters = useMemo(() => parseFilters(searchParams), [paramKey])
  const [form, setForm] = useState<Filters>(() => parseFilters(searchParams))

  useEffect(() => {
    setForm(parseFilters(searchParams))
  }, [paramKey])

  const state = useAsyncData(
    () =>
      publicApi.jobs({
        keyword: filters.keyword || undefined,
        city_id: filters.cityId,
        job_type: filters.jobType,
        salary_min: filters.salaryMin,
        salary_max: filters.salaryMax,
        sort: filters.sort,
        page: filters.page,
        page_size: PAGE_SIZE,
      }),
    [paramKey],
  )

  const applySearch = (page = 1, overrides: Partial<Filters> = {}) => {
    const current = { ...form, ...overrides }
    if (current.salaryMin && current.salaryMax && current.salaryMin > current.salaryMax) {
      message.warning('最低薪资不能高于最高薪资')
      return
    }
    const next = new URLSearchParams()
    if (current.keyword.trim()) next.set('keyword', current.keyword.trim())
    if (current.cityId) next.set('city_id', String(current.cityId))
    if (current.jobType) next.set('job_type', current.jobType)
    if (current.salaryMin) next.set('salary_min', String(current.salaryMin))
    if (current.salaryMax) next.set('salary_max', String(current.salaryMax))
    if (current.sort !== 'latest') next.set('sort', current.sort)
    if (page > 1) next.set('page', String(page))
    setSearchParams(next)
  }

  const reset = () => {
    setForm({ keyword: '', sort: 'latest', page: 1 })
    setSearchParams(new URLSearchParams())
  }

  const total = state.data?.total ?? 0
  const hasFilters = Boolean(
    filters.keyword || filters.cityId || filters.jobType || filters.salaryMin || filters.salaryMax,
  )

  return (
    <div className="browse-page">
      <section className="page-hero page-hero-jobs">
        <div className="container page-hero-inner">
          <PageHeader
            eyebrow="EXPLORE JOBS"
            title="发现适合你的下一份工作"
            subtitle="用关键词、城市、薪资与工作类型组合筛选，找到真正匹配的机会。"
            extra={
              <div className="hero-count-pill">
                <strong>{state.loading ? '…' : total}</strong>
                <span>个在招职位</span>
              </div>
            }
          />
        </div>
      </section>

      <div className="container browse-container">
        <div className="filter-panel">
          <div className="filter-grid">
            <Input
              size="large"
              allowClear
              prefix={<SearchOutlined className="muted-icon" />}
              placeholder="搜索职位 / 企业 / 技能"
              value={form.keyword}
              onChange={(event) => setForm((previous) => ({ ...previous, keyword: event.target.value }))}
              onPressEnter={() => applySearch(1)}
              className="filter-keyword"
            />
            <Select
              size="large"
              allowClear
              placeholder="城市"
              suffixIcon={<EnvironmentOutlined />}
              value={form.cityId}
              onChange={(value) => setForm((previous) => ({ ...previous, cityId: value }))}
              options={(dictionaries?.cities ?? []).map((city) => ({
                value: city.id,
                label: city.name,
              }))}
            />
            <Select
              size="large"
              allowClear
              placeholder="工作类型"
              value={form.jobType}
              onChange={(value) => setForm((previous) => ({ ...previous, jobType: value }))}
              options={JOB_TYPE_OPTIONS}
            />
            <Select
              size="large"
              value={form.sort}
              onChange={(value) => {
                setForm((previous) => ({ ...previous, sort: value }))
                applySearch(1, { sort: value })
              }}
              options={[
                { value: 'latest', label: '最新发布' },
                { value: 'salary_desc', label: '薪资最高' },
              ]}
            />
            <div className="salary-filter">
              <InputNumber
                size="large"
                controls={false}
                min={0}
                prefix="¥"
                placeholder="最低月薪"
                value={form.salaryMin}
                onChange={(value) =>
                  setForm((previous) => ({ ...previous, salaryMin: value ?? undefined }))
                }
              />
              <span className="salary-separator">—</span>
              <InputNumber
                size="large"
                controls={false}
                min={0}
                prefix="¥"
                placeholder="最高月薪"
                value={form.salaryMax}
                onChange={(value) =>
                  setForm((previous) => ({ ...previous, salaryMax: value ?? undefined }))
                }
              />
            </div>
            <div className="filter-actions">
              <Button type="primary" size="large" icon={<SearchOutlined />} onClick={() => applySearch(1)}>
                筛选职位
              </Button>
              <Button size="large" icon={<ReloadOutlined />} onClick={reset}>
                重置
              </Button>
            </div>
          </div>
          <div className="filter-hint">
            <FilterOutlined /> 薪资按区间重叠匹配：职位薪资与期望区间有交集即会显示
          </div>
        </div>

        <div className="results-heading">
          <div>
            <h2>
              搜索结果
              {filters.keyword && <span className="query-highlight">“{filters.keyword}”</span>}
            </h2>
            <p>
              {state.loading ? '正在为你检索职位…' : `共找到 ${total} 个职位`}
              {filters.cityId && dictionaries
                ? ` · ${dictionaries.cities.find((city) => city.id === filters.cityId)?.name ?? ''}`
                : ''}
            </p>
          </div>
          {hasFilters && (
            <Button type="link" onClick={reset}>
              清除筛选
            </Button>
          )}
        </div>

        {state.loading ? (
          <LoadingGrid count={6} />
        ) : state.error ? (
          <ErrorState message={state.error} onRetry={state.reload} />
        ) : state.data && state.data.items.length > 0 ? (
          <>
            <div className="job-list-grid">
              {state.data.items.map((job) => (
                <JobCard key={job.id} job={job} />
              ))}
            </div>
            <div className="pagination-wrap">
              <Pagination
                current={filters.page}
                pageSize={PAGE_SIZE}
                total={total}
                showSizeChanger={false}
                hideOnSinglePage={total <= PAGE_SIZE}
                onChange={(page) => applySearch(page)}
                showTotal={(count) => `共 ${count} 个职位`}
              />
            </div>
          </>
        ) : (
          <EmptyState
            title="没有找到匹配的职位"
            description="试试减少筛选条件，或换一个关键词、城市。"
            action={
              <Button type="primary" onClick={reset}>
                清空筛选条件
              </Button>
            }
          />
        )}
      </div>
    </div>
  )
}
