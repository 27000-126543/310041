import { api } from './api';

export const sessionService = {
  async entry(parkingId: string, vehicleId: string) {
    return api.post<{ session: any }>('/sessions/entry', { parkingId, vehicleId });
  },
  async exit(sessionId: string) {
    return api.put<{ session: any; fee: number }>(`/sessions/${sessionId}/exit`);
  },
  async list() {
    return api.get<{ sessions: any[] }>('/sessions');
  },
  async getCurrent() {
    return api.get<{ session: any | null }>('/sessions/current');
  }
};
