export const APP_NAME = 'BS';

export const API_PREFIX = '/api';

// ========== 订单状态（与后端 Orders.java 实体注释一致，web/admin 共用） ==========
// 0待支付/1待发货/2运输中/3已送达（使用中）/4返还中/5查验中/6已完成/7已关闭
// 状态机：0→1(支付)→2(商家发货)→3(用户确认收货/超时自动确认)→4(用户寄回)→5(商家收货查验)→6(定损结算)；0→7(取消/超时未支付)
export type OrderStatusInfo = { text: string; color: string };
export const ORDER_STATUS: Record<number, OrderStatusInfo> = {
  0: { text: '待支付', color: 'default' },
  1: { text: '待发货', color: 'orange' },
  2: { text: '运输中', color: 'cyan' },
  3: { text: '已送达', color: 'blue' },
  4: { text: '返还中', color: 'purple' },
  5: { text: '查验中', color: 'gold' },
  6: { text: '已完成', color: 'green' },
  7: { text: '已关闭', color: 'red' },
};

// SKU 成色（与后端 conditionStatus 实体注释一致）
// 1全新/2良好/3微瑕/4报废（报废不可租，前端选择器需过滤）
export const SKU_CONDITION: Record<number, { text: string; color: string }> = {
  1: { text: '全新', color: '#52a35a' },
  2: { text: '良好', color: '#3b7ea9' },
  3: { text: '微瑕', color: '#c08a2d' },
  4: { text: '报废', color: '#999999' },
};
