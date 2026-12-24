import { getStoreOrders, shipOrder } from '@/services/orders';
import type { TableColumnsType } from 'antd';
import { Form, Input, message, Modal, Select, Tabs, Tag } from 'antd';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CustomTable } from 'shared';
import GarmentList from '../GarmentList';
import { ORDER_STATUS, type OrderData } from '../list/type';

// 商家端发货管理——仅商家角色可见（access: 'menuOrderShip'）
// - 数据面：本店订单（后端按 token 过滤），前端分「待发货 / 已发货」两组
// - 操作面：填快递公司 + 物流单号提交发货（POST /api/admin/order/ship）

// 常见快递公司（下拉可搜索，未覆盖的允许手动输入）
const EXPRESS_COMPANIES = [
  '顺丰速运',
  '京东物流',
  '中通快递',
  '圆通速递',
  '申通快递',
  '韵达速递',
  '极兔速递',
  '德邦快递',
  'EMS',
  '邮政快递包裹',
];

const fmtMoney = (v: number | null | undefined) =>
  v == null ? '-' : `¥${v.toFixed(2)}`;

function MerchantShip() {
  const [orders, setOrders] = useState<OrderData[]>([]);
  const [loading, setLoading] = useState(true);
  // 当前发货弹窗的订单；非空即弹窗打开
  const [shipRecord, setShipRecord] = useState<OrderData | null>(null);
  const [shipSubmitting, setShipSubmitting] = useState(false);
  const [form] = Form.useForm<{ expressCompany: string; trackingNo: string }>();

  const initData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getStoreOrders();
      setOrders(res?.data ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    initData();
  }, [initData]);

  // 待发货:状态 1;已发货:有发货物流单号(含租赁中/待归还/定损/完成等后续状态)
  const pendingOrders = useMemo(
    () => orders.filter((o) => o.status === 1),
    [orders],
  );
  const shippedOrders = useMemo(
    () => orders.filter((o) => o.trackingNoSend != null),
    [orders],
  );

  // 两组共用的基础列
  const baseColumns: TableColumnsType<OrderData> = [
    {
      title: '订单号',
      dataIndex: 'orderNo',
      key: 'orderNo',
      width: 190,
      ellipsis: true,
    },
    {
      title: '待核对衣件',
      key: 'garments',
      width: 260,
      render: (_, order) => <GarmentList order={order} />,
    },
    {
      title: '用户ID',
      dataIndex: 'userId',
      key: 'userId',
      width: 90,
    },
    {
      title: '下单时间',
      dataIndex: 'createTime',
      key: 'createTime',
      width: 180,
    },
    {
      title: '租期',
      key: 'rent',
      width: 230,
      render: (_: any, record: OrderData) =>
        `${record.rentStartDate} ~ ${record.rentEndDate}`,
    },
    {
      title: '实付租金',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      width: 110,
      render: (v: number) => fmtMoney(v),
    },
    {
      title: '押金',
      dataIndex: 'depositAmount',
      key: 'depositAmount',
      width: 100,
      render: (v: number) => fmtMoney(v),
    },
  ];

  // 已发货组追加:订单状态 + 物流信息
  const shippedColumns: TableColumnsType<OrderData> = [
    ...baseColumns,
    {
      title: '订单状态',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (v: number) => {
        const s = ORDER_STATUS[v];
        return s ? <Tag color={s.color}>{s.text}</Tag> : v;
      },
    },
    {
      title: '快递公司',
      dataIndex: 'expressCompany',
      key: 'expressCompany',
      width: 120,
      render: (v: string | null) => v ?? '—',
    },
    {
      title: '物流单号',
      dataIndex: 'trackingNoSend',
      key: 'trackingNoSend',
      width: 170,
      ellipsis: true,
      render: (v: string | null) => v ?? '—',
    },
  ];

  const handleShipSubmit = async () => {
    if (!shipRecord) return;
    const values = await form.validateFields();
    setShipSubmitting(true);
    try {
      const res: any = await shipOrder({
        orderId: shipRecord.id,
        expressCompany: values.expressCompany,
        trackingNo: values.trackingNo.trim(),
      });
      if (res?.success === false) {
        message.error(res?.errorMsg || '发货失败');
        return;
      }
      message.success(`订单 ${shipRecord.orderNo} 发货成功`);
      setShipRecord(null);
      form.resetFields();
      // 重新拉取,该单从待发货组移入已发货组
      initData();
    } catch {
      /* 401 等由拦截器处理,其他异常保持弹窗让用户可重试 */
    } finally {
      setShipSubmitting(false);
    }
  };

  return (
    <div style={{ padding: 24 }}>
      <Tabs
        defaultActiveKey="pending"
        items={[
          {
            key: 'pending',
            label: `待发货 (${pendingOrders.length})`,
            children: (
              <CustomTable
                bordered
                rowKey="id"
                loading={loading}
                columns={baseColumns}
                data={pendingOrders}
                searchFields={[{ field: 'orderNo', label: '订单号' }]}
                actions={[
                  {
                    key: 'ship',
                    label: '发货',
                    onClick: (r) => setShipRecord(r),
                  },
                ]}
                scroll={{ x: 'max-content' }}
              />
            ),
          },
          {
            key: 'shipped',
            label: `已发货 (${shippedOrders.length})`,
            children: (
              <CustomTable
                bordered
                rowKey="id"
                loading={loading}
                columns={shippedColumns}
                data={shippedOrders}
                searchFields={[
                  { field: 'orderNo', label: '订单号' },
                  { field: 'trackingNoSend', label: '物流单号' },
                ]}
                scroll={{ x: 'max-content' }}
              />
            ),
          },
        ]}
      />

      <Modal
        title={`订单发货 ${shipRecord?.orderNo ?? ''}`}
        open={!!shipRecord}
        okText="确认发货"
        cancelText="取消"
        confirmLoading={shipSubmitting}
        onOk={handleShipSubmit}
        onCancel={() => {
          setShipRecord(null);
          form.resetFields();
        }}
        destroyOnHidden
      >
        <div style={{ marginBottom: 18 }}>
          <strong>发货清单 · 共 {shipRecord?.items?.length ?? 0} 件</strong>
          <GarmentList order={shipRecord} />
        </div>
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            name="expressCompany"
            label="快递公司"
            rules={[{ required: true, message: '请选择或输入快递公司' }]}
          >
            <Select
              showSearch
              allowClear
              // 下拉未覆盖的小物流公司可直接输入
              options={EXPRESS_COMPANIES.map((c) => ({ label: c, value: c }))}
              placeholder="选择或输入快递公司"
              // mode 不设置,单选;输入自定义值靠 showSearch + 手动回车
              optionFilterProp="label"
            />
          </Form.Item>
          <Form.Item
            name="trackingNo"
            label="物流单号"
            rules={[
              { required: true, message: '请输入物流单号' },
              {
                pattern: /^[A-Za-z0-9-]{6,32}$/,
                message: '单号为 6~32 位字母、数字或短横线',
              },
            ]}
          >
            <Input placeholder="请输入物流单号" maxLength={32} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

export default MerchantShip;
