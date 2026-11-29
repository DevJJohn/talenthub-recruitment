import type { ReactNode } from 'react'
import { CheckCircleFilled, SafetyCertificateOutlined } from '@ant-design/icons'
import { Link } from 'react-router-dom'
import { Logo } from '@/components/Logo'
import { LanguageToggle } from '@/components/LanguageToggle'

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
  eyebrow = 'TALENTHUB ACCOUNT',
}: {
  title: ReactNode
  subtitle?: ReactNode
  children: ReactNode
  footer?: ReactNode
  eyebrow?: string
}) {
  return (
    <div className="auth-shell">
      <aside className="auth-brand-panel">
        <div className="auth-brand-top">
          <Logo />
          <Link to="/" className="auth-back-link">
            返回首页
          </Link>
        </div>
        <div className="auth-brand-copy">
          <span className="eyebrow light">TALENTHUB</span>
          <h1>认真对待每一次<br />职业选择。</h1>
          <p>
            完善在线简历，搜索匹配职位，投递后实时看到企业初筛反馈。
            一个更轻、更透明的招聘闭环。
          </p>
          <div className="auth-points">
            <span><CheckCircleFilled /> 结构化在线简历，无需附件</span>
            <span><CheckCircleFilled /> 企业查看与初筛结果可追踪</span>
            <span><CheckCircleFilled /> 站内通知，不错过每一次反馈</span>
          </div>
        </div>
        <div className="auth-testimonial">
          <div className="auth-quote-mark">“</div>
          <p>真正好的招聘体验，是让求职者知道自己的简历被认真看过。</p>
          <span>— TalentHub 产品团队</span>
        </div>
        <div className="auth-brand-decoration">
          <span />
          <span />
          <span />
        </div>
      </aside>

      <main className="auth-form-panel">
        <div className="auth-form-top">
          <span className="auth-mobile-logo"><Logo /></span>
          <span className="auth-security"><SafetyCertificateOutlined /> 安全登录</span>
          <LanguageToggle />
        </div>
        <div className="auth-card">
          <div className="auth-card-head">
            {eyebrow && <span className="eyebrow">{eyebrow}</span>}
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {children}
          {footer && <div className="auth-card-footer">{footer}</div>}
        </div>
        <p className="auth-copyright">
          © {new Date().getFullYear()} TalentHub · DSC5003 数据库应用课程项目
        </p>
      </main>
    </div>
  )
}
