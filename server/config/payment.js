const paymentConfig = {
  wechat: {
    appId: process.env.WX_APPID || 'wx1234567890abcdef',
    mchId: process.env.WX_MCH_ID || '1900000000',
    publicKey: Buffer.from(process.env.WX_PUBLIC_KEY || ''),
    privateKey: Buffer.from(process.env.WX_PRIVATE_KEY || ''),
    serialNo: process.env.WX_SERIAL_NO || '',
    notifyUrl: process.env.WX_NOTIFY_URL || 'https://your-domain.com/api/payment/wechat-notify',
    description: '智慧停车缴费',
  },
  alipay: {
    appId: process.env.ALIPAY_APPID || '2021000000000000',
    privateKey: process.env.ALIPAY_PRIVATE_KEY || '',
    alipayPublicKey: process.env.ALIPAY_PUBLIC_KEY || '',
    notifyUrl: process.env.ALIPAY_NOTIFY_URL || 'https://your-domain.com/api/payment/alipay-notify',
    signType: 'RSA2',
  },
};

module.exports = paymentConfig;
