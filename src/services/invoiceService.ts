import { api } from './api';

export const invoiceService = {
  async list() {
    return api.get<{ invoices: any[] }>('/invoices');
  },
  async create(orderId: string, amount: number, type: 'personal' | 'company', title: string, email: string, taxNumber?: string) {
    return api.post<{ invoice: any }>('/invoices', { orderId, amount, type, title, email, taxNumber });
  }
};
