import { request } from '@umijs/max';
export const getAllOrders = () => {
  return request('/api/admin/order/list');
};

// 商家端订单列表:仅返回当前店铺订单,后端按商家 token 里的 storeId 过滤,
// 前端不传 storeId;响应结构与平台端 /api/admin/order/list 一致
export const getStoreOrders = () => {
  return request('/api/admin/order/store/list');
};

// 商家端发货:提交快递公司 + 物流单号
// 后端职责:校验订单归属本店且状态为待发货(1),持久化物流信息后订单转运输中(2)
export const shipOrder = (data: {
  orderId: number | string;
  expressCompany: string;
  trackingNo: string;
}) => {
  return request('/api/admin/order/ship', { method: 'POST', data });
};

// 订单结算定损:返还中(4)/查验中(5) → 已完成(6),档期随之释放
// deduction 为押金扣款金额,0 = 质检无损全额退;商家仅限本店订单,平台不限
export const settleOrder = (data: {
  orderId: number | string;
  deduction?: number;
}) => {
  return request('/api/admin/order/settle', { method: 'POST', data });
};

// 按订单查用户评价（原独立"用户评价"页面已并入订单详情弹窗）
// 返回字段以 @/pages/order/list/type.ts 的 ReviewData 为准
export const getReviewsByOrder = (orderId: number | string) => {
  return request('/api/admin/review/list', {
    params: { orderId },
  });
};
