import { useState } from 'react'
import { App, Button, Form, Input } from 'antd'
import {
  ArrowRightOutlined,
  LockOutlined,
  MailOutlined,
  ThunderboltFilled,
  UserOutlined,
} from '@ant-design/icons'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import { AuthShell } from '@/pages/auth/AuthShell'
import { roleHomePath } from '@/utils/constants'
import { isSafeInternalPath } from '@/utils/format'
import type { UserRole } from '@/api/types'

interface LoginValues {
  account: string
  password: string
}

const DEMO_ACCOUNTS = [
  {
    role: 'SEEKER',
    label: '求职者',
    account: 'alice@example.com',
    password: 'Demo@12345',
    className: 'demo-seeker',
  },
  {
    role: 'COMPANY',
    label: '企业',
    account: 'hr@acme.example.com',
    password: 'Demo@12345',
    className: 'demo-company',
  },
  {
    role: 'ADMIN',
    label: '管理员',
    account: 'admin@example.com',
    password: 'Admin@12345',
    className: 'demo-admin',
  },
] as const

function resolveRedirect(role: UserRole, redirect: string | null): string {
  if (!isSafeInternalPath(redirect)) return roleHomePath(role)
  const prefix = role === 'SEEKER' ? '/seeker' : role === 'COMPANY' ? '/company' : '/admin'
  if (redirect.startsWith(prefix)) return redirect
  if (
    redirect === '/' ||
    redirect.startsWith('/jobs') ||
    redirect.startsWith('/companies') ||
    redirect.startsWith('/login') ||
    redirect.startsWith('/register')
  ) {
    return redirect
  }
  return roleHomePath(role)
}

export function LoginPage() {
  const { message } = App.useApp()
  const { login } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const redirect = searchParams.get('redirect')
  const prefilledAccount = searchParams.get('account') || ''
  const [form] = Form.useForm<LoginValues>()
  const [submitting, setSubmitting] = useState(false)

  const fillDemo = (account: string, password: string) => {
    form.setFieldsValue({ account, password })
    message.info('已填入演示账号，点击登录即可进入')
  }

  const onFinish = async (values: LoginValues) => {
    setSubmitting(true)
    try {
      const current = await login(values.account.trim(), values.password)
      message.success('登录成功，欢迎回来')
      navigate(resolveRedirect(current.role, redirect), { replace: true })
    } catch (error) {
      message.error(error instanceof Error ? error.message : '登录失败')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell
      eyebrow="WELCOME BACK"
      title="登录你的账号"
      subtitle="继续管理简历、职位与投递进度。"
      footer={
        <span>
          还没有账号？<Link to="/register">立即注册</Link>
        </span>
      }
    >
      <Form
        form={form}
        layout="vertical"
        size="large"
        requiredMark={false}
        initialValues={{ account: prefilledAccount }}
        onFinish={onFinish}
        className="auth-form"
      >
        <Form.Item
          name="account"
          label="邮箱或手机号"
          rules={[{ required: true, message: '请输入邮箱或手机号' }]}
        >
          <Input prefix={<UserOutlined />} placeholder="请输入登录邮箱或手机号" autoComplete="username" />
        </Form.Item>
        <Form.Item
          name="password"
          label="密码"
          rules={[{ required: true, message: '请输入密码' }]}
        >
          <Input.Password
            prefix={<LockOutlined />}
            placeholder="请输入密码"
            autoComplete="current-password"
          />
        </Form.Item>
        <Button
          type="primary"
          htmlType="submit"
          block
          loading={submitting}
          className="btn-gradient auth-submit"
        >
          登录 <ArrowRightOutlined />
        </Button>
      </Form>

      <div className="demo-login-block">
        <div className="demo-login-title">
          <ThunderboltFilled /> 演示账号 · 一键填入
        </div>
        <div className="demo-login-grid">
          {DEMO_ACCOUNTS.map((demo) => (
            <button
              type="button"
              key={demo.role}
              className={`demo-account ${demo.className}`}
              onClick={() => fillDemo(demo.account, demo.password)}
            >
              <span className="demo-role">{demo.label}</span>
              <strong>{demo.account}</strong>
              <span>{demo.password}</span>
            </button>
          ))}
        </div>
      </div>

      <p className="auth-helper">
        <MailOutlined /> 登录即表示你同意平台的演示使用说明与隐私约定。
      </p>
    </AuthShell>
  )
}
