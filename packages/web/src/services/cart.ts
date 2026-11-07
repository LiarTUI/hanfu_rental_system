import { request } from '@umijs/max';

/** 购物车行。id / skuId / productId 为雪花 ID 字符串，禁止 Number() */
export type CartItemData = {
  id: string;
  skuId: string;
  productId: string;
  productName: string;
  coverUrl?: string | null;
  category?: string | null;
  dynasty?: string | null;
  color?: string | null;
  size?: string | null;
  conditionStatus?: number | null;
  rentPrice: number;
  deposit: number;
  cleaningFee?: number | null;
  rentUnit?: number | null;
  minRentPeriod?: number | null;
  maxRentPeriod?: number | null;
  storeId?: string | null;
  storeName?: string | null;
  rentStartDate: string;
  rentEndDate: string;
  days?: number | null;
};

export type CartResult<T = CartItemData[]> = {
  success: boolean;
  data?: T;
  errorMsg?: string;
};

const asId = (value: unknown): string => (value == null ? '' : String(value));

function normalizeItem(raw: Record<string, unknown>): CartItemData {
  return {
    id: asId(raw.id),
    skuId: asId(raw.skuId),
    productId: asId(raw.productId),
    productName: String(raw.productName ?? '华衿衣衫'),
    coverUrl: (raw.coverUrl as string | null) ?? null,
    category: (raw.category as string | null) ?? null,
    dynasty: (raw.dynasty as string | null) ?? null,
    color: (raw.color as string | null) ?? null,
    size: (raw.size as string | null) ?? null,
    conditionStatus:
      typeof raw.conditionStatus === 'number' ? raw.conditionStatus : null,
    rentPrice: Number(raw.rentPrice) || 0,
    deposit: Number(raw.deposit) || 0,
    cleaningFee: raw.cleaningFee == null ? 0 : Number(raw.cleaningFee) || 0,
    rentUnit: typeof raw.rentUnit === 'number' ? raw.rentUnit : 1,
    minRentPeriod:
      typeof raw.minRentPeriod === 'number' ? raw.minRentPeriod : null,
    maxRentPeriod:
      typeof raw.maxRentPeriod === 'number' ? raw.maxRentPeriod : null,
    storeId: raw.storeId == null ? null : asId(raw.storeId),
    storeName: (raw.storeName as string | null) ?? null,
    rentStartDate: String(raw.rentStartDate ?? ''),
    rentEndDate: String(raw.rentEndDate ?? ''),
    days: raw.days == null ? null : Number(raw.days),
  };
}

export const getCartList = async () => {
  const res = await request<CartResult<Record<string, unknown>[]>>(
    '/api/cart/list',
  );
  const list = Array.isArray(res?.data) ? res.data.map(normalizeItem) : [];
  return { ...res, data: list };
};

export const addCartItem = (data: {
  skuId: string;
  rentStartDate: string;
  rentEndDate: string;
}) => {
  return request<CartResult<void>>('/api/cart', {
    method: 'POST',
    data,
  });
};

export const updateCartPeriod = (
  id: string,
  data: {
    skuId?: string;
    rentStartDate: string;
    rentEndDate: string;
  },
) => {
  return request<CartResult<void>>(`/api/cart/${id}`, {
    method: 'PUT',
    data,
  });
};

export const removeCartItem = (id: string) => {
  return request<CartResult<void>>(`/api/cart/${id}`, {
    method: 'DELETE',
  });
};
