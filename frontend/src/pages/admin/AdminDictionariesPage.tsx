import { useEffect, useState } from 'react'
import {
  App,
  Button,
  Form,
  Input,
  Modal,
  Skeleton,
  Space,
  Switch,
  Table,
  Tabs,
  Tag,
  type TableColumnsType,
} from 'antd'
import {
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
  TagsOutlined,
} from '@ant-design/icons'
import { adminApi } from '@/api/admin'
import type { AdminDictionaryItem, DictionaryKind } from '@/api/types'
import { EmptyState } from '@/components/EmptyState'
import { ErrorState } from '@/components/ErrorState'
import { PageHeader } from '@/components/PageHeader'
import { useAsyncData } from '@/hooks/useAsyncData'

interface DictionaryFormValues {
  name: string
  code?: string
  is_active: boolean
}

const KIND_META: Record<DictionaryKind, { label: string; description: string; hasCode: boolean }> = {
  industries: {
    label: '行业',
    description: '企业资料中可选择的行业分类；被企业引用后不能物理删除。',
    hasCode: false,
  },
  cities: {
    label: '城市',
    description: '企业与职位的城市选项，需要唯一的城市代码（如 HKG）。',
    hasCode: true,
  },
  skills: {
    label: '技能',
    description: '求职者在线简历中可选择的技能标签字典。',
    hasCode: false,
  },
}

