import { apiClient, cachedGet } from './api';

export interface Skill {
  id: string;
  name: string;
  category: string;
  icon: string | null;
  display_order: number;
}

export interface SkillCategoryGroup {
  category: string;
  skills: Skill[];
}

export interface SkillListResponse {
  items: Skill[];
  categories: SkillCategoryGroup[];
  total: number;
}

export interface SkillCreatePayload {
  name: string;
  category: string;
  icon?: string | null;
  display_order: number;
}

export type SkillUpdatePayload = Partial<SkillCreatePayload>;

export async function fetchPublicSkills(category?: string): Promise<SkillListResponse> {
  return cachedGet<SkillListResponse>('/public/skills', {
    params: category ? { category } : undefined,
  });
}

export async function fetchAdminSkills(category?: string): Promise<SkillListResponse> {
  return cachedGet<SkillListResponse>('/admin/skills', {
    params: category ? { category } : undefined,
  });
}

export async function createAdminSkill(payload: SkillCreatePayload): Promise<Skill> {
  const response = await apiClient.post<Skill>('/admin/skills', payload);
  return response.data;
}

export async function updateAdminSkill(
  skillId: string,
  payload: SkillUpdatePayload,
): Promise<Skill> {
  const response = await apiClient.patch<Skill>(`/admin/skills/${skillId}`, payload);
  return response.data;
}

export async function setAdminSkillOrder(
  skillId: string,
  displayOrder: number,
): Promise<Skill> {
  const response = await apiClient.patch<Skill>(`/admin/skills/${skillId}/order`, {
    display_order: displayOrder,
  });
  return response.data;
}

export async function deleteAdminSkill(skillId: string): Promise<void> {
  await apiClient.delete(`/admin/skills/${skillId}`);
}

export async function uploadAdminSkillIcon(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);

  const response = await apiClient.post<{ url: string }>(
    '/admin/skills/upload-icon',
    formData,
    {
      headers: {
        'Content-Type': undefined,
      },
      onUploadProgress: (progressEvent) => {
        if (!onProgress || !progressEvent.total) return;
        const pct = Math.min(100, Math.round((progressEvent.loaded * 100) / progressEvent.total));
        onProgress(pct);
      },
    },
  );
  return response.data.url;
}
