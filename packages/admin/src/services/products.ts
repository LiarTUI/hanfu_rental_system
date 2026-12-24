import { request } from '@umijs/max';

// 商品列表(接口返回 data 为 ProductData[],字段与后端商品实体对齐)
export const getAllProducts = () => {
  return request('/api/admin/product/list');
};

// 商家端商品列表:仅返回当前店铺商品,后端按商家 token 里的 storeId 过滤,
// 前端不传 storeId;响应结构与平台端 /api/admin/product/list 一致
export const getStoreProducts = () => {
  return request('/api/admin/product/store/list');
};

// SKU 台账（GET /api/admin/sku/list）
// 两参数都可选：不传返回全部，按入库时间倒序
export const getSkus = (params?: {
  productId?: number;
  condition?: number;
}) => {
  return request('/api/admin/sku/list', { params });
};

// 商家端 SKU 台账:仅返回当前店铺的 SKU,后端按商家 token 里的 storeId 过滤,
// 前端不传 storeId;可选参数与响应结构同平台端 /api/admin/sku/list
export const getStoreSkus = (params?: {
  productId?: number;
  condition?: number;
}) => {
  return request('/api/admin/sku/store/list', { params });
};

export type ProductSkuDraft = {
  size: string;
  conditionStatus: number;
  quantity: number;
};

export type ProductSavePayload = {
  name: string;
  description?: string | null;
  category?: string | null;
  dynasty?: string | null;
  color?: string | null;
  suitableBodyShape?: string | null;
  suitableHeightMin?: number | null;
  suitableHeightMax?: number | null;
  rentPrice: number;
  deposit: number;
  rentUnit: number;
  minRentPeriod: number;
  maxRentPeriod?: number | null;
  cleaningFee?: number;
  coverUrl?: string | null;
  sceneIds?: string[];
  skus?: ProductSkuDraft[];
};

export const createProduct = (data: ProductSavePayload) =>
  request('/api/admin/product/create', { method: 'POST', data });

export const resubmitProduct = (
  id: number | string,
  data: ProductSavePayload,
) => request(`/api/admin/product/${id}/resubmit`, { method: 'PUT', data });

export const auditProduct = (data: {
  productId: number | string;
  passed: boolean;
  remark?: string;
}) => request('/api/admin/product/audit', { method: 'POST', data });

export const toggleProductShelf = (data: {
  productId: number | string;
  status: 0 | 1;
}) => request('/api/admin/product/shelf', { method: 'POST', data });

export const uploadProductCover = (file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  return request<{
    success: boolean;
    data?: { coverUrl: string };
    errorMsg?: string;
  }>('/api/admin/product/cover', {
    method: 'POST',
    data: formData,
  });
};
