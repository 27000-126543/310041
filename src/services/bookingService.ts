import { api } from './api';

export const bookingService = {
  async create(parkingId: string, vehicleId: string) {
    return api.post<{ booking: any }>('/bookings', { parkingId, vehicleId });
  },
  async list() {
    return api.get<{ bookings: any[] }>('/bookings');
  },
  async cancel(bookingId: string) {
    return api.put<{ booking: any }>(`/bookings/${bookingId}/cancel`);
  },
  async checkExpiry() {
    return api.post<{ expired: number }>('/bookings/check-expiry');
  }
};
