import { api } from './api';

export const notificationService = {
  async list() {
    return api.get<{ notifications: any[] }>('/notifications');
  },
  async markRead(notificationId: string) {
    return api.put<{ success: boolean }>(`/notifications/${notificationId}/read`);
  }
};
