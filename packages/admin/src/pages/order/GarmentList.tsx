import type { OrderData } from './list/type';

export default function GarmentList({ order }: { order?: OrderData | null }) {
  const items = order?.items ?? [];
  if (!items.length) return <span>暂无衣件明细</span>;
  return (
    <div>
      {items.map((item) => (
        <div key={item.skuId} style={{ lineHeight: 1.8 }}>
          {item.productName || '商品信息缺失'} · {item.size || '尺码未知'}
          <div style={{ color: '#666', fontSize: 12 }}>
            衣件编号 {item.skuCode || item.skuId}
          </div>
        </div>
      ))}
    </div>
  );
}
