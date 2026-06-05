const express = require('express');
const { getDb } = require('../db');
const { v4: uuidv4 } = require('uuid');
const authMiddleware = require('../middleware/auth');
const paymentConfig = require('../config/payment');

let Wechatpay;
let AlipaySdk;
let AlipayFormData;
try {
  Wechatpay = require('wechatpay-node-v3');
} catch (e) {
  console.warn('[Payment] wechatpay-node-v3 not configured');
}
try {
  const alipayModule = require('alipay-sdk');
  AlipaySdk = alipayModule.AlipaySdk;
  AlipayFormData = alipayModule.AlipayFormData;
} catch (e) {
  console.warn('[Payment] alipay-sdk not configured', e.message);
}

const router = express.Router();

function toCamelCase(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(toCamelCase);
  const result = {};
  for (const [key, value] of Object.entries(obj)) {
    const camelKey = key.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
    result[camelKey] = toCamelCase(value);
  }
  return result;
}

function getWechatPayClient() {
  if (!Wechatpay) return null;
  const cfg = paymentConfig.wechat;
  if (!cfg.mchId || !cfg.privateKey.length || !cfg.publicKey.length) return null;
  try {
    return new Wechatpay({
      appid: cfg.appId,
      mchid: cfg.mchId,
      publicKey: cfg.publicKey,
      privateKey: cfg.privateKey,
    });
  } catch (e) {
    console.error('[WechatPay] init failed:', e.message);
    return null;
  }
}

function getAlipayClient() {
  if (!AlipaySdk) return null;
  const cfg = paymentConfig.alipay;
  if (!cfg.appId || !cfg.privateKey || !cfg.alipayPublicKey) return null;
  try {
    return new AlipaySdk({
      appId: cfg.appId,
      privateKey: cfg.privateKey,
      alipayPublicKey: cfg.alipayPublicKey,
      signType: cfg.signType,
    });
  } catch (e) {
    console.error('[Alipay] init failed:', e.message);
    return null;
  }
}

router.post('/pay', authMiddleware, (req, res) => {
  const order_id = req.body.orderId || req.body.order_id;
  const payment_method = req.body.paymentMethod || req.body.payment_method || 'balance';
  const need_invoice = req.body.needInvoice || req.body.need_invoice || false;
  const invoiceData = req.body.invoiceData;
  let invoice_title = req.body.invoiceTitle || req.body.invoice_title || '';
  let tax_number = req.body.taxNumber || req.body.tax_number || '';
  let invoice_email = req.body.invoiceEmail || req.body.invoice_email || '';
  let invoice_type = req.body.invoiceType || req.body.invoice_type || 'electronic';
  if (invoiceData) {
    invoice_title = invoiceData.title || invoice_title;
    tax_number = invoiceData.taxNumber || invoiceData.tax_number || tax_number;
    invoice_email = invoiceData.email || invoice_email;
    invoice_type = invoiceData.type || invoice_type;
  }
  if (!order_id) {
    return res.status(400).json({ code: 400, message: '请提供订单号' });
  }

  const db = getDb();
  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(order_id, req.userId);
  if (!order) {
    return res.status(404).json({ code: 404, message: '订单不存在' });
  }
  if (order.status === 'paid') {
    return res.status(400).json({ code: 400, message: '订单已支付' });
  }

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);

  if (payment_method === 'balance') {
    if (user.balance < order.amount) {
      return res.status(400).json({ code: 400, message: '余额不足，请先充值' });
    }
  }

  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const updateOrder = db.prepare("UPDATE orders SET status = 'paid', payment_method = ?, paid_at = ? WHERE id = ?");
  const deductBalance = db.prepare('UPDATE users SET balance = balance - ?, total_spent = total_spent + ?, total_parking_times = total_parking_times + 1 WHERE id = ?');

  let invoiceId = '';
  const insertInvoice = db.prepare(`
    INSERT INTO invoices (id, user_id, order_id, amount, type, title, tax_number, status, issued_at)
    VALUES (?, ?, ?, ?, 'electronic', ?, ?, 'issued', datetime('now', 'localtime'))
  `);

  const updateSession = db.prepare(`
    UPDATE parking_sessions SET paid_amount = ?, payment_method = ?, invoice_id = ? WHERE id = (
      SELECT ps.id FROM parking_sessions ps WHERE ps.user_id = ? AND ps.parking_name = ? AND ps.status = 'completed' AND ps.paid_amount = 0 LIMIT 1
    )
  `);

  const transaction = db.transaction(() => {
    updateOrder.run(payment_method, now, order_id);
    if (payment_method === 'balance') {
      deductBalance.run(order.amount, order.amount, req.userId);
    } else {
      deductBalance.run(0, order.amount, req.userId);
    }

    if (need_invoice) {
      invoiceId = `inv_${uuidv4().substring(0, 8)}`;
      const taxAmount = Math.round(order.amount * 0.06 * 100) / 100;
      insertInvoice.run(invoiceId, req.userId, order_id, taxAmount, invoice_title || '个人', tax_number);
    }

    updateSession.run(order.amount, payment_method, invoiceId, req.userId, order.parking_name);

    const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
    let newLevel = 'basic';
    if (updatedUser.total_spent >= 5000 || updatedUser.total_parking_times >= 200) {
      newLevel = 'gold';
    } else if (updatedUser.total_spent >= 1000 || updatedUser.total_parking_times >= 50) {
      newLevel = 'silver';
    }
    if (newLevel !== updatedUser.level) {
      db.prepare('UPDATE users SET level = ? WHERE id = ?').run(newLevel, req.userId);
    }
  });

  transaction();
  res.json({
    code: 0,
    message: '支付成功',
    data: toCamelCase({
      order_id,
      amount: order.amount,
      payment_method,
      paid_at: now,
      invoice_id: invoiceId || null,
    }),
  });
});

