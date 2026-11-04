import type { MyOrderData } from '@/services/order';

/** 押金在订单上的归类。已关闭（7）发生在支付前，不进押金库 */
export type DepositBucket = 'frozen' | 'settled' | 'pending';

export function classifyDeposit(status: number): DepositBucket | null {
  if (status >= 1 && status <= 5) return 'frozen';
  if (status === 6) return 'settled';
  if (status === 0) return 'pending';
  return null;
}

export const DEPOSIT_BUCKET_TEXT: Record<DepositBucket, string> = {
  frozen: '冻结中',
  settled: '已结算',
  pending: '待支付',
};

function toCents(amount: number | null | undefined) {
  const value = Number(amount);
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100);
}

export function formatAmount(amount: number | null | undefined) {
  return formatYuan(toCents(amount));
}

export function formatYuan(cents: number) {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const yuan = Math.floor(abs / 100);
  const frac = abs % 100;
  if (frac === 0) return `${sign}${yuan}`;
  return `${sign}${yuan}.${String(frac).padStart(2, '0')}`;
}

export function sumDepositCents(orders: MyOrderData[], bucket: DepositBucket) {
  return orders.reduce((sum, order) => {
    if (classifyDeposit(order.status) !== bucket) return sum;
    return sum + toCents(order.depositAmount);
  }, 0);
}

export function countDeposit(orders: MyOrderData[], bucket: DepositBucket) {
  return orders.filter((order) => classifyDeposit(order.status) === bucket)
    .length;
}
