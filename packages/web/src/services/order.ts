import { request } from '@umijs/max';

// 对应后端 Orders.java 实体 + C 端订单接口（POST /api/order 等）
// 注意：后端主键为雪花 ID，JSON 中以字符串返回（如 "2117486235778572290"），
// 超出 JS 安全整数范围，前端一律按 string 处理，禁止 Number() 转换（会精度丢失）
export type MyOrderData = {
  id: string;
  orderNo: string;
  // 0待支付 1待发货 2运输中 3已送达（使用中） 4返还中 5查验中 6已完成 7已关闭
  status: number;
  rentStartDate: string;
  rentEndDate: string;
  totalAmount: number; // 应付总额（租金 + 洗涤费）
  depositAmount: number; // 押金
  depositDeduction?: number | null;
  depositRefund?: number | null;
  settledAt?: string | null;
  items?: {
    skuId: string;
    productName?: string | null;
    productCover?: string | null;
    size?: string | null;
    lineTotal?: number | null;
  }[];
  trackingNoSend: string | null;
  trackingNoReturn: string | null;
  createTime: string;
  // 以下为联表商品信息（字符串雪花 ID）
  productId?: string;
  productName?: string;
  productCover?: string;
  size?: string;
};

// 我的订单列表（需登录，token 由拦截器注入）
export const getMyOrders = () => {
  return request<{ success: boolean; data?: MyOrderData[] }>('/api/order/my');
};

// 下单：金额后端算（租金×计费单位数 + 洗涤费 + 押金），productId 由 skuId 反查故不传
// 后端校验：SKU 档期冲突 / 商品上架 / minRentPeriod
// 返回 data 含订单 id / 订单号 / 金额明细，供下单成功后的收银台展示（方案A契约，
// 后端未扩展 orderNo/totalAmount/depositAmount 时前端降级为本地计算兜底）；失败 errorMsg 为档期冲突等业务原因
export interface CreateOrderResult {
  success: boolean;
  data?: {
    id: string; // 雪花 ID 字符串
    orderNo?: string;
    totalAmount?: number; // 应付总额（租金 + 洗涤费）
    depositAmount?: number; // 押金
  };
  errorMsg?: string;
}

type RawCreateOrderResponse = {
  success: boolean;
  data?:
    | number
    | string
    | (Record<string, unknown> & CreateOrderResult['data']);
  errorMsg?: string;
};

// 兼容后端多种返回：data 为裸订单 id（数字/字符串）、{ id, ... }、{ orderId, ... } 或 { order: { id, ... } }
// 裸数字仅兼容旧联调数据；雪花 ID 场景后端会以字符串返回，此处只做透传不做数值转换
function normalizeCreateResult(res: RawCreateOrderResponse): CreateOrderResult {
  const d = res?.data;
  if (d == null) return res as CreateOrderResult;
  if (typeof d === 'number') return { ...res, data: { id: String(d) } };
  if (typeof d === 'string') return { ...res, data: { id: d } };
  if (typeof d === 'object' && d.id == null) {
    const altId =
      (d.orderId as string | number | undefined) ??
      (d.order as { id?: string | number } | undefined)?.id;
    if (altId != null) return { ...res, data: { ...d, id: String(altId) } };
  }
  if (typeof d === 'object')
    return { ...res, data: { ...d, id: String(d.id) } };
  return res as CreateOrderResult;
}

export const createOrder = async (data: {
  skuId: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
}): Promise<CreateOrderResult> => {
  const res = await request<RawCreateOrderResponse>('/api/order', {
    method: 'POST',
    data,
  });
  return normalizeCreateResult(res);
};

// 衣笥同店合并下单：cartItemIds 为雪花 ID 字符串，须同一店铺且同一租期起止
export const createOrderFromCart = async (
  cartItemIds: string[],
): Promise<CreateOrderResult> => {
  const res = await request<RawCreateOrderResponse>('/api/order/from-cart', {
    method: 'POST',
    data: { cartItemIds },
  });
  return normalizeCreateResult(res);
};

// 模拟支付：0 待支付 → 1 待发货（后续接支付宝只换此实现）
export const payOrder = (id: string) => {
  return request<{ success: boolean; errorMsg?: string }>(
    `/api/order/${id}/pay`,
    { method: 'POST' },
  );
};

// 取消订单（限 0 待支付；取消后状态 → 7 已关闭）
export const cancelOrder = (id: string) => {
  return request<{ success: boolean; errorMsg?: string }>(
    `/api/order/${id}/cancel`,
    { method: 'POST' },
  );
};

// 确认收货：2 运输中 → 3 已送达（租期使用正式开始；发货 N 天自动确认由后端处理）
export const confirmReceive = (id: string) => {
  return request<{ success: boolean; errorMsg?: string }>(
    `/api/order/${id}/confirm`,
    { method: 'POST' },
  );
};

// 状态码 → 中文文案统一用 shared 的 ORDER_STATUS（web/admin 共用，勿在此重复定义）

// 发起归还：填归还快递单号，3 已送达 → 4 返还中（商家收货后转 5 查验中）
export const returnOrder = (id: string, trackingNoReturn: string) => {
  return request<{ success: boolean; errorMsg?: string }>(
    `/api/order/${id}/return`,
    { method: 'POST', data: { trackingNoReturn } },
  );
};
