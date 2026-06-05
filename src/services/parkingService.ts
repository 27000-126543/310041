import { api } from './api';

export const parkingService = {
  async getNearby(lat: number, lng: number, radius: number = 5) {
    return api.get<{ parkingLots: any[] }>('/parking/nearby', { lat, lng, radius });
  },
  async getDetail(id: string) {
    return api.get<{ parkingLot: any }>(`/parking/${id}`);
  },
  async search(keyword: string, lat: number, lng: number) {
    return api.get<{ parkingLots: any[] }>('/parking/search', { keyword, lat, lng });
  }
};
