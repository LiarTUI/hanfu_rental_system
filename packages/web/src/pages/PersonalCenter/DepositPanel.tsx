import type { MyOrderData } from '@/services/order';
import { Spin } from 'antd';
import {
  DEPOSIT_BUCKET_TEXT,
  classifyDeposit,
  countDeposit,
  formatAmount,
  formatYuan,
  sumDepositCents,
  type DepositBucket,
} from './deposit';
import styles from './index.less';

const BUCKETS: DepositBucket[] = ['frozen', 'settled', 'pending'];

interface DepositPanelProps {
  orders: MyOrderData[];
  loading: boolean;
}

export default function DepositPanel({ orders, loading }: DepositPanelProps) {
  const listed = orders.filter((order) => classifyDeposit(order.status));
  const closedCount = orders.filter((order) => order.status === 7).length;

  if (loading) {
    return (
      <div className={styles.emptyBlock}>
        <Spin />
      </div>
    );
  }

  return (
    <>
      <p className={styles.lead}>
        冻结中的是已支付、尚未完结的契书押金。已结算按原押金合计。应退金额为模拟结算记录，不代表实际到账。
      </p>
      <div className={styles.summary}>
        {BUCKETS.map((bucket) => (
          <div key={bucket} className={styles.summaryCell}>
            <p className={styles.summaryLabel}>{DEPOSIT_BUCKET_TEXT[bucket]}</p>
            <p className={styles.summaryValue}>
              ¥{formatYuan(sumDepositCents(orders, bucket))}
            </p>
            <p className={styles.summaryMeta}>
              {countDeposit(orders, bucket)} 笔
            </p>
          </div>
        ))}
      </div>

      {listed.length > 0 ? (
        <div className={styles.cardList}>
          {listed.map((order) => {
            const bucket = classifyDeposit(order.status)!;
            return (
              <div key={order.id} className={styles.card}>
                <div className={styles.cardHead}>
                  <span className={styles.cardStatus}>
                    {bucket === 'frozen' && <i className={styles.redDot} />}
                    {DEPOSIT_BUCKET_TEXT[bucket]}
                  </span>
                  <span className={styles.cardNo}>
                    契书编号：{order.orderNo}
                  </span>
                </div>
                <div className={styles.depositRow}>
                  {order.productCover ? (
                    <img
                      className={styles.depositCover}
                      src={order.productCover}
                      alt={order.productName ?? ''}
                    />
                  ) : (
                    <div className={styles.depositCover} />
                  )}
                  <div className={styles.depositInfo}>
                    <p className={styles.depositName}>
                      {order.productName || '华衿衣衫'}
                      {order.size ? `（${order.size} 码）` : ''}
                      {order.items &&
                        order.items.length > 1 &&
                        ` 等 ${order.items.length} 件`}
                    </p>
                    <p className={styles.depositDate}>
                      {order.rentStartDate} ~ {order.rentEndDate}
                    </p>
                    {bucket === 'settled' && (
                      <p className={styles.depositDate}>
                        {order.depositRefund == null ||
                        order.depositDeduction == null
                          ? '暂无结算明细'
                          : `扣款 ¥${formatAmount(
                              order.depositDeduction,
                            )} · 应退 ¥${formatAmount(order.depositRefund)} · ${
                              order.settledAt ?? ''
                            }`}
                      </p>
                    )}
                  </div>
                  <p className={styles.depositAmount}>
                    ¥{formatAmount(order.depositAmount)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className={styles.emptyBlock}>暂无押金记录。</div>
      )}

      {closedCount > 0 && (
        <p className={styles.footNote}>
          另有 {closedCount} 笔契书于支付前关闭，未划入押金库。
        </p>
      )}
    </>
  );
}
