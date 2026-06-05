const WxPay = require('wechatpay-node-v3');
const { AlipaySdk, AlipayFormData } = require('alipay-sdk');
const fs = require('fs');
const path = require('path');

console.log('========================================');
console.log('  微信支付 / 支付宝 沙箱接口测试脚本');
console.log('========================================\n');

const WX_CONFIG = {
  appid: process.env.WX_APPID || 'wx1234567890abcdef',
  mchid: process.env.WX_MCH_ID || '1900000000',
  publicKey: Buffer.from(process.env.WX_PUBLIC_KEY || `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA5JQe3W5Lq3h2Jd3K3l4o
-----END PUBLIC KEY-----`),
  privateKey: Buffer.from(process.env.WX_PRIVATE_KEY || `-----BEGIN PRIVATE KEY-----
MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQDUjF0c4fO3o
-----END PRIVATE KEY-----`),
  serial_no: process.env.WX_SERIAL_NO || '1234567890ABCDEF1234567890ABCDEF12345678',
};

const ALIPAY_CONFIG = {
  appId: process.env.ALIPAY_APPID || '2021000000000000',
  privateKey: process.env.ALIPAY_PRIVATE_KEY || `-----BEGIN RSA PRIVATE KEY-----
MIIEpAIBAAKCAQEA0J3k5H
-----END RSA PRIVATE KEY-----`,
  alipayPublicKey: process.env.ALIPAY_PUBLIC_KEY || `-----BEGIN PUBLIC KEY-----
MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQDDI6d
-----END PUBLIC KEY-----`,
  gateway: 'https://openapi.alipaydev.com/gateway.do',
  charset: 'utf-8',
  version: '1.0',
  signType: 'RSA2',
};

const hasValidWxConfig = !!(
  process.env.WX_APPID &&
  process.env.WX_MCH_ID &&
  process.env.WX_PRIVATE_KEY &&
  process.env.WX_PUBLIC_KEY &&
  process.env.WX_SERIAL_NO
);

const hasValidAlipayConfig = !!(
  process.env.ALIPAY_APPID &&
  process.env.ALIPAY_PRIVATE_KEY &&
  process.env.ALIPAY_PUBLIC_KEY
);

async function testWechatPay() {
  console.log('--- [1/2] 微信支付测试 ---\n');
  console.log('微信配置状态:', hasValidWxConfig ? '✅ 已配置真实密钥' : '⚠️  使用模拟密钥（沙箱模式）');
  console.log(`  AppID: ${WX_CONFIG.appid}`);
  console.log(`  商户号: ${WX_CONFIG.mchid}`);
  console.log(`  序列号: ${WX_CONFIG.serial_no.substring(0, 8)}...\n`);

  try {
    const wxPay = new WxPay({
      appid: WX_CONFIG.appid,
      mchid: WX_CONFIG.mchid,
      publicKey: WX_CONFIG.publicKey,
      privateKey: WX_CONFIG.privateKey,
      serial_no: WX_CONFIG.serial_no,
    });

    const orderParams = {
      description: '智慧停车-测试订单',
      out_trade_no: `TEST_${Date.now()}`,
      notify_url: 'https://example.com/api/payment/wechat-notify',
      amount: {
        total: 1,
        currency: 'CNY',
      },
      payer: {
        openid: 'oUpF8uMuAJO_M2pxb1Q9zNjWeS6o',
      },
    };

    console.log('调用微信统一下单API (transactions_jsapi):');
    console.log('  请求参数:', JSON.stringify(orderParams, null, 4).replace(/\n/g, '\n  '));
    console.log('');

    if (hasValidWxConfig) {
      console.log('正在请求微信真实接口...');
      const result = await wxPay.transactions_jsapi(orderParams);
      console.log('✅ 微信下单成功:');
      console.log('  返回结果:', JSON.stringify(result, null, 4).replace(/\n/g, '\n  '));

      if (result.code === 200 && result.data && result.data.prepay_id) {
        const paySignParams = {
          appId: WX_CONFIG.appid,
          timeStamp: Math.floor(Date.now() / 1000).toString(),
          nonceStr: Math.random().toString(36).substring(2, 15),
          package: `prepay_id=${result.data.prepay_id}`,
          signType: 'RSA',
        };
        const paySignResult = wxPay.getPaySign(paySignParams);
        console.log('\n✅ 支付签名生成成功:');
        console.log('  paySign:', paySignResult.paySign);
        console.log('  timeStamp:', paySignParams.timeStamp);
        console.log('  nonceStr:', paySignParams.nonceStr);
        console.log('  package:', paySignParams.package);
      }
    } else {
      console.log('⚠️  沙箱模式 - 未配置真实密钥，跳过真实API调用');
      console.log('  如要启用真实支付，请设置以下环境变量:');
      console.log('  - WX_APPID');
      console.log('  - WX_MCH_ID');
      console.log('  - WX_PUBLIC_KEY');
      console.log('  - WX_PRIVATE_KEY');
      console.log('  - WX_SERIAL_NO');
      console.log('\n  沙箱返回的模拟参数:');
      const mockResult = {
        code: 200,
        data: {
          prepay_id: `wx${Date.now()}sandbox`,
          sandbox: true,
        },
      };
      console.log('  ', JSON.stringify(mockResult, null, 2).replace(/\n/g, '\n  '));
    }
  } catch (error) {
    console.error('❌ 微信支付测试失败:');
    console.error('  错误:', error.message);
    if (error.cause) {
      console.error('  原因:', error.cause);
    }
  }
}

