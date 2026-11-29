import { useState } from 'react'
import { Button, Input, Select } from 'antd'
import {
  ArrowRightOutlined,
  AuditOutlined,
  BankOutlined,
  CheckCircleFilled,
  EnvironmentOutlined,
  FireOutlined,
  SearchOutlined,
  SendOutlined,
  SolutionOutlined,
  ThunderboltFilled,
  UserOutlined,
} from '@ant-design/icons'
import { Link, useNavigate } from 'react-router-dom'
import { publicApi } from '@/api/public'
import { useAuth } from '@/auth/AuthContext'
import { CompanyCard } from '@/components/CompanyCard'
import { EmptyState } from '@/components/EmptyState'
import { JobCard } from '@/components/JobCard'
import { LoadingGrid } from '@/components/LoadingGrid'
import { SectionTitle } from '@/components/PageHeader'
import { useAsyncData } from '@/hooks/useAsyncData'
import { useDictionaries } from '@/hooks/useDictionaries'
import { roleHomePath } from '@/utils/constants'

const PROCESS_STEPS = [
  {
    icon: <UserOutlined />,
    title: '完善在线简历',
    text: '维护个人资料、教育经历、工作经历与技能标签，投递时自动生成简历快照。',
  },
  {
    icon: <SearchOutlined />,
    title: '找到合适职位',
    text: '按关键词、城市、薪资区间与工作类型筛选，快速定位真正匹配的机会。',
  },
  {
    icon: <SendOutlined />,
    title: '一键投递',
    text: '无需上传附件，点击投递即可把当前简历送达企业招聘负责人。',
  },
  {
    icon: <AuditOutlined />,
    title: '查看初筛结果',
    text: '企业查看简历后给出初筛结果，状态变化会第一时间进入站内通知中心。',
  },
]

