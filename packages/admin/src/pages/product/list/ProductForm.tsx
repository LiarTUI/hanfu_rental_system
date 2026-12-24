import {
  uploadProductCover,
  type ProductSavePayload,
} from '@/services/products';
import { MinusCircleOutlined, PlusOutlined } from '@ant-design/icons';
import { request } from '@umijs/max';
import {
  Button,
  Col,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Space,
  Upload,
  message,
} from 'antd';
import type { UploadFile } from 'antd/es/upload/interface';
import { useEffect, useState } from 'react';
import styles from './index.less';
import {
  BODY_SHAPES,
  PRODUCT_CATEGORIES,
  PRODUCT_COLORS,
  PRODUCT_DYNASTIES,
  PRODUCT_SIZES,
  type ProductData,
} from './type';

export type ProductFormValues = {
  name: string;
  coverUrl?: string;
  category?: string;
  dynasty?: string;
  color?: string;
  description?: string;
  rentPrice: number;
  rentUnit: number;
  minRentPeriod: number;
  maxRentPeriod?: number | null;
  deposit: number;
  cleaningFee?: number;
  sceneIds?: string[];
  suitableBodyShape?: string[];
  suitableHeightMin?: number | null;
  suitableHeightMax?: number | null;
  skus?: { size: string; conditionStatus: number; quantity: number }[];
};

interface ProductFormProps {
  open: boolean;
  mode: 'create' | 'resubmit';
  initial?: ProductData | null;
  submitting: boolean;
  onCancel: () => void;
  onSubmit: (payload: ProductSavePayload) => void;
}

function toFileList(url?: string | null): UploadFile[] {
  if (!url) return [];
  return [
    {
      uid: '-1',
      name: 'cover',
      status: 'done',
      url,
    },
  ];
}

