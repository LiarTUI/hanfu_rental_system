import { request } from '@umijs/max';

export type StoreInfo = {
  id: string;
  name: string;
  logoUrl?: string | null;
  address?: string | null;
  status?: number | null;
  createTime?: string | null;
};

type StoreResult = {
  success: boolean;
  data?: Record<string, unknown>[];
  errorMsg?: string;
};

const asId = (value: unknown) => (value == null ? '' : String(value));

function normalize(raw: Record<string, unknown>): StoreInfo {
  return {
    id: asId(raw.id),
    name: String(raw.name ?? ''),
    logoUrl: (raw.logoUrl as string | null) ?? null,
    address: (raw.address as string | null) ?? null,
    status: typeof raw.status === 'number' ? raw.status : null,
    createTime: (raw.createTime as string | null) ?? null,
  };
}

/** C 端营业中店铺列表 GET /api/store/list */
export const getStoreList = async () => {
  const res = await request<StoreResult>('/api/store/list');
  const list = Array.isArray(res?.data) ? res.data.map(normalize) : [];
  return { ...res, data: list };
};
