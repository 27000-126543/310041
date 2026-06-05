import { api } from './api';

export const authService = {
  async login(phone: string, password: string) {
    return api.post<{ token: string; user: any }>('/auth/login', { phone, password });
  },
  async register(name: string, phone: string, password: string) {
    return api.post<{ token: string; user: any }>('/auth/register', { name, phone, password });
  },
  async getProfile() {
    return api.get<{ user: any }>('/auth/profile');
  }
};
