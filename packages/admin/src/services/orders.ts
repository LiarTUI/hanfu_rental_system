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
// 后端职责:校验订单归属本店且状态为待发货(1),持久化物流信息后订单转租赁中(2);
// expressCompany 需后端在 Orders 表新增字段(目前实体只有 trackingNoSend)
export const shipOrder = (data: {
  orderId: number;
  expressCompany: string;
  trackingNo: string;
}) => {
  return request('/api/admin/order/ship', { method: 'POST', data });
};

// 按订单查用户评价（原独立"用户评价"页面已并入订单详情弹窗）
// 返回字段以 @/pages/order/list/type.ts 的 ReviewData 为准
export const getReviewsByOrder = (orderId: number) => {
  return request('/api/admin/review/list', {
    params: { orderId },
  });
};
