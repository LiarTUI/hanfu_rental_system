import { request } from '@umijs/max';
import { Button, Form, Input, Modal, Popconfirm, Select, message } from 'antd';
import { useState } from 'react';

type Row = Record<string, string | number>;
const fields: Record<string, string[]> = {
  user: ['username', 'name', 'password', 'roleId'],
  role: ['code', 'name', 'remark', 'menus'],
  menu: ['name', 'path'],
  dict: ['code', 'name', 'value', 'label'],
};
const labels: Record<string, string> = {
  username: '登录账号',
  name: '名称',
  password: '新密码',
  roleId: '平台角色',
  code: '编码',
  remark: '备注',
  menus: '业务菜单（默认包含工作台）',
  path: '目录路径，如 /reports',
  value: '字典值',
  label: '展示标签',
};
export default function Actions({
  kind,
  row,
  refresh,
}: {
  kind: string;
  row?: Row;
  refresh: () => void;
}) {
  const [form] = Form.useForm();
  const [mode, setMode] = useState('');
  const [busy, setBusy] = useState(false);
  const [options, setOptions] = useState<{ value: string; label: string }[]>(
    [],
  );
  const url = '/api/admin/system/' + kind + (row ? '/' + row.id : '');
  const keys =
    mode === 'grant'
      ? [kind === 'user' ? 'roleId' : 'menus']
      : mode === 'reset'
      ? ['password']
      : fields[kind];
  const builtIn = ['STORE_MANAGER', 'SUPER_ADMIN'].includes(String(row?.code));
  async function open(action: string) {
    form.resetFields();
    try {
      if (action !== 'reset' && kind === 'user') {
        const res = await request('/api/admin/system/role');
        const choices = res.data
          .filter(
            (r: Row) =>
              !['STORE_MANAGER', 'SUPER_ADMIN'].includes(String(r.code)),
          )
          .map((r: Row) => ({ label: r.name, value: String(r.id) }));
        if (!choices.length) {
          message.info('请先在角色管理中新增平台业务角色');
          return;
        }
        setOptions(choices);
        if (row) form.setFieldValue('roleId', String(row.roleId));
      }
      if (kind === 'role') {
        const res = await request('/api/admin/system/menu');
        const choices = res.data
          .filter((r: Row) => ['list', 'sku'].includes(String(r.path)))
          .map((r: Row) => ({ label: r.name, value: String(r.id) }));
        setOptions(choices);
        if (row)
          form.setFieldValue(
            'menus',
            String(row.grants)
              .split(',')
              .filter((id) =>
                choices.some((v: { value: string }) => v.value === id),
              ),
          );
      }
      setMode(action);
    } catch {
      message.error('权限数据读取失败');
    }
  }
  async function save(remove = false) {
    const data = remove ? undefined : await form.validateFields();
    setBusy(true);
    try {
      const res = await request(url + (remove || !row ? '' : '/' + mode), {
        method: remove ? 'DELETE' : row ? 'PUT' : 'POST',
        data,
      });
      if (!res.success) {
        message.error(res.errorMsg);
        return;
      }
      message.success('操作成功');
      setMode('');
      refresh();
    } catch {
      message.error('操作失败，请检查输入和关联记录');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {!row ? (
        <Button type="primary" onClick={() => open('create')}>
          {kind === 'menu' ? '新增目录' : '新增'}
        </Button>
      ) : (
        <>
          {((kind === 'user' &&
            Number(row.storeId) === 0 &&
            !Number(row.protectedAdmin)) ||
            (kind === 'role' && !builtIn)) && (
            <Button type="link" onClick={() => open('grant')}>
              {kind === 'role' ? '分配菜单' : '分配角色'}
            </Button>
          )}
          {kind === 'user' && !Number(row.protectedAdmin) && (
            <Button type="link" onClick={() => open('reset')}>
              重置密码
            </Button>
          )}
          {!builtIn &&
            (kind !== 'user' ||
              (Number(row.storeId) === 0 && !Number(row.protectedAdmin))) && (
              <Popconfirm
                title={'确认删除「' + row.name + '」？'}
                onConfirm={() => save(true)}
              >
                <Button danger type="link">
                  删除
                </Button>
              </Popconfirm>
            )}
        </>
      )}
      <Modal
        open={!!mode}
        title={
          mode === 'reset'
            ? '重置员工密码'
            : mode === 'grant'
            ? '调整授权'
            : '新增记录'
        }
        confirmLoading={busy}
        onCancel={() => setMode('')}
        onOk={() => save()}
        okText="保存"
        cancelText="取消"
        forceRender
      >
        {kind === 'menu' && (
          <p>新增目录仅登记菜单元数据。可访问的页面由已部署的路由决定。</p>
        )}
        <Form form={form} layout="vertical">
          {keys.map((k) => (
            <Form.Item
              key={k}
              label={labels[k]}
              name={k}
              rules={[
                { required: k !== 'remark', message: '请填写' + labels[k] },
              ]}
            >
              {['roleId', 'menus'].includes(k) ? (
                <Select
                  options={options}
                  mode={k === 'menus' ? 'multiple' : undefined}
                />
              ) : k === 'password' ? (
                <Input.Password
                  autoComplete="new-password"
                  maxLength={24}
                  placeholder="8 至 24 位"
                />
              ) : (
                <Input maxLength={30} />
              )}
            </Form.Item>
          ))}
        </Form>
      </Modal>
    </>
  );
}
