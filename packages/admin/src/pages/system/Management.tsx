import { request } from '@umijs/max';
import {
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Table,
  Tag,
  message,
} from 'antd';
import { useEffect, useState } from 'react';
import Actions from './Actions';

const configs = {
  user: {
    title: '员工账号',
    fields: ['username', 'name', 'phone', 'roles', 'storeId', 'status'],
    edit: ['name', 'phone', 'status'],
  },
  role: {
    title: '角色管理',
    fields: ['code', 'name', 'members', 'menus', 'remark'],
    edit: ['name', 'remark'],
  },
  menu: {
    title: '菜单管理',
    fields: ['parentId', 'name', 'path', 'perms', 'sortNum'],
    edit: ['name', 'sortNum'],
  },
  dict: {
    title: '字典管理',
    fields: ['code', 'name', 'value', 'label', 'sortNum'],
    edit: ['name', 'label', 'sortNum'],
  },
};
const labels: Record<string, string> = {
  username: '登录账号',
  name: '名称',
  phone: '电话',
  roles: '角色',
  storeId: '店铺编号',
  status: '账号状态',
  code: '编码',
  members: '关联账号数',
  menus: '关联菜单数',
  remark: '备注',
  parentId: '上级编号',
  path: '路径',
  perms: '权限标识',
  sortNum: '排序',
  value: '字典值',
  label: '展示标签',
};
type Row = Record<string, string | number>;

export default function Management({ kind }: { kind: keyof typeof configs }) {
  const config = configs[kind];
  const url = '/api/admin/system/' + kind;
  const [rows, setRows] = useState<Row[]>([]);
  const [editing, setEditing] = useState<Row>();
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();
  async function load() {
    setLoading(true);
    try {
      const res = await request(url);
      if (!res.success) throw new Error(res.errorMsg);
      setRows(res.data);
    } catch {
      message.error('无法读取' + config.title);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, [kind]);
  async function save() {
    const data = await form.validateFields();
    setSaving(true);
    try {
      const res = await request(url + '/' + editing?.id, {
        method: 'PUT',
        data,
      });
      if (!res.success) {
        message.error(res.errorMsg);
        return;
      }
      setEditing(undefined);
      message.success('已保存');
      await load();
    } catch {
      message.error('保存失败，请检查输入后重试');
    } finally {
      setSaving(false);
    }
  }
  return (
    <Card
      title={config.title}
      extra={
        <div style={{ display: 'flex', gap: 12 }}>
          <Actions kind={kind} refresh={load} />
          <Input.Search
            allowClear
            placeholder="搜索当前列表"
            onChange={(e) => setFilter(e.target.value.trim().toLowerCase())}
          />
        </div>
      }
    >
      <Table<Row>
        rowKey="id"
        loading={loading}
        scroll={{ x: 820 }}
        dataSource={rows.filter((r) =>
          Object.values(r).some((v) =>
            String(v).toLowerCase().includes(filter),
          ),
        )}
        columns={[
          { title: '编号', dataIndex: 'id', width: 85 },
          ...config.fields.map((key) => ({
            title: labels[key],
            dataIndex: key,
            render: (v: string | number) =>
              key === 'status' ? (
                <Tag color={Number(v) ? 'green' : 'default'}>
                  {Number(v) ? '启用' : '停用'}
                </Tag>
              ) : (
                v ?? '—'
              ),
          })),
          {
            title: '操作',
            render: (_, r) => (
              <>
                <Button
                  type="link"
                  onClick={() => {
                    setEditing(r);
                    form.setFieldsValue(r);
                  }}
                >
                  编辑
                </Button>
                <Actions row={r} kind={kind} refresh={load} />
              </>
            ),
          },
        ]}
      />
      <Modal
        title={'编辑' + config.title}
        open={!!editing}
        forceRender
        onCancel={() => setEditing(undefined)}
        onOk={save}
        confirmLoading={saving}
        okText="保存"
        cancelText="取消"
      >
        <Form form={form} layout="vertical">
          {config.edit.map((k) => (
            <Form.Item
              key={k}
              name={k}
              label={labels[k]}
              rules={[
                {
                  required: !['remark', 'phone'].includes(k),
                  message: '请填写' + labels[k],
                },
              ]}
            >
              {k === 'status' ? (
                <Select
                  options={[
                    { value: 1, label: '启用' },
                    { value: 0, label: '停用' },
                  ]}
                />
              ) : k === 'sortNum' ? (
                <InputNumber min={0} max={9999} precision={0} />
              ) : (
                <Input
                  maxLength={k === 'remark' ? 100 : k === 'phone' ? 15 : 30}
                />
              )}
            </Form.Item>
          ))}
        </Form>
      </Modal>
    </Card>
  );
}
