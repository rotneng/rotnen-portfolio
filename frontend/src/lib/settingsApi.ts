import { apiClient, cachedGet } from './api';

export type PillarIcon =
  | 'server'
  | 'shield'
  | 'layers'
  | 'code'
  | 'database'
  | 'terminal'
  | 'lock'
  | 'cpu';

export interface HeroMetricItem {
  value: string;
  label: string;
}

export interface AboutPillarItem {
  icon: PillarIcon;
  title: string;
  description: string;
}

export interface SiteSettings {
  full_name: string;
  professional_title: string;
  hero_intro: string | null;
  availability_text: string | null;
  hero_metrics: HeroMetricItem[] | null;
  hero_technologies: string[] | null;
  about_pillars: AboutPillarItem[] | null;
  bio: string;
  profile_image: string | null;
  cv_url: string | null;
  email: string;
  location: string | null;
  github_url: string | null;
  linkedin_url: string | null;
  twitter_url: string | null;
  updated_at: string | null;
  is_configured: boolean;
}

export interface SiteSettingsUpdatePayload {
  full_name?: string;
  professional_title?: string;
  hero_intro?: string | null;
  availability_text?: string | null;
  hero_metrics?: HeroMetricItem[] | null;
  hero_technologies?: string[] | null;
  about_pillars?: AboutPillarItem[] | null;
  bio?: string;
  profile_image?: string | null;
  cv_url?: string | null;
  email?: string;
  location?: string | null;
  github_url?: string | null;
  linkedin_url?: string | null;
  twitter_url?: string | null;
}

export interface ProfileImageUploadResponse {
  profile_image: string;
  settings: SiteSettings | null;
}

export interface CvUploadResponse {
  cv_url: string;
  settings: SiteSettings | null;
}

export async function fetchPublicSettings(): Promise<SiteSettings> {
  return cachedGet<SiteSettings>('/public/settings');
}

export async function fetchAdminSettings(): Promise<SiteSettings> {
  return cachedGet<SiteSettings>('/admin/settings');
}

export async function updateAdminSettings(
  payload: SiteSettingsUpdatePayload,
): Promise<SiteSettings> {
  const response = await apiClient.put<SiteSettings>('/admin/settings', payload);
  return response.data;
}

export async function uploadAdminProfileImage(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<ProfileImageUploadResponse> {
  const formData = new FormData();
  formData.append('file', file);

  const response = await apiClient.post<ProfileImageUploadResponse>(
    '/admin/settings/profile-image',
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
  return response.data;
}

export async function uploadAdminCv(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<CvUploadResponse> {
  const formData = new FormData();
  formData.append('file', file);

  const response = await apiClient.post<CvUploadResponse>('/admin/settings/cv', formData, {
    headers: {
      'Content-Type': undefined,
    },
    onUploadProgress: (progressEvent) => {
      if (!onProgress || !progressEvent.total) return;
      const pct = Math.min(100, Math.round((progressEvent.loaded * 100) / progressEvent.total));
      onProgress(pct);
    },
  });
  return response.data;
}
