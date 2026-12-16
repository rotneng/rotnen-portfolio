import { apiClient, cachedGet } from './api';

export interface SkillSummary {
  id: string;
  name: string;
  category: string;
  icon: string | null;
}

export interface ProjectPublic {
  id: string;
  title: string;
  slug: string;
  short_description: string;
  description: string;
  featured_image: string;
  live_url: string | null;
  github_url: string | null;
  is_featured: boolean;
  display_order: number;
  skills: SkillSummary[];
  created_at: string;
  updated_at: string;
}

export interface ProjectPublicListResponse {
  items: ProjectPublic[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ProjectAdmin extends ProjectPublic {
  is_published: boolean;
}

export interface ProjectAdminListResponse {
  items: ProjectAdmin[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface PublicProjectQuery {
  is_featured?: boolean;
  skill_id?: string;
  search?: string;
  page?: number;
  page_size?: number;
}

export interface AdminProjectQuery extends PublicProjectQuery {
  is_published?: boolean;
}

export interface ProjectCreatePayload {
  title: string;
  slug?: string | null;
  short_description: string;
  description: string;
  featured_image: string;
  live_url?: string | null;
  github_url?: string | null;
  is_featured: boolean;
  is_published: boolean;
  display_order: number;
  skill_ids: string[];
}

export type ProjectUpdatePayload = Partial<ProjectCreatePayload>;

export interface ProjectImageUploadResponse {
  url: string;
}

export async function fetchPublicProjects(
  query: PublicProjectQuery = {},
): Promise<ProjectPublicListResponse> {
  return cachedGet<ProjectPublicListResponse>('/public/projects', { params: query });
}

export async function fetchPublicProjectBySlug(slug: string): Promise<ProjectPublic> {
  return cachedGet<ProjectPublic>(`/public/projects/${encodeURIComponent(slug)}`);
}

export async function fetchAdminProjects(
  query: AdminProjectQuery = {},
): Promise<ProjectAdminListResponse> {
  return cachedGet<ProjectAdminListResponse>('/admin/projects', { params: query });
}

export async function createAdminProject(
  payload: ProjectCreatePayload,
): Promise<ProjectAdmin> {
  const response = await apiClient.post<ProjectAdmin>('/admin/projects', payload);
  return response.data;
}

export async function updateAdminProject(
  projectId: string,
  payload: ProjectUpdatePayload,
): Promise<ProjectAdmin> {
  const response = await apiClient.patch<ProjectAdmin>(`/admin/projects/${projectId}`, payload);
  return response.data;
}

export async function setAdminProjectPublished(
  projectId: string,
  isPublished: boolean,
): Promise<ProjectAdmin> {
  const response = await apiClient.patch<ProjectAdmin>(
    `/admin/projects/${projectId}/publish`,
    { is_published: isPublished },
  );
  return response.data;
}

export async function setAdminProjectFeatured(
  projectId: string,
  isFeatured: boolean,
): Promise<ProjectAdmin> {
  const response = await apiClient.patch<ProjectAdmin>(
    `/admin/projects/${projectId}/feature`,
    { is_featured: isFeatured },
  );
  return response.data;
}

export async function setAdminProjectOrder(
  projectId: string,
  displayOrder: number,
): Promise<ProjectAdmin> {
  const response = await apiClient.patch<ProjectAdmin>(
    `/admin/projects/${projectId}/order`,
    { display_order: displayOrder },
  );
  return response.data;
}

export async function deleteAdminProject(projectId: string): Promise<void> {
  await apiClient.delete(`/admin/projects/${projectId}`);
}

export async function uploadAdminProjectImage(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);

  const response = await apiClient.post<ProjectImageUploadResponse>(
    '/admin/projects/upload-image',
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
