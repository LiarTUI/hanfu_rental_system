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
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
    return 1;
  }
  return Math.round((end - start) / 86400000) + 1;
}

/** 展示口径：租金 × 天数 + 洗护（与下单总额一致，不含押金） */
export function itemPayable(item: CartItemData) {
  const days = periodDays(item);
  return item.rentPrice * days + (item.cleaningFee ?? 0);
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
