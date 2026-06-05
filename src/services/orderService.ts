import { api } from './api';

export const orderService = {
  async list(filters?: { type?: string; status?: string }) {
    return api.get<{ orders: any[] }>('/orders', filters);
  },
  async getDetail(id: string) {
    return api.get<{ order: any }>(`/orders/${id}`);
  }
};
