import { request } from '@umijs/max';

// 量体裁案：三步问卷（场景/气韵/档期）提交给后端，
// 后端读登录用户量体档案 → Python 知识图谱推荐 → 档期过滤，返回可解释方案
// 返回结构：{ success, errorMsg, data: ProposalData }

export interface ProposalParams {
  /** 场景标签 id（tag 表 type=场景） */
  sceneId: number;
  /** 气韵/风格标签 id，不拘一格时不传 */
  styleTagId?: number;
  /** YYYY-MM-DD */
  startDate: string;
  endDate: string;
  topK?: number;
}

export interface ProposalItem {
  product_id: string | number;
  rank: number;
  name: string;
  dynasty: string | null;
  description: string | null;
  color: string | null;
  rent_price: number | null;
  cover_url: string | null;
  sizes: string[];
  tags: string[];
  score: number;
  reasons: string[];
}

export interface ProposalData {
  mode?: string;
  source?: string;
  body_shape?: {
    body_shape?: string;
    rule?: string;
    explanation?: string;
    metrics?: Record<string, number>;
  };
  total_candidates?: number;
  recommendations: ProposalItem[];
  /** Java 侧档期过滤信息 */
  schedule?: {
    startDate?: string;
    endDate?: string;
    filteredCount?: number;
  };
}

export const propose = (data: ProposalParams) =>
  request('/api/recommend/proposal', { method: 'POST', data });

/** 探活：Python 推荐服务 + Neo4j 连通状态（游客可访问） */
export const getRecommendHealth = () => request('/api/recommend/health');
