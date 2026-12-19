import {
  auditProduct,
  createProduct,
  getAllProducts,
  getStoreProducts,
  resubmitProduct,
  toggleProductShelf,
  type ProductSavePayload,
} from '@/services/products';
import type { TableColumnsType } from 'antd';
import {
  Alert,
  Button,
  Descriptions,
  Form,
  Image,
  Input,
  Modal,
  Space,
  Tag,
  message,
} from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { CustomTable } from 'shared';
import ProductForm from './ProductForm';
import styles from './index.less';
import { AUDIT_STATUS, RENT_UNIT, type ProductData } from './type';

const deriveFilters = (list: ProductData[], field: 'category' | 'dynasty') =>
  [...new Set(list.map((p) => p[field]).filter(Boolean))].map((v) => ({
    text: v,
    value: v,
  }));

const fmtMoney = (v: number | null | undefined) =>
  v == null ? '-' : `¥${v.toFixed(2)}`;

function ProductList() {
  const isMerchant = Number(localStorage.getItem('storeid')) !== 0;
  const [products, setProducts] = useState<ProductData[]>([]);
  const [detailRecord, setDetailRecord] = useState<ProductData | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<'create' | 'resubmit'>('create');
  const [editing, setEditing] = useState<ProductData | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<ProductData | null>(null);
  const [rejectForm] = Form.useForm<{ remark: string }>();

  const pendingCount = useMemo(
    () => products.filter((p) => p.auditStatus === 0).length,
    [products],
  );

  const columns: TableColumnsType<ProductData> = [
    {
      title: '封面',
      dataIndex: 'coverUrl',
      key: 'coverUrl',
      width: 80,
      render: (v: string) => (v ? <Image src={v} width={48} /> : '-'),
    },
    {
      title: '商品名称',
      dataIndex: 'name',
      key: 'name',
      width: 220,
      ellipsis: true,
    },
    ...(isMerchant
      ? []
      : [
          {
            title: '店铺ID',
            dataIndex: 'storeId',
            key: 'storeId',
            width: 90,
          } as const,
        ]),
    {
      title: '类目',
      dataIndex: 'category',
      key: 'category',
      width: 110,
      filters: deriveFilters(products, 'category'),
      onFilter: (value, record) => record.category === value,
    },
    {
      title: '形制',
      dataIndex: 'dynasty',
      key: 'dynasty',
      width: 110,
      filters: deriveFilters(products, 'dynasty'),
      onFilter: (value, record) => record.dynasty === value,
    },
    {
      title: '租金',
      dataIndex: 'rentPrice',
      key: 'rentPrice',
      width: 110,
      render: (v: number) => `¥${Number(v).toFixed(2)}`,
    },
    {
      title: '押金',
      dataIndex: 'deposit',
      key: 'deposit',
      width: 100,
      render: (v: number) => `¥${Number(v).toFixed(2)}`,
    },
    {
      title: '库存',
      dataIndex: 'stock',
      key: 'stock',
      width: 80,
    },
    {
      title: '审核状态',
      dataIndex: 'auditStatus',
      key: 'auditStatus',
      width: 120,
      filters: Object.entries(AUDIT_STATUS).map(([value, s]) => ({
        text: s.text,
        value: Number(value),
      })),
      onFilter: (value, record) => record.auditStatus === Number(value),
      render: (v: number) => {
        const s = AUDIT_STATUS[v];
        return s ? <Tag color={s.color}>{s.text}</Tag> : v;
      },
    },
    {
      title: '上架状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      filters: [
        { text: '上架', value: 1 },
        { text: '下架', value: 0 },
      ],
      onFilter: (value, record) => record.status === Number(value),
      render: (v: number) =>
        v === 1 ? <Tag color="green">上架</Tag> : <Tag>下架</Tag>,
    },
    {
      title: '创建时间',
      dataIndex: 'createTime',
      key: 'createTime',
      width: 180,
    },
  ];

  useEffect(() => {
    initData();
  }, []);

  const initData = async () => {
    const res = isMerchant ? await getStoreProducts() : await getAllProducts();
    setProducts(res?.data ?? []);
  };

  const openCreate = () => {
    setFormMode('create');
    setEditing(null);
    setFormOpen(true);
  };

  const openResubmit = (record: ProductData) => {
    setFormMode('resubmit');
    setEditing(record);
    setFormOpen(true);
  };

  const handleSave = async (payload: ProductSavePayload) => {
    setSubmitting(true);
    try {
      const res =
        formMode === 'create'
          ? await createProduct(payload)
          : await resubmitProduct(editing!.id, payload);
      if (res?.success) {
        message.success(
          formMode === 'create'
            ? '已提交审核，通过前保持下架'
            : '已重新提交审核',
        );
        setFormOpen(false);
        initData();
      } else {
        message.error(res?.errorMsg ?? '提交失败');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleAudit = async (
    record: ProductData,
    passed: boolean,
    remark?: string,
  ) => {
    setActingId(String(record.id));
    try {
      const res = await auditProduct({
        productId: record.id,
        passed,
        remark,
      });
      if (res?.success) {
        message.success(passed ? '已通过并上架到市集' : '已驳回，商品保持下架');
        setDetailRecord(null);
        setRejectTarget(null);
        rejectForm.resetFields();
        initData();
      } else {
        message.error(res?.errorMsg ?? '审核失败');
      }
    } finally {
      setActingId(null);
    }
  };

  const handleRejectOk = async () => {
    const { remark } = await rejectForm.validateFields();
    if (!rejectTarget) return;
    await handleAudit(rejectTarget, false, remark);
  };

  const handleShelf = async (record: ProductData) => {
    const next: 0 | 1 = record.status === 1 ? 0 : 1;
    setActingId(String(record.id));
    try {
      const res = await toggleProductShelf({
        productId: record.id,
        status: next,
      });
      if (res?.success) {
        message.success(next === 1 ? '已上架' : '已下架');
        initData();
      } else {
        message.error(res?.errorMsg ?? '操作失败');
      }
    } finally {
      setActingId(null);
    }
  };

  return (
    <div>
      {!isMerchant && pendingCount > 0 && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 12 }}
          message={`有 ${pendingCount} 件商品待审核。通过后将自动上架到市集，驳回后商家修改再提交。`}
        />
      )}
      <CustomTable
        bordered
        rowKey="id"
        columns={columns}
        data={products}
        rowClassName={(record) =>
          record.auditStatus === 0 ? styles.pendingRow : ''
        }
        searchFields={[
          { field: 'name', label: '商品名称' },
          { field: 'category', label: '类目' },
          { field: 'dynasty', label: '形制' },
        ]}
        scroll={{ x: 'max-content' }}
        toolbar={
          isMerchant ? (
            <Button type="primary" onClick={openCreate}>
              提交上架申请
            </Button>
          ) : null
        }
        actions={[
          {
            key: 'detail',
            label: '查看',
            onClick: (r) => setDetailRecord(r),
          },
          {
            key: 'approve',
            label: '通过',
            hidden: (r) => isMerchant || r.auditStatus !== 0,
            loading: (r) => actingId === String(r.id),
            confirm: (r) => `确认通过「${r.name}」？通过后将上架到市集`,
            onClick: (r) => handleAudit(r, true),
          },
          {
            key: 'reject',
            label: '驳回',
            danger: true,
            hidden: (r) => isMerchant || r.auditStatus !== 0,
            onClick: (r) => {
              rejectForm.resetFields();
              setRejectTarget(r);
            },
          },
          {
            key: 'resubmit',
            label: '重新提交',
            hidden: (r) => !isMerchant || r.auditStatus !== 2,
            onClick: (r) => openResubmit(r),
          },
          {
            key: 'upAndDown',
            label: (record) => (record.status === 0 ? '上架' : '下架'),
            hidden: (r) => r.auditStatus !== 1,
            loading: (r) => actingId === String(r.id),
            confirm: (r) =>
              r.status === 1
                ? `确认下架「${r.name}」？下架后市集不可见`
                : `确认上架「${r.name}」？`,
            onClick: (r) => handleShelf(r),
          },
        ]}
      />
      <Modal
        title={`商品详情 ${detailRecord?.name ?? ''}`}
        open={!!detailRecord}
        width={600}
        onCancel={() => setDetailRecord(null)}
        footer={
          detailRecord && !isMerchant && detailRecord.auditStatus === 0 ? (
            <Space>
              <Button onClick={() => setDetailRecord(null)}>关闭</Button>
              <Button
                danger
                onClick={() => {
                  rejectForm.resetFields();
                  setRejectTarget(detailRecord);
                }}
              >
                驳回
              </Button>
              <Button
                type="primary"
                loading={actingId === String(detailRecord.id)}
                onClick={() => handleAudit(detailRecord, true)}
              >
                通过并上架
              </Button>
            </Space>
          ) : (
            <Button onClick={() => setDetailRecord(null)}>关闭</Button>
          )
        }
      >
        {detailRecord && (
          <Descriptions bordered size="small" column={2}>
            <Descriptions.Item label="商品名称" span={2}>
              {detailRecord.name}
            </Descriptions.Item>
            <Descriptions.Item label="封面" span={2}>
              {detailRecord.coverUrl ? (
                <Image src={detailRecord.coverUrl} width={96} />
              ) : (
                '—'
              )}
            </Descriptions.Item>
            {!isMerchant && (
              <Descriptions.Item label="店铺ID">
                {detailRecord.storeId}
              </Descriptions.Item>
            )}
            <Descriptions.Item label="库存">
              {detailRecord.stock}
            </Descriptions.Item>
            <Descriptions.Item label="类目">
              {detailRecord.category || '—'}
            </Descriptions.Item>
            <Descriptions.Item label="形制">
              {detailRecord.dynasty || '—'}
            </Descriptions.Item>
            <Descriptions.Item label="颜色">
              {detailRecord.color || '—'}
            </Descriptions.Item>
            <Descriptions.Item label="上架状态">
              {detailRecord.status === 1 ? (
                <Tag color="green">上架</Tag>
              ) : (
                <Tag>下架</Tag>
              )}
            </Descriptions.Item>
            <Descriptions.Item label="审核状态">
              {(() => {
                const s = AUDIT_STATUS[detailRecord.auditStatus];
                return s ? (
                  <Tag color={s.color}>{s.text}</Tag>
                ) : (
                  detailRecord.auditStatus
                );
              })()}
            </Descriptions.Item>
            <Descriptions.Item label="审核备注" span={2}>
              {detailRecord.auditRemark || '—'}
            </Descriptions.Item>
            <Descriptions.Item label="租金">
              {`${fmtMoney(detailRecord.rentPrice)} / ${
                RENT_UNIT[detailRecord.rentUnit] ?? ''
              }`}
            </Descriptions.Item>
            <Descriptions.Item label="起租期">
              {detailRecord.minRentPeriod != null
                ? `${detailRecord.minRentPeriod} ${
                    RENT_UNIT[detailRecord.rentUnit] ?? ''
                  }`
                : '—'}
            </Descriptions.Item>
            <Descriptions.Item label="押金">
              {fmtMoney(detailRecord.deposit)}
            </Descriptions.Item>
            <Descriptions.Item label="洗涤费">
              {fmtMoney(detailRecord.cleaningFee)}
            </Descriptions.Item>
            <Descriptions.Item label="适合身高" span={2}>
              {detailRecord.suitableHeightMin != null &&
              detailRecord.suitableHeightMax != null
                ? `${detailRecord.suitableHeightMin} ~ ${detailRecord.suitableHeightMax} cm`
                : '—'}
            </Descriptions.Item>
            <Descriptions.Item label="适合体型" span={2}>
              {detailRecord.suitableBodyShape ? (
                <span>
                  {detailRecord.suitableBodyShape.split(',').map((s) => (
                    <Tag key={s}>{s.trim()}</Tag>
                  ))}
                </span>
              ) : (
                '—'
              )}
            </Descriptions.Item>
            <Descriptions.Item label="商品描述" span={2}>
              {detailRecord.description || '—'}
            </Descriptions.Item>
            <Descriptions.Item label="创建时间">
              {detailRecord.createTime}
            </Descriptions.Item>
            <Descriptions.Item label="最近更新">
              {detailRecord.updateTime}
            </Descriptions.Item>
          </Descriptions>
        )}
      </Modal>

      <ProductForm
        open={formOpen}
        mode={formMode}
        initial={editing}
        submitting={submitting}
        onCancel={() => setFormOpen(false)}
        onSubmit={handleSave}
      />

      <Modal
        title="驳回上架申请"
        open={!!rejectTarget}
        okText="确认驳回"
        okButtonProps={{ danger: true }}
        confirmLoading={actingId === String(rejectTarget?.id ?? '')}
        onOk={handleRejectOk}
        onCancel={() => setRejectTarget(null)}
      >
        <p style={{ marginBottom: 12 }}>
          驳回「{rejectTarget?.name}
          」后商品保持下架，商家可根据原因修改后重新提交。
        </p>
        <Form form={rejectForm} layout="vertical">
          <Form.Item
            name="remark"
            label="驳回原因"
            rules={[{ required: true, message: '请填写驳回原因' }]}
          >
            <Input.TextArea
              rows={4}
              maxLength={255}
              showCount
              placeholder="请说明需要商家修改的内容"
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

export default ProductList;
