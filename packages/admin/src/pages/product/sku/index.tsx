import {
  getAllProducts,
  getSkus,
  getStoreProducts,
  getStoreSkus,
} from '@/services/products';
import type { TableColumnsType } from 'antd';
import { Tag } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { CustomTable } from 'shared';
import type { ProductData } from '../list/type';
import { CONDITION_STATUS, type SkuData } from './type';

export default function ProductSku() {
  // 与 Dashboard 同一判定:storeid 为 0/缺省 = 平台管理员,否则 = 商家
  // 商家走本店接口(SKU 台账 + 商品名映射都按本店过滤)
  const isMerchant = Number(localStorage.getItem('storeid')) !== 0;
  const [skus, setSkus] = useState<SkuData[]>([]);
  const [products, setProducts] = useState<ProductData[]>([]);
  const [loading, setLoading] = useState(true);

  // productId → 商品名：列表里不展示裸 ID
  const productNameMap = useMemo(() => {
    const m = new Map<number, string>();
    products.forEach((p) => m.set(p.id, p.name));
    return m;
  }, [products]);

  const columns: TableColumnsType<SkuData> = [
    {
      title: 'SKU 编码',
      dataIndex: 'skuCode',
      key: 'skuCode',
      width: 180,
      ellipsis: true,
    },
    {
      title: '商品',
      key: 'product',
      width: 240,
      ellipsis: true,
      render: (_, r) =>
        productNameMap.get(r.productId) ?? `#商品${r.productId}`,
    },
    {
      title: '尺码',
      dataIndex: 'size',
      key: 'size',
      width: 90,
      // 尺码集合随数据动态去重，不写死
      filters: [...new Set(skus.map((s) => s.size))].map((v) => ({
        text: v,
        value: v,
      })),
      onFilter: (value, record) => record.size === value,
    },
    {
      title: '成色',
      dataIndex: 'conditionStatus',
      key: 'conditionStatus',
      width: 110,
      filters: Object.entries(CONDITION_STATUS).map(([value, s]) => ({
        text: s.text,
        value: Number(value),
      })),
      onFilter: (value, record) => record.conditionStatus === value,
      render: (v: number) => {
        const s = CONDITION_STATUS[v];
        return s ? <Tag color={s.color}>{s.text}</Tag> : v;
      },
    },
    {
      title: '入库时间',
      dataIndex: 'createTime',
      key: 'createTime',
      width: 180,
    },
    {
      title: '最近更新',
      dataIndex: 'updateTime',
      key: 'updateTime',
      width: 180,
    },
  ];

  useEffect(() => {
    (async () => {
      try {
        // 台账 + 商品名映射并行拉取（后端均按时间倒序/全量返回）
        // 商家两个接口都换本店口径,保证映射表不含别店商品
        const [skuRes, productRes] = await Promise.all(
          isMerchant
            ? [getStoreSkus(), getStoreProducts()]
            : [getSkus(), getAllProducts()],
        );
        setSkus(skuRes?.data ?? []);
        setProducts(productRes?.data ?? []);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div>
      <CustomTable
        bordered
        rowKey="id"
        loading={loading}
        columns={columns}
        data={skus}
        searchFields={[{ field: 'skuCode', label: 'SKU编码' }]}
        scroll={{ x: 'max-content' }}
      />
    </div>
  );
}
