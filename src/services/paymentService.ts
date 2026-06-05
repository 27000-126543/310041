import { api } from './api';
import Taro from '@tarojs/taro';

export const paymentService = {
  async pay(orderId: string, paymentMethod: 'balance' | 'wechat' | 'alipay', invoiceData?: { type: string; title: string; email: string; taxNumber?: string }) {
    if (paymentMethod === 'wechat') {
      const prepayRes = await api.post<any>('/payment/wechat-prepay', { orderId });
      const prepay = prepayRes.data || prepayRes;

      if (prepay.sandbox) {
        return api.post<any>('/payment/pay', { orderId, paymentMethod: 'wechat', invoiceData });
      }

      try {
        await Taro.requestPayment({
          timeStamp: prepay.timeStamp,
          nonceStr: prepay.nonceStr,
          package: prepay.package,
          signType: prepay.signType || 'RSA',
          paySign: prepay.paySign,
        });
        return api.post<any>('/payment/pay', { orderId, paymentMethod: 'wechat', invoiceData });
      } catch (e: any) {
        throw new Error(e.errMsg || '微信支付取消或失败');
      }
    }

    if (paymentMethod === 'alipay') {
      const prepayRes = await api.post<any>('/payment/alipay-prepay', { orderId });
      const prepay = prepayRes.data || prepayRes;

      if (prepay.sandbox) {
        return api.post<any>('/payment/pay', { orderId, paymentMethod: 'alipay', invoiceData });
      }

      try {
        await Taro.requestPayment({
          orderInfo: prepay.orderStr || prepay.tradeNO,
        });
        return api.post<any>('/payment/pay', { orderId, paymentMethod: 'alipay', invoiceData });
      } catch (e: any) {
        throw new Error(e.errMsg || '支付宝支付取消或失败');
      }
    }

    return api.post<any>('/payment/pay', { orderId, paymentMethod, invoiceData });
  },

  async recharge(amount: number) {
    return api.post<any>('/payment/recharge', { amount });
  }
};
