import { api } from './api';

export const sharedService = {
  async getAvailable() {
    return api.get<{ parkings: any[] }>('/shared/available');
  },
  async publish(parking: { address: string; availableTime: string; price: number; description?: string }) {
    return api.post<{ parking: any }>('/shared/publish', parking);
  },
  async rent(parkingId: string, from: string, to: string) {
    return api.post<{ parking: any }>(`/shared/${parkingId}/rent`, { from, to });
  },
  async settle(parkingId: string) {
    return api.post<{ parking: any; earnings: number }>(`/shared/${parkingId}/settle`);
  }
};
