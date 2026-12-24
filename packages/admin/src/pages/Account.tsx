import { ADMIN_TOKEN_KEY, LOGIN_URL } from '@/constants';
import { request } from '@umijs/max';
import { Button, Card, Form, Input, message } from 'antd';
import { useEffect, useState } from 'react';

export default function Account() {
  const store = Number(localStorage.getItem('storeid')) > 0;
  const [form] = Form.useForm();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (store)
      request('/api/admin/account/store')
        .then((r) => {
          if (r.success) form.setFieldsValue(r.data);
          else message.error(r.errorMsg);
        })
        .catch(() => message.error('无法读取店铺资料'));
  }, [store]);
  async function save(path: string, data: Record<string, string>) {
    setBusy(true);
    try {
      const r = await request('/api/admin/account/' + path, {
        method: 'PUT',
        data,
      });
      if (!r.success) {
        message.error(r.errorMsg);
        return;
      }
      if (path === 'password') {
        localStorage.removeItem(ADMIN_TOKEN_KEY);
        window.location.replace(LOGIN_URL);
      } else message.success('店铺资料已更新');
    } catch {
      message.error('保存失败，请检查输入后重试');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      style={{
        display: 'grid',
        gap: 18,
        gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))',
      }}
    >
      {store && (
        <Card title="本店资料">
          <Form
            form={form}
            layout="vertical"
            onFinish={(v) => save('store', v)}
          >
            {Object.entries({
              name: '店铺名称',
              contact: '联系人',
              phone: '联系手机',
              address: '店铺地址',
            }).map(([key, label]) => (
              <Form.Item
                key={key}
                name={key}
                label={label}
                rules={[
                  {
                    required: true,
                    whitespace: true,
                    message: '请填写' + label,
                  },
                  ...(key === 'phone'
                    ? [
                        {
                          pattern: /^1[0-9]{10}$/,
                          message: '请输入 11 位手机号',
                        },
                      ]
                    : []),
                ]}
              >
                <Input
                  maxLength={key === 'address' ? 150 : key === 'name' ? 40 : 30}
                />
              </Form.Item>
            ))}
            <Button type="primary" htmlType="submit" loading={busy}>
              保存店铺资料
            </Button>
          </Form>
        </Card>
      )}
      <Card title="修改登录密码">
        <Form
          layout="vertical"
          onFinish={({ current, next }) => save('password', { current, next })}
        >
          <Form.Item
            name="current"
            label="原密码"
            rules={[{ required: true, message: '请输入原密码' }]}
          >
            <Input.Password autoComplete="current-password" />
          </Form.Item>
          <Form.Item
            name="next"
            label="新密码"
            rules={[
              {
                required: true,
                min: 8,
                max: 24,
                message: '请输入 8 至 24 位新密码',
              },
            ]}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Form.Item
            name="confirm"
            label="确认新密码"
            dependencies={['next']}
            rules={[
              ({ getFieldValue }) => ({
                validator(_, value) {
                  return value && value === getFieldValue('next')
                    ? Promise.resolve()
                    : Promise.reject(new Error('两次输入不一致'));
                },
              }),
            ]}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={busy}>
            修改并重新登录
          </Button>
        </Form>
      </Card>
    </div>
  );
}