router.post('/wechat-prepay', authMiddleware, async (req, res) => {
  const order_id = req.body.orderId || req.body.order_id;
  if (!order_id) {
    return res.status(400).json({ code: 400, message: '请提供订单号' });
  }

  const db = getDb();
  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(order_id, req.userId);
  if (!order) {
    return res.status(404).json({ code: 404, message: '订单不存在' });
  }
  if (order.status === 'paid') {
    return res.status(400).json({ code: 400, message: '订单已支付' });
  }

  const wxPay = getWechatPayClient();
  const cfg = paymentConfig.wechat;

  if (wxPay) {
    try {
      const outTradeNo = `pk${Date.now()}${order_id.replace(/[^a-zA-Z0-9]/g, '').substring(0, 12)}`;
      const result = await wxPay.transactions_jsapi({
        description: cfg.description,
        out_trade_no: outTradeNo,
        notify_url: cfg.notifyUrl,
        amount: {
          total: Math.round(order.amount * 100),
          currency: 'CNY',
        },
        payer: {
          openid: req.userId,
        },
      });

      if (result.status === 200 || result.status === 204) {
        const prepayId = result.prepay_id || result.prepayId;
        const timeStamp = String(Math.floor(Date.now() / 1000));
        const nonceStr = uuidv4().replace(/-/g, '');
        const packageStr = `prepay_id=${prepayId}`;
        const paySign = wxPay.getPaySign(timeStamp, nonceStr, packageStr);

        return res.json({
          code: 0,
          data: {
            timeStamp,
            nonceStr,
            package: packageStr,
            signType: 'RSA',
            paySign,
            orderId: order_id,
            amount: order.amount,
          },
        });
      } else {
        console.error('[WechatPay] prepay failed:', result);
      }
    } catch (e) {
      console.error('[WechatPay] error:', e.message);
    }
  }

  const outTradeNo = `pk${Date.now()}${uuidv4().substring(0, 8)}`;
  db.prepare('INSERT OR IGNORE INTO payment_records (id, order_id, user_id, channel, out_trade_no, amount, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, datetime("now","localtime"))')
    .run(`wx_${uuidv4().substring(0, 8)}`, order_id, req.userId, 'wechat', outTradeNo, order.amount, 'pending');

  res.json({
    code: 0,
    data: {
      timeStamp: String(Math.floor(Date.now() / 1000)),
      nonceStr: uuidv4().replace(/-/g, ''),
      package: `prepay_id=${outTradeNo}`,
      signType: 'RSA',
      paySign: `sandbox_sign_${outTradeNo}`,
      orderId: order_id,
      amount: order.amount,
      sandbox: true,
    },
    message: '微信支付SDK未配置商户密钥，当前为沙箱模式。配置 WX_APPID/WX_MCH_ID/WX_PUBLIC_KEY/WX_PRIVATE_KEY 环境变量后启用真实支付',
  });
});