export function HomePage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { dictionaries } = useDictionaries()
  const [keyword, setKeyword] = useState('')
  const [cityId, setCityId] = useState<number | undefined>()

  const jobsState = useAsyncData(() => publicApi.jobs({ page_size: 6, sort: 'latest' }), [])
  const companiesState = useAsyncData(() => publicApi.companies({ page_size: 12 }), [])

  const hotCompanies = [...(companiesState.data?.items ?? [])]
    .sort((a, b) => (b.open_jobs ?? 0) - (a.open_jobs ?? 0))
    .slice(0, 4)

  const goSearch = () => {
    const params = new URLSearchParams()
    if (keyword.trim()) params.set('keyword', keyword.trim())
    if (cityId) params.set('city_id', String(cityId))
    navigate(`/jobs?${params.toString()}`)
  }

  const workspacePath = user ? roleHomePath(user.role) : '/register'
  const workspaceLabel = user ? '进入工作台' : '创建求职者账号'

  return (
    <div className="home-page">
      <section className="home-hero">
        <div className="hero-orb hero-orb-one" />
        <div className="hero-orb hero-orb-two" />
        <div className="container hero-inner">
          <div className="hero-copy">
            <div className="hero-eyebrow">
              <span className="pulse-dot" />
              2026 校招 / 社招 · 精选机会持续更新
            </div>
            <h1>
              找到值得投入的
              <br />
              <span className="gradient-text">下一份工作</span>
            </h1>
            <p className="hero-description">
              从在线简历到企业初筛反馈，一个更专注、更透明的求职闭环。
              认真招聘的企业，正在这里等你。
            </p>

            <div className="hero-search">
              <div className="hero-search-field hero-search-keyword">
                <SearchOutlined />
                <Input
                  variant="borderless"
                  placeholder="搜索职位、企业或技能，例如 Python"
                  value={keyword}
                  onChange={(event) => setKeyword(event.target.value)}
                  onPressEnter={goSearch}
                />
              </div>
              <div className="hero-search-field hero-search-city">
                <EnvironmentOutlined />
                <Select
                  variant="borderless"
                  placeholder="选择城市"
                  allowClear
                  value={cityId}
                  onChange={(value) => setCityId(value)}
                  options={(dictionaries?.cities ?? []).map((city) => ({
                    value: city.id,
                    label: city.name,
                  }))}
                  popupMatchSelectWidth={false}
                />
              </div>
              <Button type="primary" size="large" className="hero-search-button" onClick={goSearch}>
                搜索职位
              </Button>
            </div>

            <div className="hero-tags">
              <span>热门搜索</span>
              {['Python', '前端', '数据分析', '产品经理', '实习'].map((tag) => (
                <button
                  type="button"
                  key={tag}
                  onClick={() => navigate(`/jobs?keyword=${encodeURIComponent(tag)}`)}
                >
                  {tag}
                </button>
              ))}
            </div>

            <div className="hero-metrics">
              <div>
                <strong>{jobsState.data ? `${jobsState.data.total}+` : '—'}</strong>
                <span>在招职位</span>
              </div>
              <div className="metric-divider" />
              <div>
                <strong>{companiesState.data ? `${companiesState.data.total}+` : '—'}</strong>
                <span>活跃企业</span>
              </div>
              <div className="metric-divider" />
              <div>
                <strong>{dictionaries?.cities.length || '—'}</strong>
                <span>覆盖城市</span>
              </div>
            </div>
          </div>

          <div className="hero-visual" aria-hidden="true">
            <div className="hero-preview-window">
              <div className="preview-window-bar">
                <span />
                <span />
                <span />
                <div className="preview-window-title">职位推荐</div>
              </div>
              <div className="preview-main">
                <div className="preview-company-line">
                  <span className="preview-logo">A</span>
                  <div>
                    <strong>资深后端工程师</strong>
                    <span>Acme 科技 · 香港</span>
                  </div>
                  <span className="preview-salary">25-38K</span>
                </div>
                <div className="preview-chips">
                  <span>全职</span>
                  <span>3-5 年</span>
                  <span>本科</span>
                </div>
                <div className="preview-divider" />
                <div className="preview-sections">
                  <div className="preview-section">
                    <span>匹配技能</span>
                    <div>
                      <i>Python</i>
                      <i>SQL</i>
                      <i>FastAPI</i>
                    </div>
                  </div>
                  <div className="preview-progress-row">
                    <span>资料匹配度</span>
                    <strong>92%</strong>
                  </div>
                  <div className="preview-progress">
                    <span />
                  </div>
                </div>
              </div>
            </div>
            <div className="floating-card float-card-one">
              <span className="float-icon green">
                <CheckCircleFilled />
              </span>
              <div>
                <strong>初筛通过</strong>
                <span>简历已获得企业认可</span>
              </div>
            </div>
            <div className="floating-card float-card-two">
              <span className="float-icon amber">
                <ThunderboltFilled />
              </span>
              <div>
                <strong>新投递提醒</strong>
                <span>企业收到了你的申请</span>
              </div>
            </div>
          </div>
        </div>
        <div className="hero-trust container">
          <span>支持完整求职闭环</span>
          <div>
            <em><SolutionOutlined /> 在线简历</em>
            <em><SendOutlined /> 一键投递</em>
            <em><AuditOutlined /> 初筛反馈</em>
            <em><FireOutlined /> 站内通知</em>
          </div>
        </div>
      </section>

      <section className="home-section">
        <div className="container">
          <SectionTitle
            eyebrow="LATEST OPPORTUNITIES"
            title="最新职位"
            subtitle="从技术、数据到教育与金融，找到与你方向一致的机会。"
            action={
              <Link to="/jobs" className="text-action">
                查看全部职位 <ArrowRightOutlined />
              </Link>
            }
          />
          {jobsState.loading ? (
            <LoadingGrid count={6} />
          ) : jobsState.error ? (
            <EmptyState title="职位加载失败" description={jobsState.error} action={<Button onClick={jobsState.reload}>重试</Button>} />
          ) : jobsState.data && jobsState.data.items.length > 0 ? (
            <div className="cards-grid">
              {jobsState.data.items.map((job) => (
                <JobCard key={job.id} job={job} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="暂无在招职位"
              description="企业发布职位后会第一时间出现在这里。"
              action={<Button onClick={jobsState.reload}>刷新</Button>}
            />
          )}
        </div>
      </section>

      <section className="home-section home-section-soft">
        <div className="container">
          <SectionTitle
            eyebrow="TRENDING COMPANIES"
            title="热门企业"
            subtitle="正在认真招聘的团队，从在招职位到团队规模先了解清楚。"
            action={
              <Link to="/companies" className="text-action">
                浏览全部企业 <ArrowRightOutlined />
              </Link>
            }
          />
          {companiesState.loading ? (
            <LoadingGrid count={4} />
          ) : hotCompanies.length > 0 ? (
            <div className="cards-grid company-grid">
              {hotCompanies.map((company) => (
                <CompanyCard key={company.id} company={company} />
              ))}
            </div>
          ) : (
            <EmptyState title="暂无企业" description="企业入驻后会出现在这里。" />
          )}
        </div>
      </section>

      <section className="home-section">
        <div className="container">
          <SectionTitle
            eyebrow="HOW IT WORKS"
            title="从发现机会，到收到反馈"
            subtitle="我们只保留求职真正重要的四步，让流程更轻、更清晰。"
          />
          <div className="process-grid">
            {PROCESS_STEPS.map((step, index) => (
              <div className="process-card" key={step.title}>
                <span className="process-number">0{index + 1}</span>
                <span className="process-icon">{step.icon}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="container home-cta-section">
        <div className="home-cta">
          <div>
            <span className="eyebrow light">READY WHEN YOU ARE</span>
            <h2>下一次职业选择，值得被认真对待。</h2>
            <p>完善在线简历，找到真正匹配的机会，让每一次投递都有回音。</p>
          </div>
          <div className="home-cta-actions">
            <Button size="large" className="btn-light" onClick={() => navigate(workspacePath)}>
              {user ? '进入工作台' : '免费注册'}
            </Button>
            <Button size="large" className="btn-ghost-light" onClick={() => navigate('/jobs')}>
              先看看职位
            </Button>
          </div>
          <div className="home-cta-decoration">
            <BankOutlined />
          </div>
        </div>
      </section>
    </div>
  )
}
