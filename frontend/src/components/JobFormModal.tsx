import { useEffect } from 'react'
import { Form, Input, InputNumber, Modal, Select } from 'antd'
import type {
  CompanyJobItem,
  EducationLevel,
  ExperienceLevel,
  JobDetail,
  JobPayload,
  JobType,
} from '@/api/types'
import { useDictionaries } from '@/hooks/useDictionaries'
import {
  EDUCATION_OPTIONS,
  EXPERIENCE_OPTIONS,
  JOB_TYPE_OPTIONS,
} from '@/utils/constants'

type JobFormInitial = JobDetail | CompanyJobItem

interface JobFormValues {
  title: string
  city_id: number
  salary_min: number
  salary_max: number
  job_type: JobType
  experience_level: ExperienceLevel
  education_level: EducationLevel
  description: string
  requirements?: string
}

export function JobFormModal({
  open,
  title,
  initial,
  saving,
  onCancel,
  onSubmit,
}: {
  open: boolean
  title: string
  initial?: JobFormInitial | null
  saving: boolean
  onCancel: () => void
  onSubmit: (payload: JobPayload) => Promise<void>
}) {
  const [form] = Form.useForm<JobFormValues>()
  const { dictionaries } = useDictionaries()

  useEffect(() => {
    if (!open) return
    if (initial) {
      form.setFieldsValue({
        title: initial.title,
        city_id: initial.city_id,
        salary_min: initial.salary_min,
        salary_max: initial.salary_max,
        job_type: initial.job_type,
        experience_level: initial.experience_level,
        education_level: initial.education_level,
        description: initial.description,
        requirements: initial.requirements || undefined,
      })
    } else {
      form.resetFields()
      form.setFieldsValue({
        job_type: 'FULL_TIME',
        experience_level: 'ANY',
        education_level: 'ANY',
        salary_min: 10000,
        salary_max: 20000,
      })
    }
  }, [open, initial, form])

  const handleFinish = async (values: JobFormValues) => {
    try {
      await onSubmit({
        title: values.title.trim(),
        city_id: values.city_id,
        salary_min: values.salary_min,
        salary_max: values.salary_max,
        job_type: values.job_type,
        experience_level: values.experience_level,
        education_level: values.education_level,
        description: values.description.trim(),
        requirements: values.requirements?.trim() || null,
      })
    } catch {
      // Parent already surfaced the API error; keep the modal open for retry.
    }
  }

  return (
    <Modal
      open={open}
      title={title}
      onCancel={onCancel}
      onOk={() => form.submit()}
      okText={initial ? '保存修改' : '发布职位'}
      cancelText="取消"
      confirmLoading={saving}
      width={760}
      destroyOnHidden
      className="form-modal"
    >
      <Form form={form} layout="vertical" requiredMark="optional" onFinish={handleFinish}>
        <Form.Item
          name="title"
          label="职位名称"
          rules={[{ required: true, message: '请输入职位名称' }, { max: 200, message: '最多 200 个字符' }]}
        >
          <Input placeholder="例如 后端开发工程师（Python）" maxLength={200} />
        </Form.Item>
        <div className="form-grid">
          <Form.Item name="city_id" label="工作城市" rules={[{ required: true, message: '请选择城市' }]}>
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="选择城市"
              options={(dictionaries?.cities ?? []).map((city) => ({
                value: city.id,
                label: city.name,
              }))}
            />
          </Form.Item>
          <Form.Item name="job_type" label="工作类型" rules={[{ required: true, message: '请选择工作类型' }]}>
            <Select options={JOB_TYPE_OPTIONS} placeholder="选择工作类型" />
          </Form.Item>
          <Form.Item
            name="salary_min"
            label="最低月薪（元）"
            rules={[{ required: true, message: '请输入最低月薪' }]}
          >
            <InputNumber min={0} controls={false} style={{ width: '100%' }} placeholder="例如 20000" />
          </Form.Item>
          <Form.Item
            name="salary_max"
            label="最高月薪（元）"
            dependencies={['salary_min']}
            rules={[
              { required: true, message: '请输入最高月薪' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  const min = getFieldValue('salary_min')
                  if (value === undefined || value === null || min === undefined) return Promise.resolve()
                  if (value < min) return Promise.reject(new Error('最高月薪不能低于最低月薪'))
                  return Promise.resolve()
                },
              }),
            ]}
          >
            <InputNumber min={0} controls={false} style={{ width: '100%' }} placeholder="例如 35000" />
          </Form.Item>
          <Form.Item name="experience_level" label="经验要求">
            <Select options={EXPERIENCE_OPTIONS} />
          </Form.Item>
          <Form.Item name="education_level" label="学历要求">
            <Select options={EDUCATION_OPTIONS} />
          </Form.Item>
        </div>
        <Form.Item
          name="description"
          label="职位描述"
          rules={[{ required: true, message: '请输入职位描述' }]}
        >
          <Input.TextArea
            rows={5}
            maxLength={20000}
            showCount
            placeholder="描述岗位职责、团队情况与工作内容"
          />
        </Form.Item>
        <Form.Item name="requirements" label="任职要求">
          <Input.TextArea
            rows={4}
            maxLength={20000}
            showCount
            placeholder="描述技能、经验、学历等要求"
          />
        </Form.Item>
      </Form>
    </Modal>
  )
}
