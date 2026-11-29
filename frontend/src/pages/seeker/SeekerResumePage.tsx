import { useEffect, useState } from 'react'
import {
  App,
  Button,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Skeleton,
  Switch,
  Tabs,
  Tag,
} from 'antd'
import {
  BankOutlined,
  CalendarOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  ReadOutlined,
  TagsOutlined,
} from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { seekerApi } from '@/api/seeker'
import type {
  EducationItem,
  EducationPayload,
  ExperienceItem,
  ExperiencePayload,
} from '@/api/types'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { PageHeader } from '@/components/PageHeader'
import { useAsyncData } from '@/hooks/useAsyncData'
import { useDictionaries } from '@/hooks/useDictionaries'
import { EDUCATION_OPTIONS } from '@/utils/constants'
import { formatDate } from '@/utils/format'

const { RangePicker } = DatePicker
const DEGREE_OPTIONS = EDUCATION_OPTIONS.filter((option) => option.value !== 'ANY')

interface EducationFormValues {
  school: string
  major?: string
  degree: 'COLLEGE' | 'BACHELOR' | 'MASTER' | 'PHD'
  dates: [Dayjs, Dayjs | null]
  description?: string
  sort_order?: number
}

interface ExperienceFormValues {
  company_name: string
  position: string
  dates: [Dayjs, Dayjs | null]
  description?: string
  is_internship: boolean
  sort_order?: number
}

