import { request } from '@umijs/max';

// C 端提交评价：限已完成订单(状态 6)且一单一评，orderId 为雪花 ID 字符串
export const createReview = (data: {
  orderId: string;
  rating: number; // 1~5 星
  content: string;
}) => {
  return request<{ success: boolean; errorMsg?: string }>('/api/review', {
    method: 'POST',
    data,
  });
};
