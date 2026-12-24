import type { CartItemData } from '@/services/cart';

export type StoreCartGroup = {
  key: string;
  storeId: string | null;
  storeName: string;
  items: CartItemData[];
  rentTotal: number;
  depositTotal: number;
  pieceCount: number;
};

export function periodDays(item: CartItemData) {
  if (item.days != null && Number.isFinite(item.days) && item.days > 0) {
    return item.days;
  }
  const start = Date.parse(item.rentStartDate);
  const end = Date.parse(item.rentEndDate);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return 1;
  }
  return Math.round((end - start) / 86400000);
}

/** 展示口径：租金 × 计费单位数 + 洗护（与下单总额一致，不含押金） */
export function itemPayable(item: CartItemData) {
  const days = periodDays(item);
  const units = item.rentUnit === 2 ? Math.ceil(days / 7) : days;
  return item.rentPrice * units + (item.cleaningFee ?? 0);
}

export function groupCartByStore(items: CartItemData[]): StoreCartGroup[] {
  const map = new Map<string, StoreCartGroup>();
  items.forEach((item) => {
    const key = item.storeId || item.storeName || '__unknown';
    const current = map.get(key);
    if (current) {
      current.items.push(item);
      current.rentTotal += itemPayable(item);
      current.depositTotal += item.deposit;
      current.pieceCount += 1;
      return;
    }
    map.set(key, {
      key,
      storeId: item.storeId ?? null,
      storeName: item.storeName || '华衿出品',
      items: [item],
      rentTotal: itemPayable(item),
      depositTotal: item.deposit,
      pieceCount: 1,
    });
  });
  return Array.from(map.values());
}

/** 同店合并结算：至少两件、有店铺、租期起止完全一致 */
export function mergeHint(group: StoreCartGroup): {
  ok: boolean;
  title: string;
} {
  if (group.items.length < 2) {
    return { ok: false, title: '至少两件才能合并为一张契书' };
  }
  if (!group.storeId) {
    return { ok: false, title: '缺少店铺信息，无法合并结算' };
  }
  const start = group.items[0].rentStartDate;
  const end = group.items[0].rentEndDate;
  const samePeriod = group.items.every(
    (item) => item.rentStartDate === start && item.rentEndDate === end,
  );
  if (!samePeriod) {
    return { ok: false, title: '同店合并需租期起止一致，请先统一档期' };
  }
  return { ok: true, title: '同店同档期合并为一张契书' };
}
