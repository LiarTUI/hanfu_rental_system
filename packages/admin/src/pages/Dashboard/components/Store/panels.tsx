// 商家端 Dashboard 第二屏面板:待办与预警 / 本店热租 Top5
// 与平台端 panels 结构一致,数据源换为本店口径,跳转路径按商家职能调整
import type { HotProduct } from '@/services/stats';
import {
  getStoreHotProducts,
  getStoreTodos,
  type StoreTodosData,
} from '@/services/storeStats';
import { RightOutlined } from '@ant-design/icons';
import { useNavigate } from '@umijs/max';
import { useEffect, useState } from 'react';
import styles from './panels.less';

/** 本店待办与预警:计数 + 点击直达处理页(0 计数行置灰仍可跳转) */
export function StoreTodoPanel() {
  const navigate = useNavigate();
  const [todos, setTodos] = useState<StoreTodosData>();

  useEffect(() => {
    (async () => {
      try {
        const res = await getStoreTodos();
        setTodos(res?.data);
      } catch {
        /* 保持空态 */
      }
    })();
  }, []);

  const rows = [
    {
      key: 'pendingShipCount',
      label: '待发货订单',
      color: '#fa8c16',
      path: '/order/ship', // 商家发货入口
    },
    {
      key: 'overdueReturnCount',
      label: '逾期归还',
      color: '#ff4d4f',
      path: '/order/list',
    },
    {
      key: 'damagingCount',
      label: '结算定损中',
      color: '#faad14',
      path: '/order/list',
    },
    {
      key: 'defectiveSkuCount',
      label: '微瑕/报废 SKU',
      color: '#722ed1',
      path: '/product/sku',
    },
  ] as const;

  if (!todos) return <div className={styles.emptyTip}>暂无数据</div>;
  return (
    <div>
      {rows.map((r) => {
        const count = todos[r.key] ?? 0;
        return (
          <div
            key={r.key}
            className={`${styles.todoRow} ${count === 0 ? styles.zero : ''}`}
            onClick={() => navigate(r.path)}
          >
            <i className={styles.dot} style={{ backgroundColor: r.color }} />
            <span className={styles.todoLabel}>{r.label}</span>
            <span className={styles.todoCount}>{count}</span>
            <RightOutlined className={styles.todoArrow} />
          </div>
        );
      })}
    </div>
  );
}

/** 本店热租汉服 Top5:近 30 天出租次数排行(不含店名,均为本店商品) */
export function StoreHotProductsPanel() {
  const [list, setList] = useState<HotProduct[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const res = await getStoreHotProducts();
        setList(res?.data ?? []);
      } catch {
        /* 保持空态 */
      }
    })();
  }, []);

  if (!list.length) return <div className={styles.emptyTip}>暂无数据</div>;
  return (
    <div>
      {list.map((p, i) => (
        <div className={styles.hotRow} key={p.productId}>
          <span className={`${styles.rank} ${i < 3 ? styles['r' + i] : ''}`}>
            {i + 1}
          </span>
          <div className={styles.hotInfo}>
            <div className={styles.hotName}>{p.name}</div>
            <div className={styles.hotSub}>
              {[p.dynasty, p.category].filter(Boolean).join(' · ')}
            </div>
          </div>
          <span className={styles.rentCount}>
            {p.rentCount}
            <i>次</i>
          </span>
        </div>
      ))}
    </div>
  );
}