async function testAlipay() {
  console.log('\n--- [2/2] 支付宝支付测试 ---\n');
  console.log('支付宝配置状态:', hasValidAlipayConfig ? '✅ 已配置真实密钥' : '⚠️  使用模拟密钥（沙箱模式）');
  console.log(`  AppID: ${ALIPAY_CONFIG.appId}`);
  console.log(`  网关: ${ALIPAY_CONFIG.gateway}\n`);

  try {
    const alipaySdk = new AlipaySdk({
      ...ALIPAY_CONFIG,
    });

    const formData = new AlipayFormData();
    formData.setMethod('get');
    formData.addField('bizContent', {
      subject: '智慧停车-测试订单',
      outTradeNo: `TEST_ALIPAY_${Date.now()}`,
      totalAmount: '0.01',
      productCode: 'QUICK_MSECURITY_PAY',
    });
    formData.addField('notifyUrl', 'https://example.com/api/payment/alipay-notify');

    console.log('调用支付宝下单API (alipay.trade.app.pay):');
    console.log('  订单号:', `TEST_ALIPAY_${Date.now()}`);
    console.log('  金额: 0.01元');
    console.log('');

    if (hasValidAlipayConfig) {
      console.log('正在请求支付宝真实接口...');
      const result = await alipaySdk.pageExec('alipay.trade.app.pay', {
        formData: formData,
      });
      console.log('✅ 支付宝下单成功:');
      console.log('  返回结果（支付链接）:');
      console.log('  ', result);
    } else {
      console.log('⚠️  沙箱模式 - 未配置真实密钥，跳过真实API调用');
      console.log('  如要启用真实支付，请设置以下环境变量:');
      console.log('  - ALIPAY_APPID');
      console.log('  - ALIPAY_PRIVATE_KEY');
      console.log('  - ALIPAY_PUBLIC_KEY');
      console.log('\n  沙箱返回的模拟订单字符串:');
      const mockOrderStr = `alipay_sdk=alipay-sdk-nodejs-4.14.0&app_id=${ALIPAY_CONFIG.appId}&biz_content=%7B%22subject%22%3A%22%E6%99%BA%E6%85%A7%E5%81%9C%E8%BD%A6-%E6%B5%8B%E8%AF%95%E8%AE%A2%E5%8D%95%22%2C%22out_trade_no%22%3A%22TEST_ALIPAY_SANDBOX_${Date.now()}%22%2C%22total_amount%22%3A%220.01%22%2C%22product_code%22%3A%22QUICK_MSECURITY_PAY%22%7D&charset=utf-8&format=JSON&method=alipay.trade.app.pay&notify_url=https%3A%2F%2Fexample.com%2Fapi%2Fpayment%2Falipay-notify&sign_type=RSA2&timestamp=${Date.now()}&version=1.0&sandbox=true`;
      console.log('  ', mockOrderStr.substring(0, 150) + '...');
    }
  } catch (error) {
    console.error('❌ 支付宝支付测试失败:');
    console.error('  错误:', error.message);
    if (error.stack) {
      console.error('  堆栈:', error.stack.split('\n')[1]);
    }
  }
}

async function runAllTests() {
  await testWechatPay();
  await testAlipay();

  console.log('\n========================================');
  console.log('  测试完成');
  console.log('========================================');
  console.log('💡 提示: 设置环境变量后重新运行此脚本即可调用真实接口');
  console.log('   微信支付沙箱申请: https://pay.weixin.qq.com/');
  console.log('   支付宝沙箱申请: https://open.alipay.com/');
  console.log('');
}

runAllTests().catch(console.error);
