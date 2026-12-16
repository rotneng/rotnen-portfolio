import { apiClient, cachedGet } from './api';

export interface ContactCreatePayload {
  name: string;
  email: string;
  subject: string;
  message: string;
}

export interface ContactPublicResponse {
  id: string;
  detail: string;
  created_at: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface ContactMessageListResponse {
  items: ContactMessage[];
  total: number;
  unread_count: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface AdminContactQuery {
  is_read?: boolean;
  page?: number;
  page_size?: number;
}

export async function submitContactMessage(
  payload: ContactCreatePayload,
): Promise<ContactPublicResponse> {
  const response = await apiClient.post<ContactPublicResponse>('/public/contact', payload);
  return response.data;
}

export async function fetchAdminMessages(
  query: AdminContactQuery = {},
): Promise<ContactMessageListResponse> {
  return cachedGet<ContactMessageListResponse>('/admin/contact', { params: query });
}

export async function fetchAdminMessageById(messageId: string): Promise<ContactMessage> {
  const response = await apiClient.get<ContactMessage>(`/admin/contact/${messageId}`);
  return response.data;
}

export async function setAdminMessageRead(
  messageId: string,
  isRead: boolean,
): Promise<ContactMessage> {
  const response = await apiClient.patch<ContactMessage>(
    `/admin/contact/${messageId}/read`,
    { is_read: isRead },
  );
  return response.data;
}

export async function deleteAdminMessage(messageId: string): Promise<void> {
  await apiClient.delete(`/admin/contact/${messageId}`);
}
