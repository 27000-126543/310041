import { api } from './api';

export const monthlyService = {
  async list() {
    return api.get<{ cards: any[] }>('/monthly-cards');
  },
  async purchase(parkingId: string, type: 'monthly' | 'quarterly' | 'yearly', vehicleId: string) {
    return api.post<{ card: any; order: any }>('/monthly-cards', { parkingId, type, vehicleId });
  },
  async checkExpiry() {
    return api.post<{ expiring: number }>('/monthly-cards/check-expiry');
  }
};
