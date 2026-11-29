import { useMemo, useState } from 'react'
import { Button, Input, Pagination, Select } from 'antd'
import {
  EnvironmentOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons'
import { publicApi } from '@/api/public'
import { CompanyCard } from '@/components/CompanyCard'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { LoadingGrid } from '@/components/LoadingGrid'
import { PageHeader } from '@/components/PageHeader'
import { useAsyncData } from '@/hooks/useAsyncData'
import { useDictionaries } from '@/hooks/useDictionaries'

const PAGE_SIZE = 12

interface CompanyFilters {
  keyword?: string
  industry_id?: number
  city_id?: number
}

export function CompaniesPage() {
  const { dictionaries } = useDictionaries()
  const [form, setForm] = useState<CompanyFilters>({})
  const [applied, setApplied] = useState<CompanyFilters>({})
  const [page, setPage] = useState(1)
  const filterKey = useMemo(() => JSON.stringify(applied), [applied])

  const state = useAsyncData(
    () =>
      publicApi.companies({
        keyword: applied.keyword || undefined,
        industry_id: applied.industry_id,
        city_id: applied.city_id,
        page,
        page_size: PAGE_SIZE,
      }),
    [filterKey, page],
  )

  const total = state.data?.total ?? 0
  const hasFilters = Boolean(applied.keyword || applied.industry_id || applied.city_id)

  const search = () => {
    setApplied({
      keyword: form.keyword?.trim() || undefined,
      industry_id: form.industry_id,
      city_id: form.city_id,
    })
    setPage(1)
  }

  const reset = () => {
    setForm({})
    setApplied({})
    setPage(1)
  }

  return (
    <div className="browse-page">
      <section className="page-hero page-hero-companies">
        <div className="container page-hero-inner">
          <PageHeader
            eyebrow="DISCOVER COMPANIES"
            title="先了解企业，再选择投递"
            subtitle="浏览正在招聘的企业，从行业、城市与团队规模判断是否适合你。"
            extra={
              <div className="hero-count-pill">
                <strong>{state.loading ? '…' : total}</strong>
                <span>家企业正在招聘</span>
              </div>
            }
          />
        </div>
      </section>

      <div className="container browse-container">
        <div className="filter-panel">
          <div className="filter-grid company-filter-grid">
            <Input
              size="large"
              allowClear
              prefix={<SearchOutlined className="muted-icon" />}
              placeholder="搜索企业名称"
              value={form.keyword}
              onChange={(event) => setForm((previous) => ({ ...previous, keyword: event.target.value }))}
              onPressEnter={search}
              className="filter-keyword"
            />
            <Select
              size="large"
              allowClear
              placeholder="行业"
              value={form.industry_id}
              onChange={(value) => setForm((previous) => ({ ...previous, industry_id: value }))}
              options={(dictionaries?.industries ?? []).map((industry) => ({
                value: industry.id,
                label: industry.name,
              }))}
            />
            <Select
              size="large"
              allowClear
              placeholder="城市"
              suffixIcon={<EnvironmentOutlined />}
              value={form.city_id}
              onChange={(value) => setForm((previous) => ({ ...previous, city_id: value }))}
              options={(dictionaries?.cities ?? []).map((city) => ({
                value: city.id,
                label: city.name,
              }))}
            />
            <div className="filter-actions">
              <Button type="primary" size="large" icon={<SearchOutlined />} onClick={search}>
                搜索企业
              </Button>
              <Button size="large" icon={<ReloadOutlined />} onClick={reset}>
                重置
              </Button>
            </div>
          </div>
        </div>

        <div className="results-heading">
          <div>
            <h2>企业列表</h2>
            <p>{state.loading ? '正在加载企业…' : `共找到 ${total} 家企业`}</p>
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
            <div className="cards-grid company-grid">
              {state.data.items.map((company) => (
                <CompanyCard key={company.id} company={company} />
              ))}
            </div>
            <div className="pagination-wrap">
              <Pagination
                current={page}
                pageSize={PAGE_SIZE}
                total={total}
                showSizeChanger={false}
                hideOnSinglePage={total <= PAGE_SIZE}
                onChange={setPage}
                showTotal={(count) => `共 ${count} 家企业`}
              />
            </div>
          </>
        ) : (
          <EmptyState
            title="没有找到匹配的企业"
            description="换一个企业名称、行业或城市再试试。"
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
