import { api } from './api';

export const chargingService = {
  async getStations(parkingId?: string) {
    return api.get<{ stations: any[] }>('/charging/stations', { parkingId });
  },
  async start(stationId: string) {
    return api.post<{ session: any }>('/charging/start', { stationId });
  },
  async end() {
    return api.post<{ order: any }>('/charging/end');
  }
};
