import { apiClient } from './api';

export interface AdminUser {
  id: string;
  email: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: 'bearer';
  expires_in: number;
  admin: AdminUser;
}

export async function loginAdmin(payload: LoginRequest): Promise<TokenResponse> {
  const response = await apiClient.post<TokenResponse>('/auth/login', payload);
  return response.data;
}

export async function fetchCurrentAdmin(): Promise<AdminUser> {
  const response = await apiClient.get<AdminUser>('/auth/me');
  return response.data;
}