router.post('/alipay-prepay', authMiddleware, async (req, res) => {
  const order_id = req.body.orderId || req.body.order_id;
  if (!order_id) {
    return res.status(400).json({ code: 400, message: '请提供订单号' });
  }

  const db = getDb();
  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(order_id, req.userId);
  if (!order) {
    return res.status(404).json({ code: 404, message: '订单不存在' });
  }
  if (order.status === 'paid') {
    return res.status(400).json({ code: 400, message: '订单已支付' });
  }

  const alipayClient = getAlipayClient();
  const cfg = paymentConfig.alipay;

  if (alipayClient) {
    try {
      const outTradeNo = `pk${Date.now()}${order_id.replace(/[^a-zA-Z0-9]/g, '').substring(0, 12)}`;
      const result = await alipayClient.pageExec('alipay.trade.app.pay', {
        bizContent: {
          out_trade_no: outTradeNo,
          total_amount: order.amount.toFixed(2),
          subject: cfg.description || '智慧停车缴费',
          product_code: 'QUICK_MSECURITY_PAY',
        },
        notify_url: cfg.notifyUrl,
      });

      db.prepare('INSERT OR IGNORE INTO payment_records (id, order_id, user_id, channel, out_trade_no, amount, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, datetime("now","localtime"))')
        .run(`ali_${uuidv4().substring(0, 8)}`, order_id, req.userId, 'alipay', outTradeNo, order.amount, 'pending');

      return res.json({
        code: 0,
        data: {
          tradeNO: outTradeNo,
          orderStr: typeof result === 'string' ? result : JSON.stringify(result),
          orderId: order_id,
          amount: order.amount,
        },
      });
    } catch (e) {
      console.error('[Alipay] error:', e.message);
    }
  }

  const outTradeNo = `pk${Date.now()}${uuidv4().substring(0, 8)}`;
  db.prepare('INSERT OR IGNORE INTO payment_records (id, order_id, user_id, channel, out_trade_no, amount, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, datetime("now","localtime"))')
    .run(`ali_${uuidv4().substring(0, 8)}`, order_id, req.userId, 'alipay', outTradeNo, order.amount, 'pending');

  res.json({
    code: 0,
    data: {
      tradeNO: outTradeNo,
      orderId: order_id,
      amount: order.amount,
      sandbox: true,
    },
    message: '支付宝SDK未配置商户密钥，当前为沙箱模式。配置 ALIPAY_APPID/ALIPAY_PRIVATE_KEY/ALIPAY_PUBLIC_KEY 环境变量后启用真实支付',
  });
});

router.post('/wechat-notify', (req, res) => {
  console.log('[WechatPay] notify received:', req.body);
  const { out_trade_no, trade_state } = req.body || {};
  if (trade_state === 'SUCCESS') {
    const db = getDb();
    const record = db.prepare('SELECT * FROM payment_records WHERE out_trade_no = ?').get(out_trade_no);
    if (record && record.status === 'pending') {
      const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
      db.prepare('UPDATE payment_records SET status = ?, paid_at = ? WHERE out_trade_no = ?').run('paid', now, out_trade_no);
      db.prepare("UPDATE orders SET status = 'paid', payment_method = 'wechat', paid_at = ? WHERE id = ?").run(now, record.order_id);
      db.prepare('UPDATE users SET balance = balance - ?, total_spent = total_spent + ?, total_parking_times = total_parking_times + 1 WHERE id = ?')
        .run(0, record.amount, record.user_id);
    }
  }
  res.json({ code: 'SUCCESS', message: 'OK' });
});

router.post('/alipay-notify', (req, res) => {
  console.log('[Alipay] notify received:', req.body);
  const { out_trade_no, trade_status } = req.body || {};
  if (trade_status === 'TRADE_SUCCESS') {
    const db = getDb();
    const record = db.prepare('SELECT * FROM payment_records WHERE out_trade_no = ?').get(out_trade_no);
    if (record && record.status === 'pending') {
      const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
      db.prepare('UPDATE payment_records SET status = ?, paid_at = ? WHERE out_trade_no = ?').run('paid', now, out_trade_no);
      db.prepare("UPDATE orders SET status = 'paid', payment_method = 'alipay', paid_at = ? WHERE id = ?").run(now, record.order_id);
      db.prepare('UPDATE users SET balance = balance - ?, total_spent = total_spent + ?, total_parking_times = total_parking_times + 1 WHERE id = ?')
        .run(0, record.amount, record.user_id);
    }
  }
  res.send('success');
});

router.post('/recharge', authMiddleware, (req, res) => {
  const { amount } = req.body;
  const payment_method = req.body.paymentMethod || req.body.payment_method || 'wechat';
  if (!amount || amount <= 0) {
    return res.status(400).json({ code: 400, message: '请输入有效充值金额' });
  }

  const db = getDb();
  db.prepare('UPDATE users SET balance = balance + ? WHERE id = ?').run(amount, req.userId);
  const user = db.prepare('SELECT balance FROM users WHERE id = ?').get(req.userId);

  res.json({
    code: 0,
    message: '充值成功',
    data: { recharged: amount, balance: user.balance },
  });
});

module.exports = router;
