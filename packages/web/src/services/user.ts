import { request } from '@umijs/max';

// 登录/注册接口已迁至 shared/src/services/auth.ts，由 Login 组件内部调用

/** C 端资料。量体字段来自 user 表，未填写时为 null */
export interface ProfileData {
  userId: number | string;
  username: string;
  phone?: string | null;
  avatar?: string | null;
  height?: number | null;
  weight?: number | null;
  bust?: number | null;
  waist?: number | null;
  hip?: number | null;
  bodyShape?: string | null;
  createTime?: string | null;
  /** 后端补上后用于「更新于」；当前 ProfileVO 还没有这个字段 */
  updateTime?: string | null;
}

export interface ProfileResult {
  success: boolean;
  data?: ProfileData;
  errorMsg?: string;
}

/** 量体档案可写字段。null 表示清空该项 */
export interface MeasurePayload {
  height: number | null;
  weight: number | null;
  bust: number | null;
  waist: number | null;
  hip: number | null;
  bodyShape: string | null;
}

//根据用户token获取用户信息
export async function getProfile() {
  return request<ProfileResult>('/api/user/profile');
}

/**
 * 保存量体档案。后端接口尚未提供，契约见个人中心对接说明：
 * PUT /api/user/profile，body 为 MeasurePayload，成功返回更新后的 ProfileData。
 */
export async function updateProfile(data: MeasurePayload) {
  return request<ProfileResult>('/api/user/profile', {
    method: 'PUT',
    data,
  });
}

// 上传头像，后端存储后返回新头像地址
export async function uploadAvatar(file: File) {
  const formData = new FormData();
  formData.append('file', file);
  return request<{
    success: boolean;
    data?: { avatar: string };
    errorMsg?: string;
  }>('/api/user/avatar', {
    method: 'POST',
    data: formData, // FormData 直接传，request 会自动带 multipart 请求头
  });
}
