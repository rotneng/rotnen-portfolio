import { apiClient, cachedGet } from './api';

export type EmploymentType =
  | 'full_time'
  | 'part_time'
  | 'contract'
  | 'freelance'
  | 'internship'
  | 'volunteer';

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  full_time: 'Full-time',
  part_time: 'Part-time',
  contract: 'Contract',
  freelance: 'Freelance',
  internship: 'Internship',
  volunteer: 'Volunteer',
};

export interface Experience {
  id: string;
  company: string;
  position: string;
  employment_type: EmploymentType;
  location: string | null;
  description: string;
  start_date: string;
  end_date: string | null;
  is_current: boolean;
  display_order: number;
}

export interface ExperienceListResponse {
  items: Experience[];
  total: number;
}

export interface ExperienceCreatePayload {
  company: string;
  position: string;
  employment_type: EmploymentType;
  location?: string | null;
  description: string;
  start_date: string;
  end_date?: string | null;
  is_current: boolean;
  display_order: number;
}

export type ExperienceUpdatePayload = Partial<ExperienceCreatePayload>;

export async function fetchPublicExperience(): Promise<ExperienceListResponse> {
  return cachedGet<ExperienceListResponse>('/public/experience');
}

export async function fetchAdminExperience(): Promise<ExperienceListResponse> {
  return cachedGet<ExperienceListResponse>('/admin/experience');
}

export async function createAdminExperience(
  payload: ExperienceCreatePayload,
): Promise<Experience> {
  const response = await apiClient.post<Experience>('/admin/experience', payload);
  return response.data;
}

export async function updateAdminExperience(
  experienceId: string,
  payload: ExperienceUpdatePayload,
): Promise<Experience> {
  const response = await apiClient.patch<Experience>(
    `/admin/experience/${experienceId}`,
    payload,
  );
  return response.data;
}

export async function setAdminExperienceOrder(
  experienceId: string,
  displayOrder: number,
): Promise<Experience> {
  const response = await apiClient.patch<Experience>(
    `/admin/experience/${experienceId}/order`,
    { display_order: displayOrder },
  );
  return response.data;
}

export async function deleteAdminExperience(experienceId: string): Promise<void> {
  await apiClient.delete(`/admin/experience/${experienceId}`);
}
