import type { MarketProduct } from '@/services/product';

/** 主色筛选项命中：含商品 color 字段与名称色缀，及运营常用异名 */
export const COLOR_FILTER_MATCH: Record<string, readonly string[]> = {
  黛蓝: ['黛蓝', '青冥', '蓝桥', '鸦青'],
  朱砂: ['朱砂', '朱颜', '绯红', '绛紫'],
  青瓷: ['青瓷', '幽篁', '天青'],
  藕荷: ['藕荷', '紫藤', '紫鸢', '藕荷色'],
  月白: ['月白', '缟白', '霜白', '糖霜', '露华', '白泽'],
  竹青: ['竹青', '苍绿', '绿腰', '葱绿', '豆绿', '石绿'],
  鸦青: ['鸦青', '玄夜', '玄色', '青冥'],
  缃色: ['缃色', '藤黄', '鎏春', '鹅黄'],
  雪青: ['雪青', '青霜'],
  绯桃: ['绯桃', '桃夭', '桃粉', '橘粉'],
};

export function productColorTokens(g: MarketProduct): string[] {
  const tokens = new Set<string>();
  if (g.color?.trim()) tokens.add(g.color.trim());
  const prefix = g.name.split('·')[0]?.trim();
  if (prefix) tokens.add(prefix);
  return [...tokens];
}

function tokensForFilter(filter: string): Set<string> {
  const set = new Set<string>([filter]);
  const syn = COLOR_FILTER_MATCH[filter];
  if (syn) syn.forEach((s) => set.add(s));
  return set;
}

export function matchProductColor(g: MarketProduct, filter: string): boolean {
  if (filter === 'all') return true;
  const allowed = tokensForFilter(filter);
  return productColorTokens(g).some((t) => allowed.has(t));
}

/** 卡片展示用主色：接口字段优先，否则取名称色缀（若落在某主色同义组则归并） */
export function displayProductColor(g: MarketProduct): string | null {
  if (g.color?.trim()) return g.color.trim();
  const prefix = g.name.split('·')[0]?.trim();
  if (!prefix) return null;
  for (const [canonical, aliases] of Object.entries(COLOR_FILTER_MATCH)) {
    if (canonical === prefix || aliases.includes(prefix)) return canonical;
  }
  return prefix;
}