export function AdminDictionariesPage() {
  const { message, modal } = App.useApp()
  const [activeKind, setActiveKind] = useState<DictionaryKind>('industries')
  const [form] = Form.useForm<DictionaryFormValues>()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<AdminDictionaryItem | null>(null)
  const [saving, setSaving] = useState(false)
  const [togglingId, setTogglingId] = useState<number | null>(null)

  const state = useAsyncData(() => adminApi.dictionaries(), [])
  const meta = KIND_META[activeKind]
  const data = state.data

  useEffect(() => {
    if (!modalOpen) return
    if (editing) {
      form.setFieldsValue({
        name: editing.name,
        code: editing.code || undefined,
        is_active: editing.is_active,
      })
    } else {
      form.resetFields()
      form.setFieldsValue({ is_active: true })
    }
  }, [modalOpen, editing, form])

  const openCreate = () => {
    setEditing(null)
    setModalOpen(true)
  }

  const openEdit = (item: AdminDictionaryItem) => {
    setEditing(item)
    setModalOpen(true)
  }

  const submit = async (values: DictionaryFormValues) => {
    if (meta.hasCode && !editing && !values.code?.trim()) {
      message.warning('请填写城市代码')
      return
    }
    setSaving(true)
    try {
      if (editing) {
        await adminApi.updateDictionary(activeKind, editing.id, {
          name: values.name.trim(),
          ...(meta.hasCode ? { code: values.code?.trim() } : {}),
          is_active: values.is_active,
        })
        message.success(`${meta.label}已更新`)
      } else {
        await adminApi.createDictionary(activeKind, {
          name: values.name.trim(),
          ...(meta.hasCode ? { code: values.code?.trim() } : {}),
          is_active: values.is_active,
        })
        message.success(`${meta.label}已新增`)
      }
      setModalOpen(false)
      setEditing(null)
      state.reload()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '保存字典失败')
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (item: AdminDictionaryItem, checked: boolean) => {
    setTogglingId(item.id)
    try {
      await adminApi.updateDictionary(activeKind, item.id, { is_active: checked })
      message.success(`${item.name} 已${checked ? '启用' : '停用'}`)
      state.reload()
    } catch (error) {
      message.error(error instanceof Error ? error.message : '更新状态失败')
    } finally {
      setTogglingId(null)
    }
  }

  const remove = (item: AdminDictionaryItem) => {
    modal.confirm({
      title: `删除${meta.label}「${item.name}」？`,
      content: '只有未被引用的字典项可以物理删除；已被引用时请改为停用。',
      okText: '确认删除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        try {
          await adminApi.deleteDictionary(activeKind, item.id)
          message.success(`${meta.label}已删除`)
          state.reload()
        } catch (error) {
          message.error(error instanceof Error ? error.message : '删除失败')
        }
      },
    })
  }

  const columns: TableColumnsType<AdminDictionaryItem> = [
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
      render: (value: string) => <strong>{value}</strong>,
    },
    ...(meta.hasCode
      ? [
          {
            title: '城市代码',
            dataIndex: 'code',
            key: 'code',
            width: 150,
            render: (value: string | undefined) => (
              <Tag bordered={false} className="mono-tag">{value || '—'}</Tag>
            ),
          },
        ]
      : []),
    {
      title: '状态',
      dataIndex: 'is_active',
      key: 'is_active',
      width: 170,
      render: (value: boolean, record) => (
        <div className="switch-cell">
          <Switch
            checked={value}
            loading={togglingId === record.id}
            onChange={(checked) => toggleActive(record, checked)}
            checkedChildren="启用"
            unCheckedChildren="停用"
          />
        </div>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 180,
      render: (_, record) => (
        <Space size={2}>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(record)}>
            编辑
          </Button>
          <Button type="link" size="small" danger icon={<DeleteOutlined />} onClick={() => remove(record)}>
            删除
          </Button>
        </Space>
      ),
    },
  ]

  const renderTable = (kind: DictionaryKind) => {
    if (state.loading) return <Skeleton active paragraph={{ rows: 6 }} />
    const items = data?.[kind] ?? []
    if (items.length === 0) {
      return (
        <EmptyState
          title={`还没有${KIND_META[kind].label}字典`}
          description={`添加${KIND_META[kind].label}后，企业或求职者即可在表单中选择。`}
          action={<Button type="primary" onClick={openCreate}>新增{KIND_META[kind].label}</Button>}
        />
      )
    }
    return (
      <Table<AdminDictionaryItem>
        rowKey="id"
        columns={columns}
        dataSource={items}
        pagination={false}
        scroll={{ x: 640 }}
      />
    )
  }

  if (state.loading) {
    return <div className="panel"><Skeleton active paragraph={{ rows: 8 }} /></div>
  }
  if (state.error || !data) {
    return <ErrorState message={state.error} onRetry={state.reload} />
  }

  return (
    <div className="dashboard-page">
      <PageHeader
        eyebrow="DICTIONARIES"
        title="字典管理"
        subtitle="维护行业、城市与技能字典。停用后不再出现在公开表单中，但历史引用保持不变。"
        extra={
          <Space>
            <Button icon={<ReloadOutlined />} onClick={state.reload}>刷新</Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
              新增{meta.label}
            </Button>
          </Space>
        }
      />

      <div className="dictionary-summary-grid">
        {(Object.keys(KIND_META) as DictionaryKind[]).map((kind) => (
          <div className={`dictionary-summary-card ${activeKind === kind ? 'active' : ''}`} key={kind}>
            <span className="dictionary-icon"><TagsOutlined /></span>
            <div>
              <strong>{KIND_META[kind].label}</strong>
              <span>{data[kind].length} 项 · {data[kind].filter((item) => item.is_active).length} 启用</span>
            </div>
          </div>
        ))}
      </div>

      <div className="panel dictionary-panel">
        <Tabs
          activeKey={activeKind}
          onChange={(key) => setActiveKind(key as DictionaryKind)}
          items={(Object.keys(KIND_META) as DictionaryKind[]).map((kind) => ({
            key: kind,
            label: `${KIND_META[kind].label} (${data[kind].length})`,
            children: (
              <div>
                <div className="dictionary-tab-head">
                  <p>{KIND_META[kind].description}</p>
                  <Button type="primary" size="small" icon={<PlusOutlined />} onClick={openCreate}>
                    新增{KIND_META[kind].label}
                  </Button>
                </div>
                {renderTable(kind)}
              </div>
            ),
          }))}
        />
      </div>

      <Modal
        open={modalOpen}
        title={`${editing ? '编辑' : '新增'}${meta.label}`}
        onCancel={() => {
          setModalOpen(false)
          setEditing(null)
        }}
        onOk={() => form.submit()}
        okText="保存"
        cancelText="取消"
        confirmLoading={saving}
        width={480}
        forceRender
      >
        <Form form={form} layout="vertical" requiredMark="optional" onFinish={submit}>
          <Form.Item
            name="name"
            label={`${meta.label}名称`}
            rules={[
              { required: true, message: `请输入${meta.label}名称` },
              { max: 100, message: '最多 100 个字符' },
            ]}
          >
            <Input placeholder={`输入${meta.label}名称`} maxLength={100} />
          </Form.Item>
          {meta.hasCode && (
            <Form.Item
              name="code"
              label="城市代码"
              rules={[
                { required: true, message: '请输入城市代码' },
                { max: 20, message: '最多 20 个字符' },
              ]}
              extra="建议使用 3 位大写字母，例如 HKG、SZX。"
            >
              <Input placeholder="例如 HKG" maxLength={20} />
            </Form.Item>
          )}
          <Form.Item name="is_active" label="启用状态" valuePropName="checked">
            <Switch checkedChildren="启用" unCheckedChildren="停用" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