export default function ProductForm({
  open,
  mode,
  initial,
  submitting,
  onCancel,
  onSubmit,
}: ProductFormProps) {
  const [form] = Form.useForm<ProductFormValues>();
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [scenes, setScenes] = useState<{ id: string; name: string }[]>([]);
  const isResubmit = mode === 'resubmit';

  useEffect(() => {
    if (!open) return;
    request('/api/tag/scenes').then((r) => setScenes(r.data || []));
    if (initial) {
      form.setFieldsValue({
        name: initial.name,
        coverUrl: initial.coverUrl,
        category: initial.category,
        dynasty: initial.dynasty,
        color: initial.color,
        description: initial.description,
        rentPrice: initial.rentPrice,
        rentUnit: initial.rentUnit || 1,
        minRentPeriod: initial.minRentPeriod || 1,
        maxRentPeriod: initial.maxRentPeriod,
        deposit: initial.deposit,
        cleaningFee: initial.cleaningFee ?? 0,
        suitableBodyShape: initial.suitableBodyShape
          ? initial.suitableBodyShape.split(',').map((s) => s.trim())
          : [],
        suitableHeightMin: initial.suitableHeightMin,
        suitableHeightMax: initial.suitableHeightMax,
        skus: [{ size: 'M', conditionStatus: 1, quantity: 1 }],
      });
      setFileList(toFileList(initial.coverUrl));
    } else {
      form.resetFields();
      form.setFieldsValue({
        rentUnit: 1,
        minRentPeriod: 1,
        cleaningFee: 0,
        skus: [{ size: 'M', conditionStatus: 1, quantity: 1 }],
      });
      setFileList([]);
    }
  }, [open, initial, form]);

  const handleOk = async () => {
    const values = await form.validateFields();
    const shapes = values.suitableBodyShape?.filter(Boolean) ?? [];
    onSubmit({
      name: values.name,
      description: values.description,
      category: values.category,
      dynasty: values.dynasty,
      color: values.color,
      sceneIds: values.sceneIds,
      suitableBodyShape: shapes.length ? shapes.join(',') : null,
      suitableHeightMin: values.suitableHeightMin ?? null,
      suitableHeightMax: values.suitableHeightMax ?? null,
      rentPrice: values.rentPrice,
      deposit: values.deposit,
      rentUnit: values.rentUnit,
      minRentPeriod: values.minRentPeriod,
      maxRentPeriod: values.maxRentPeriod ?? null,
      cleaningFee: values.cleaningFee ?? 0,
      coverUrl: values.coverUrl,
      skus: isResubmit ? undefined : values.skus,
    });
  };

  return (
    <Modal
      title={isResubmit ? '修改并重新提交审核' : '提交上架申请'}
      open={open}
      width={760}
      okText={isResubmit ? '重新提交' : '提交审核'}
      confirmLoading={submitting}
      destroyOnClose
      onOk={handleOk}
      onCancel={onCancel}
    >
      <p className={styles.formHint}>
        {isResubmit
          ? '修改后将重新进入待审核，通过前仍保持下架，不会出现在市集。'
          : '提交后进入待审核并保持下架，平台通过后才会上架到市集。'}
      </p>
      <Form form={form} layout="vertical" style={{ marginTop: 8 }}>
        <div className={styles.formSection}>基本信息</div>
        <Row gutter={16}>
          <Col span={24}>
            <Form.Item
              name="coverUrl"
              label="封面"
              extra="JPG / PNG / WebP，不超过 2MB"
            >
              <Upload
                accept="image/jpeg,image/png,image/webp"
                listType="picture-card"
                maxCount={1}
                fileList={fileList}
                onRemove={() => {
                  setFileList([]);
                  form.setFieldValue('coverUrl', undefined);
                }}
                customRequest={async (options) => {
                  const file = options.file as File;
                  try {
                    const res = await uploadProductCover(file);
                    if (res?.success && res.data?.coverUrl) {
                      form.setFieldValue('coverUrl', res.data.coverUrl);
                      setFileList(toFileList(res.data.coverUrl));
                      options.onSuccess?.(res.data);
                    } else {
                      message.error(res?.errorMsg || '封面上传失败');
                      options.onError?.(new Error(res?.errorMsg));
                    }
                  } catch {
                    message.error('封面上传失败');
                    options.onError?.(new Error('upload failed'));
                  }
                }}
              >
                {fileList.length ? null : (
                  <div>
                    <PlusOutlined />
                    <div style={{ marginTop: 8 }}>上传</div>
                  </div>
                )}
              </Upload>
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="name"
              label="商品名称"
              rules={[{ required: true, message: '请填写商品名称' }]}
            >
              <Input maxLength={100} placeholder="如：初樱·对襟短衫百迭裙" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="category" label="类目">
              <Select
                allowClear
                placeholder="选择类目"
                options={PRODUCT_CATEGORIES.map((v) => ({
                  value: v,
                  label: v,
                }))}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="dynasty" label="形制">
              <Select
                allowClear
                placeholder="选择形制"
                options={PRODUCT_DYNASTIES.map((v) => ({ value: v, label: v }))}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="color" label="主色">
              <Select
                allowClear
                showSearch
                placeholder="选择或输入主色"
                options={PRODUCT_COLORS.map((v) => ({ value: v, label: v }))}
              />
            </Form.Item>
          </Col>
          <Col span={24}>
            <Form.Item name="description" label="商品描述">
              <Input.TextArea
                rows={3}
                maxLength={500}
                showCount
                placeholder="面料、工艺、穿着场景等"
              />
            </Form.Item>
          </Col>
        </Row>

        <div className={styles.formSection}>租赁规则</div>
        <Row gutter={16}>
          <Col span={8}>
            <Form.Item
              name="rentPrice"
              label="租金"
              rules={[{ required: true, message: '请填写租金' }]}
            >
              <InputNumber
                min={1}
                precision={2}
                style={{ width: '100%' }}
                prefix="¥"
              />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name="rentUnit" label="租期单位" initialValue={1}>
              <Select
                options={[
                  { value: 1, label: '按天' },
                  { value: 2, label: '按周' },
                ]}
              />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              name="minRentPeriod"
              label="最短租期"
              rules={[{ required: true, message: '请填写最短租期' }]}
            >
              <InputNumber min={1} precision={0} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name="maxRentPeriod" label="最长租期">
              <InputNumber
                min={1}
                precision={0}
                style={{ width: '100%' }}
                placeholder="不填则不限"
              />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              name="deposit"
              label="押金"
              rules={[{ required: true, message: '请填写押金' }]}
            >
              <InputNumber
                min={0}
                precision={2}
                style={{ width: '100%' }}
                prefix="¥"
              />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name="cleaningFee" label="洗护费">
              <InputNumber
                min={0}
                precision={2}
                style={{ width: '100%' }}
                prefix="¥"
              />
            </Form.Item>
          </Col>
        </Row>

        <div className={styles.formSection}>适配信息</div>
        <Row gutter={16}>
          <Col span={24}>
            <Form.Item
              name="sceneIds"
              label="推荐场景"
              rules={[{ required: true, message: '请选择推荐场景' }]}
            >
              <Select
                mode="multiple"
                options={scenes.map((s) => ({ value: s.id, label: s.name }))}
              />
            </Form.Item>
            <Form.Item
              name="suitableBodyShape"
              label="适合体型"
              rules={[{ required: true, message: '请选择适合体型' }]}
            >
              <Select
                mode="multiple"
                allowClear
                placeholder="可多选"
                options={BODY_SHAPES.map((v) => ({ value: v, label: v }))}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="suitableHeightMin" label="身高下限 (cm)">
              <InputNumber min={140} max={200} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="suitableHeightMax"
              label="身高上限 (cm)"
              dependencies={['suitableHeightMin']}
              rules={[
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    const min = getFieldValue('suitableHeightMin');
                    if (min != null && value != null && value < min) {
                      return Promise.reject(new Error('上限不能低于下限'));
                    }
                    return Promise.resolve();
                  },
                }),
              ]}
            >
              <InputNumber min={140} max={200} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
        </Row>

        {!isResubmit && (
          <>
            <div className={styles.formSection}>首批库存</div>
            <p className={styles.skuHint}>
              按尺码填写件数，将生成对应的物理 SKU。审核通过后用户才可按下单。
            </p>
            <Form.List name="skus">
              {(fields, { add, remove }) => (
                <>
                  {fields.map((field) => (
                    <Space
                      key={field.key}
                      align="start"
                      style={{ display: 'flex', marginBottom: 8 }}
                    >
                      <Form.Item
                        {...field}
                        name={[field.name, 'size']}
                        rules={[{ required: true, message: '尺码' }]}
                      >
                        <Select
                          style={{ width: 110 }}
                          placeholder="尺码"
                          options={PRODUCT_SIZES.map((v) => ({
                            value: v,
                            label: v,
                          }))}
                        />
                      </Form.Item>
                      <Form.Item
                        {...field}
                        name={[field.name, 'conditionStatus']}
                        rules={[{ required: true, message: '成色' }]}
                      >
                        <Select
                          style={{ width: 110 }}
                          placeholder="成色"
                          options={[
                            { value: 1, label: '全新' },
                            { value: 2, label: '良好' },
                            { value: 3, label: '微瑕' },
                          ]}
                        />
                      </Form.Item>
                      <Form.Item
                        {...field}
                        name={[field.name, 'quantity']}
                        rules={[{ required: true, message: '件数' }]}
                      >
                        <InputNumber min={1} max={20} placeholder="件数" />
                      </Form.Item>
                      {fields.length > 1 && (
                        <MinusCircleOutlined
                          style={{ marginTop: 8, color: '#999' }}
                          onClick={() => remove(field.name)}
                        />
                      )}
                    </Space>
                  ))}
                  <Button
                    type="dashed"
                    onClick={() =>
                      add({ size: 'M', conditionStatus: 1, quantity: 1 })
                    }
                    icon={<PlusOutlined />}
                  >
                    添加尺码
                  </Button>
                </>
              )}
            </Form.List>
          </>
        )}
      </Form>
    </Modal>
  );
}