export function SeekerResumePage() {
  const { message, modal } = App.useApp()
  const { dictionaries } = useDictionaries()
  const [activeTab, setActiveTab] = useState('education')
  const state = useAsyncData(async () => {
    const [educations, experiences, skills] = await Promise.all([
      seekerApi.educations(),
      seekerApi.experiences(),
      seekerApi.skills(),
    ])
    return { educations, experiences, skills }
  }, [])

  const [educationForm] = Form.useForm<EducationFormValues>()
  const [experienceForm] = Form.useForm<ExperienceFormValues>()
  const [educationModalOpen, setEducationModalOpen] = useState(false)
  const [experienceModalOpen, setExperienceModalOpen] = useState(false)
  const [editingEducation, setEditingEducation] = useState<EducationItem | null>(null)
  const [editingExperience, setEditingExperience] = useState<ExperienceItem | null>(null)
  const [savingEducation, setSavingEducation] = useState(false)
  const [savingExperience, setSavingExperience] = useState(false)
  const [selectedSkillIds, setSelectedSkillIds] = useState<number[]>([])
  const [savingSkills, setSavingSkills] = useState(false)

  useEffect(() => {
    if (state.data) setSelectedSkillIds(state.data.skills.map((skill) => skill.skill_id))
  }, [state.data])

  if (state.loading) {
    return <div className="panel"><Skeleton active paragraph={{ rows: 10 }} /></div>
  }
  if (state.error || !state.data) {
    return <ErrorState message={state.error} onRetry={state.reload} />
  }

  const { educations, experiences, skills } = state.data

  const openEducation = (item?: EducationItem) => {
    setEditingEducation(item || null)
    if (item) {
      educationForm.setFieldsValue({
        school: item.school,
        major: item.major || undefined,
        degree: item.degree as EducationFormValues['degree'],
        dates: [dayjs(item.start_date), item.end_date ? dayjs(item.end_date) : null],
        description: item.description || undefined,
        sort_order: item.sort_order,
      })
    } else {
      educationForm.resetFields()
      educationForm.setFieldsValue({
        degree: 'BACHELOR',
        dates: [dayjs(), null],
        sort_order: educations.length,
      })
    }
    setEducationModalOpen(true)
  }

  const submitEducation = async () => {
    const values = await educationForm.validateFields()
    const payload: EducationPayload = {
      school: values.school.trim(),
      major: values.major?.trim() || null,
      degree: values.degree,
      start_date: values.dates[0].format('YYYY-MM-DD'),
      end_date: values.dates[1] ? values.dates[1].format('YYYY-MM-DD') : null,
      description: values.description?.trim() || null,
      sort_order: values.sort_order ?? 0,
    }
    setSavingEducation(true)
    try {
      if (editingEducation) {
        await seekerApi.updateEducation(editingEducation.id, payload)
        message.success('教育经历已更新')
      } else {
        await seekerApi.createEducation(payload)
        message.success('教育经历已添加')
      }
      setEducationModalOpen(false)
      state.reload()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '保存教育经历失败')
    } finally {
      setSavingEducation(false)
    }
  }

  const deleteEducation = (item: EducationItem) => {
    modal.confirm({
      title: '删除这段教育经历？',
      content: `${item.school} · ${item.major || ''}`,
      okText: '删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        try {
          await seekerApi.deleteEducation(item.id)
          message.success('教育经历已删除')
          state.reload()
        } catch (error) {
          message.error(error instanceof Error ? error.message : '删除失败')
        }
      },
    })
  }

  const openExperience = (item?: ExperienceItem) => {
    setEditingExperience(item || null)
    if (item) {
      experienceForm.setFieldsValue({
        company_name: item.company_name,
        position: item.position,
        dates: [dayjs(item.start_date), item.end_date ? dayjs(item.end_date) : null],
        description: item.description || undefined,
        is_internship: item.is_internship,
        sort_order: item.sort_order,
      })
    } else {
      experienceForm.resetFields()
      experienceForm.setFieldsValue({
        dates: [dayjs(), null],
        is_internship: false,
        sort_order: experiences.length,
      })
    }
    setExperienceModalOpen(true)
  }

  const submitExperience = async () => {
    const values = await experienceForm.validateFields()
    const payload: ExperiencePayload = {
      company_name: values.company_name.trim(),
      position: values.position.trim(),
      start_date: values.dates[0].format('YYYY-MM-DD'),
      end_date: values.dates[1] ? values.dates[1].format('YYYY-MM-DD') : null,
      description: values.description?.trim() || null,
      is_internship: Boolean(values.is_internship),
      sort_order: values.sort_order ?? 0,
    }
    setSavingExperience(true)
    try {
      if (editingExperience) {
        await seekerApi.updateExperience(editingExperience.id, payload)
        message.success('工作经历已更新')
      } else {
        await seekerApi.createExperience(payload)
        message.success('工作经历已添加')
      }
      setExperienceModalOpen(false)
      state.reload()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '保存工作经历失败')
    } finally {
      setSavingExperience(false)
    }
  }

  const deleteExperience = (item: ExperienceItem) => {
    modal.confirm({
      title: '删除这段工作经历？',
      content: `${item.company_name} · ${item.position}`,
      okText: '删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        try {
          await seekerApi.deleteExperience(item.id)
          message.success('工作经历已删除')
          state.reload()
        } catch (error) {
          message.error(error instanceof Error ? error.message : '删除失败')
        }
      },
    })
  }

  const saveSkills = async () => {
    setSavingSkills(true)
    try {
      await seekerApi.replaceSkills(selectedSkillIds)
      message.success('技能标签已更新')
      state.reload()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '保存技能失败')
    } finally {
      setSavingSkills(false)
    }
  }

  const educationContent = (
    <div className="resume-section">
      <div className="resume-section-head">
        <div>
          <h3>教育经历</h3>
          <p>按时间倒序或自定义排序展示，最多建议 20 条。</p>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => openEducation()}>
          添加教育经历
        </Button>
      </div>
      {educations.length === 0 ? (
        <EmptyState
          icon={<ReadOutlined />}
          title="还没有教育经历"
          description="添加学校、专业与学历，让企业快速了解你的教育背景。"
          action={<Button type="primary" onClick={() => openEducation()}>添加第一段教育经历</Button>}
        />
      ) : (
        <div className="resume-list">
          {educations.map((item) => (
            <div className="resume-item" key={item.id}>
              <span className="resume-icon"><ReadOutlined /></span>
              <div className="resume-item-main">
                <div className="resume-item-title">
                  <h4>{item.school}</h4>
                  <Tag bordered={false} className="soft-tag">
                    {DEGREE_OPTIONS.find((option) => option.value === item.degree)?.label || item.degree}
                  </Tag>
                </div>
                <div className="resume-item-meta">
                  <span>{item.major || '专业未填写'}</span>
                  <span><CalendarOutlined /> {formatDate(item.start_date)} - {item.end_date ? formatDate(item.end_date) : '至今'}</span>
                </div>
                {item.description && <p>{item.description}</p>}
              </div>
              <div className="resume-item-actions">
                <Button type="text" icon={<EditOutlined />} onClick={() => openEducation(item)}>编辑</Button>
                <Button type="text" danger icon={<DeleteOutlined />} onClick={() => deleteEducation(item)}>删除</Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )

  const experienceContent = (
    <div className="resume-section">
      <div className="resume-section-head">
        <div>
          <h3>工作 / 实习经历</h3>
          <p>突出你的职责与成果，实习经历同样值得展示。</p>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => openExperience()}>
          添加工作经历
        </Button>
      </div>
      {experiences.length === 0 ? (
        <EmptyState
          icon={<BankOutlined />}
          title="还没有工作或实习经历"
          description="添加公司、职位与起止时间，让简历更有说服力。"
          action={<Button type="primary" onClick={() => openExperience()}>添加第一段经历</Button>}
        />
      ) : (
        <div className="resume-list">
          {experiences.map((item) => (
            <div className="resume-item" key={item.id}>
              <span className="resume-icon"><BankOutlined /></span>
              <div className="resume-item-main">
                <div className="resume-item-title">
                  <h4>{item.position}</h4>
                  {item.is_internship && <Tag bordered={false} className="soft-tag">实习</Tag>}
                </div>
                <div className="resume-item-meta">
                  <span>{item.company_name}</span>
                  <span><CalendarOutlined /> {formatDate(item.start_date)} - {item.end_date ? formatDate(item.end_date) : '至今'}</span>
                </div>
                {item.description && <p>{item.description}</p>}
              </div>
              <div className="resume-item-actions">
                <Button type="text" icon={<EditOutlined />} onClick={() => openExperience(item)}>编辑</Button>
                <Button type="text" danger icon={<DeleteOutlined />} onClick={() => deleteExperience(item)}>删除</Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )

  const skillsContent = (
    <div className="resume-section">
      <div className="resume-section-head">
        <div>
          <h3>技能标签</h3>
          <p>从技能字典中选择你的核心能力，最多 50 项。</p>
        </div>
        <Button type="primary" loading={savingSkills} onClick={saveSkills}>
          保存技能
        </Button>
      </div>
      <div className="skill-editor panel-inset">
        <div className="skill-editor-head">
          <span><TagsOutlined /> 已选择 {selectedSkillIds.length} 项技能</span>
          <button type="button" className="text-action" onClick={() => setSelectedSkillIds([])}>
            清空
          </button>
        </div>
        <Select
          mode="multiple"
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="搜索并选择技能，例如 Python、SQL、项目管理"
          value={selectedSkillIds}
          onChange={(values) => setSelectedSkillIds(values)}
          options={(dictionaries?.skills ?? []).map((skill) => ({
            value: skill.id,
            label: skill.name,
          }))}
          maxTagCount="responsive"
          style={{ width: '100%' }}
        />
        <div className="selected-skill-chips">
          {selectedSkillIds.map((skillId) => {
            const skill = dictionaries?.skills.find((item) => item.id === skillId)
            return skill ? <Tag key={skillId} className="skill-chip">{skill.name}</Tag> : null
          })}
        </div>
      </div>
      {skills.length > 0 && (
        <p className="muted small-text">
          最近保存的技能：{skills.map((skill) => skill.name).join('、')}
        </p>
      )}
    </div>
  )

  return (
    <div className="dashboard-page">
      <PageHeader
        eyebrow="ONLINE RESUME"
        title="我的简历"
        subtitle="教育、经历与技能会在投递时生成快照，企业看到的是投递当时的版本。"
      />

      <div className="panel resume-panel">
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={[
            { key: 'education', label: `教育经历 (${educations.length})`, children: educationContent },
            { key: 'experience', label: `工作经历 (${experiences.length})`, children: experienceContent },
            { key: 'skills', label: `技能标签 (${skills.length})`, children: skillsContent },
          ]}
        />
      </div>

      <Modal
        title={editingEducation ? '编辑教育经历' : '添加教育经历'}
        open={educationModalOpen}
        onCancel={() => setEducationModalOpen(false)}
        onOk={submitEducation}
        confirmLoading={savingEducation}
        okText="保存"
        cancelText="取消"
        width={640}
        destroyOnHidden
      >
        <Form form={educationForm} layout="vertical" requiredMark="optional" className="modal-form">
          <Form.Item name="school" label="学校" rules={[{ required: true, message: '请输入学校名称' }]}>
            <Input placeholder="例如 City University of Hong Kong" maxLength={200} />
          </Form.Item>
          <div className="form-grid">
            <Form.Item name="major" label="专业">
              <Input placeholder="例如 Computer Science" maxLength={200} />
            </Form.Item>
            <Form.Item name="degree" label="学历" rules={[{ required: true, message: '请选择学历' }]}>
              <Select options={DEGREE_OPTIONS} placeholder="选择学历" />
            </Form.Item>
          </div>
          <Form.Item
            name="dates"
            label="起止时间"
            rules={[{ required: true, message: '请选择起止时间' }]}
            extra="结束时间留空表示至今。"
          >
            <RangePicker
              style={{ width: '100%' }}
              allowEmpty={[false, true]}
              placeholder={['开始时间', '结束时间（可留空）']}
            />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={3} maxLength={5000} showCount placeholder="GPA、主修课程、校园经历等" />
          </Form.Item>
          <Form.Item name="sort_order" label="排序值" extra="数字越小越靠前，可用于调整展示顺序。">
            <InputNumber min={0} max={999} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={editingExperience ? '编辑工作经历' : '添加工作经历'}
        open={experienceModalOpen}
        onCancel={() => setExperienceModalOpen(false)}
        onOk={submitExperience}
        confirmLoading={savingExperience}
        okText="保存"
        cancelText="取消"
        width={640}
        destroyOnHidden
      >
        <Form form={experienceForm} layout="vertical" requiredMark="optional" className="modal-form">
          <div className="form-grid">
            <Form.Item name="company_name" label="公司" rules={[{ required: true, message: '请输入公司名称' }]}>
              <Input placeholder="例如 Acme 科技有限公司" maxLength={200} />
            </Form.Item>
            <Form.Item name="position" label="职位" rules={[{ required: true, message: '请输入职位名称' }]}>
              <Input placeholder="例如 后端开发工程师" maxLength={200} />
            </Form.Item>
          </div>
          <Form.Item
            name="dates"
            label="起止时间"
            rules={[{ required: true, message: '请选择起止时间' }]}
            extra="结束时间留空表示至今。"
          >
            <RangePicker
              style={{ width: '100%' }}
              allowEmpty={[false, true]}
              placeholder={['开始时间', '结束时间（可留空）']}
            />
          </Form.Item>
          <Form.Item name="description" label="工作内容">
            <Input.TextArea rows={3} maxLength={5000} showCount placeholder="描述职责、项目与成果" />
          </Form.Item>
          <div className="form-grid">
            <Form.Item name="is_internship" label="是否实习" valuePropName="checked">
              <Switch checkedChildren="实习" unCheckedChildren="全职" />
            </Form.Item>
            <Form.Item name="sort_order" label="排序值" extra="数字越小越靠前。">
              <InputNumber min={0} max={999} style={{ width: '100%' }} />
            </Form.Item>
          </div>
        </Form>
      </Modal>
    </div>
  )
}
