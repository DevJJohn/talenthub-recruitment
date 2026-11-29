import { useState } from 'react'
import { App, Button, Form, Input, Segmented } from 'antd'
import {
  ArrowRightOutlined,
  LockOutlined,
  MailOutlined,
  PhoneOutlined,
  UserOutlined,
} from '@ant-design/icons'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { authApi, type RegisterPayload } from '@/api/auth'
import { AuthShell } from '@/pages/auth/AuthShell'
import type { UserRole } from '@/api/types'

interface RegisterValues {
  role: Exclude<UserRole, 'ADMIN'>
  email?: string
  phone?: string
  full_name?: string
  password: string
  confirm: string
}

const passwordRule = {
  validator: (_: unknown, value: string) => {
    if (!value) return Promise.reject(new Error('请输入密码'))
    if (value.length < 8) return Promise.reject(new Error('密码至少 8 位'))
    if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) {
      return Promise.reject(new Error('密码需同时包含字母和数字'))
    }
    if (new TextEncoder().encode(value).length > 72) {
      return Promise.reject(new Error('密码过长，请控制在 72 字节以内'))
    }
    return Promise.resolve()
  },
}

export function RegisterPage() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const initialRole: Exclude<UserRole, 'ADMIN'> =
    searchParams.get('role') === 'company' ? 'COMPANY' : 'SEEKER'
  const [form] = Form.useForm<RegisterValues>()
  const [role, setRole] = useState<Exclude<UserRole, 'ADMIN'>>(initialRole)
  const [contactType, setContactType] = useState<'email' | 'phone'>('email')
  const [submitting, setSubmitting] = useState(false)

  const onFinish = async (values: RegisterValues) => {
    const payload: RegisterPayload = {
      role: values.role,
      password: values.password,
      full_name: values.role === 'SEEKER' ? values.full_name || null : null,
      email: contactType === 'email' ? values.email || null : null,
      phone: contactType === 'phone' ? values.phone || null : null,
    }
    setSubmitting(true)
    try {
      await authApi.register(payload)
      message.success('注册成功，请使用刚创建的账号登录')
      const account = contactType === 'email' ? values.email : values.phone
      navigate(`/login?account=${encodeURIComponent(account || '')}`)
    } catch (error) {
      message.error(error instanceof Error ? error.message : '注册失败，请稍后重试')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell
      eyebrow="JOIN TALENTHUB"
      title="创建你的账号"
      subtitle="选择身份，开始维护简历或发布职位。"
      footer={
        <span>
          已有账号？<Link to="/login">直接登录</Link>
        </span>
      }
    >
      <Form
        form={form}
        layout="vertical"
        size="large"
        requiredMark={false}
        initialValues={{ role: initialRole }}
        onFinish={onFinish}
        className="auth-form"
      >
        <Form.Item name="role" label="我是">
          <Segmented
            block
            options={[
              { label: '我是求职者', value: 'SEEKER' },
              { label: '我是企业', value: 'COMPANY' },
            ]}
            onChange={(value) => setRole(value as Exclude<UserRole, 'ADMIN'>)}
          />
        </Form.Item>

        <div className="register-contact-switch">
          <Segmented
            block
            size="small"
            value={contactType}
            options={[
              { label: '邮箱注册', value: 'email' },
              { label: '手机号注册', value: 'phone' },
            ]}
            onChange={(value) => setContactType(value as 'email' | 'phone')}
          />
        </div>

        {contactType === 'email' ? (
          <Form.Item
            name="email"
            label="邮箱"
            rules={[
              { required: true, message: '请输入邮箱' },
              { type: 'email', message: '请输入有效的邮箱地址' },
            ]}
          >
            <Input prefix={<MailOutlined />} placeholder="name@example.com" autoComplete="email" />
          </Form.Item>
        ) : (
          <Form.Item
            name="phone"
            label="手机号"
            rules={[
              { required: true, message: '请输入手机号' },
              { pattern: /^\+?\d{6,20}$/, message: '请输入有效的手机号' },
            ]}
          >
            <Input prefix={<PhoneOutlined />} placeholder="例如 13800000000" autoComplete="tel" />
          </Form.Item>
        )}

        {role === 'SEEKER' && (
          <Form.Item name="full_name" label="姓名" rules={[{ max: 100, message: '姓名最多 100 个字符' }]}>
            <Input prefix={<UserOutlined />} placeholder="填写真实姓名，方便企业识别" />
          </Form.Item>
        )}

        <Form.Item name="password" label="设置密码" rules={[passwordRule]}>
          <Input.Password
            prefix={<LockOutlined />}
            placeholder="至少 8 位，包含字母和数字"
            autoComplete="new-password"
          />
        </Form.Item>
        <Form.Item
          name="confirm"
          label="确认密码"
          dependencies={['password']}
          rules={[
            { required: true, message: '请再次输入密码' },
            ({ getFieldValue }) => ({
              validator(_, value) {
                if (!value || getFieldValue('password') === value) return Promise.resolve()
                return Promise.reject(new Error('两次输入的密码不一致'))
              },
            }),
          ]}
        >
          <Input.Password
            prefix={<LockOutlined />}
            placeholder="再次输入密码"
            autoComplete="new-password"
          />
        </Form.Item>

        <Button
          type="primary"
          htmlType="submit"
          block
          loading={submitting}
          className="btn-gradient auth-submit"
        >
          创建账号 <ArrowRightOutlined />
        </Button>
      </Form>
      <div className="auth-note-card">
        企业账号注册后，请在企业工作台完善企业资料，之后即可创建并发布职位。
      </div>
    </AuthShell>
  )
}
