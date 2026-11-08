/** 衣冠取向选项：与商品 dynasty / color 字段、市集筛选口径一致 */

export const USUAL_SIZES = ['XS', 'S', 'M', 'L', 'XL', '均码'] as const;

export const PREFERRED_DYNASTIES = ['晋制', '唐制', '宋制', '明制'] as const;

export const PREFERRED_COLORS = [
  '黛蓝',
  '朱砂',
  '青瓷',
  '藕荷',
  '月白',
  '竹青',
  '鸦青',
  '缃色',
  '雪青',
  '绯桃',
] as const;

/** 风格标签：与 tag 表 type=风格、市集 tags[].id 对齐（上架后可筛） */
export const STYLE_FILTER_TAGS = [
  { id: '6', name: '清冷感' },
  { id: '7', name: '华丽贵气' },
  { id: '8', name: '甜美少女' },
  { id: '9', name: '侠气飒爽' },
  { id: '10', name: '温柔挂' },
  { id: '11', name: '端庄大气' },
] as const;

export const COLOR_SWATCH: Record<(typeof PREFERRED_COLORS)[number], string> = {
  黛蓝: '#3d5a80',
  朱砂: '#c23a2b',
  青瓷: '#7ba89a',
  藕荷: '#c9a0b0',
  月白: '#e8e4d9',
  竹青: '#5c7a5a',
  鸦青: '#4a4e5c',
  缃色: '#d4a017',
  雪青: '#9aa7c4',
  绯桃: '#d4787a',
};

/** 可接受最低成色：1 全新 / 2 良好 / 3 微瑕（与 shared SKU_CONDITION 一致） */
export const ACCEPTABLE_CONDITIONS = [
  { value: 1, label: '仅全新' },
  { value: 2, label: '良好及以上' },
  { value: 3, label: '微瑕可接受' },
] as const;
