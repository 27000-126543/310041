import { api } from './api';

export const vehicleService = {
  async list() {
    return api.get<{ vehicles: any[] }>('/vehicles');
  },
  async add(vehicle: { plateNumber: string; brand: string; model: string; color: string }) {
    return api.post<{ vehicle: any }>('/vehicles', vehicle);
  },
  async remove(vehicleId: string) {
    return api.delete<{ success: boolean }>(`/vehicles/${vehicleId}`);
  },
  async setDefault(vehicleId: string) {
    return api.put<{ vehicle: any }>(`/vehicles/${vehicleId}/default`);
  }
};
