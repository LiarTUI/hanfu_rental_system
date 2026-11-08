import { request } from '@umijs/max';
export const getProductById = (id: string) => {
  return request(`/api/product/${id}`);
};

// ========== 市集商品（GET /api/product/market，首页「档期良选」复用） ==========
// id / heat / reviewCount / tag.id：Jackson Long→string；排序时 Number() 即可
// available=false → 卡片灰化；未传租赁档期时 available 多为 null
// featured → 左上角「镇店良裁」角标
export interface MarketProductTag {
  id: string;
  name: string;
  type: string; // 场景 | 风格
}

export interface MarketProduct {
  id: string;
  name: string;
  coverUrl?: string;
  rentPrice: number;
  dynasty: string;
  category: string;
  storeName?: string;
  storeId?: string;
  color?: string | null;
  suitableBodyShape?: string | null;
  suitableHeightMin?: number | null;
  suitableHeightMax?: number | null;
  tags?: MarketProductTag[];
  available?: boolean | null;
  heat?: number | string | null;
  rating?: number | null;
  reviewCount?: number | string | null;
  featured?: boolean;
  rentUnit?: number;
  stock?: number;
}

/** 市集列表排序用热度：优先 heat，否则 rating/reviewCount 兜底 */
export const marketHeat = (g: MarketProduct) => {
  if (g.heat !== undefined && g.heat !== null && g.heat !== '') {
    const n = Number(g.heat);
    if (!Number.isNaN(n)) return n;
  }
  return Math.round((g.rating ?? 0) * 20 + Number(g.reviewCount ?? 0));
};

// 市集商品列表：仅上架且审核通过的商品
// params.startDate/endDate（YYYY-MM-DD，可选）：传入时后端逐商品校验该区间档期，
// 返回 available=false 的商品前端显示"当前档期已约满"
export const getMarketProducts = (params?: {
  startDate?: string;
  endDate?: string;
}) => {
  return request('/api/product/market', { params });
};
