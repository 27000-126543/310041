import { api } from './api';

export const violationService = {
  async query(plateNumber: string) {
    return api.get<{ violations: any[] }>('/violations', { plateNumber });
  },
  async pay(violationId: string) {
    return api.post<{ violation: any }>(`/violations/${violationId}/pay`);
  }
};
