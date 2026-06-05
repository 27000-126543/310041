import { api } from './api';

export const adminService = {
  async getDashboard(filters?: { area?: string; timeRange?: string }) {
    return api.get<{ data: any }>('/admin/dashboard', filters);
  },
  async getPredictions() {
    return api.get<{ data: any }>('/admin/predictions');
  },
  async getReport(month?: string) {
    return api.get<{ data: any }>('/admin/report', { month });
  },
  async getTrends(days?: number) {
    return api.get<{ data: any }>('/admin/trends', { days: days || 7 });
  },
  async recordMetric() {
    return api.post<{ code: number; message: string }>('/admin/record-metric');
  }
};
