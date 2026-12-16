import { apiClient, cachedGet } from './api';

export interface Education {
  id: string;
  institution: string;
  qualification: string;
  field_of_study: string;
  start_date: string | null;
  end_date: string | null;
  description: string | null;
}

export interface EducationListResponse {
  items: Education[];
  total: number;
}

export interface EducationCreatePayload {
  institution: string;
  qualification: string;
  field_of_study: string;
  start_date?: string | null;
  end_date?: string | null;
  description?: string | null;
}

export type EducationUpdatePayload = Partial<EducationCreatePayload>;

export async function fetchPublicEducation(): Promise<EducationListResponse> {
  return cachedGet<EducationListResponse>('/public/education');
}

export async function fetchAdminEducation(): Promise<EducationListResponse> {
  return cachedGet<EducationListResponse>('/admin/education');
}

export async function createAdminEducation(
  payload: EducationCreatePayload,
): Promise<Education> {
  const response = await apiClient.post<Education>('/admin/education', payload);
  return response.data;
}

export async function updateAdminEducation(
  educationId: string,
  payload: EducationUpdatePayload,
): Promise<Education> {
  const response = await apiClient.patch<Education>(
    `/admin/education/${educationId}`,
    payload,
  );
  return response.data;
}

export async function deleteAdminEducation(educationId: string): Promise<void> {
  await apiClient.delete(`/admin/education/${educationId}`);
}
