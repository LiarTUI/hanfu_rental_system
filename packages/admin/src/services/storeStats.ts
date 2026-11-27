import { request } from '@umijs/max';
import type {
  DistributionData,
  HotProduct,
  SkuConditionData,
  TrendPoint,
} from './stats';

// ===== 商家端 Dashboard 统计契约 =====
// 与平台端 /api/admin/stats/* 平行的一组接口,路径统一加 /store 前缀
// 数据隔离:后端从商家 token 中解析 storeId 自动过滤本店数据,前端不传 storeId
// 响应结构与平台端同构,类型直接复用 ./stats

// —— 顶部卡片聚合:一次请求返回所有卡片数字 ——
export interface StoreStatsData {
  onSaleProductCount?: number; // 在售商品数(款)
  skuCount?: number; // 库存 SKU 数(件)
  todayOrderCount?: number; // 今日订单数
  yesterdayOrderCount?: number; // 昨日订单数(今日订单环比)
  rentingOrderCount?: number; // 在租订单数(租赁中 + 待归还)
  todayIncome?: number; // 今日营收(元,商家实际入账 merchantIncome 口径)
  yesterdayIncome?: number; // 昨日营收(今日营收环比)
  pendingShipCount?: number; // 待发货订单数
  overdueReturnCount?: number; // 逾期未归还订单数
  updatedAt?: string; // 统计数据生成时间 yyyy-MM-dd HH:mm:ss
}

export async function getStoreStats() {
  return request<{
    success: boolean;
    data?: StoreStatsData;
    errorMsg?: string;
  }>('/api/admin/stats/store');
}

// —— 近 N 天本店订单与营收趋势(按日期升序、无单日期补零) ——
export async function getStoreTrend(days = 30) {
  return request<{
    success: boolean;
    data?: TrendPoint[];
    errorMsg?: string;
  }>('/api/admin/stats/store/trend', { params: { days } });
}

// —— 本店订单状态分布(全部时间) ——
export async function getStoreDistribution() {
  return request<{
    success: boolean;
    data?: DistributionData;
    errorMsg?: string;
  }>('/api/admin/stats/store/distribution');
}

// —— 本店在售商品类目/朝代双维度分布 ——
export interface StoreProductDistData {
  totalCount: number; // 在售商品 SPU 总数
  categoryItems: { name: string; count: number }[];
  dynastyItems: { name: string; count: number }[];
}

export async function getStoreProductDist() {
  return request<{
    success: boolean;
    data?: StoreProductDistData;
    errorMsg?: string;
  }>('/api/admin/stats/store/product-distribution');
}

// —— 本店 SKU 成色分布(4 档含 0 全返回) ——
export async function getStoreSkuCondition() {
  return request<{
    success: boolean;
    data?: SkuConditionData;
    errorMsg?: string;
  }>('/api/admin/stats/store/sku-condition');
}

// —— 本店待办与预警(口径与顶部统计卡同源;低信用会员为平台侧指标,不下发) ——
export interface StoreTodosData {
  pendingShipCount: number; // 待发货订单
  overdueReturnCount: number; // 逾期归还
  damagingCount: number; // 结算定损中
  defectiveSkuCount: number; // 微瑕/报废 SKU
}

export async function getStoreTodos() {
  return request<{
    success: boolean;
    data?: StoreTodosData;
    errorMsg?: string;
  }>('/api/admin/stats/store/todos');
}

// —— 本店热租 TopN(days/limit 可选,后端上限 365/50) ——
export async function getStoreHotProducts(days = 30, limit = 5) {
  return request<{
    success: boolean;
    data?: HotProduct[];
    errorMsg?: string;
  }>('/api/admin/stats/store/hot-products', { params: { days, limit } });
}
