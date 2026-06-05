const express = require('express');
const { getDb } = require('../db');
const { v4: uuidv4 } = require('uuid');
const authMiddleware = require('../middleware/auth');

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

router.get('/', authMiddleware, (req, res) => {
  const db = getDb();
  const invoices = db.prepare('SELECT * FROM invoices WHERE user_id = ? ORDER BY issued_at DESC').all(req.userId);
  res.json({ code: 0, data: toCamelCase(invoices) });
});

router.post('/', authMiddleware, (req, res) => {
  const order_id = req.body.orderId || req.body.order_id;
  const type = req.body.type || 'electronic';
  const title = req.body.title || '个人';
  const tax_number = req.body.taxNumber || req.body.tax_number || '';
  const email = req.body.email || '';
  const amount = req.body.amount;
  if (!order_id) {
    return res.status(400).json({ code: 400, message: '请提供订单号' });
  }

  const db = getDb();
  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(order_id, req.userId);
  if (!order) {
    return res.status(404).json({ code: 404, message: '订单不存在' });
  }
  if (order.status !== 'paid') {
    return res.status(400).json({ code: 400, message: '订单未支付，无法开票' });
  }

  const existingInvoice = db.prepare('SELECT * FROM invoices WHERE order_id = ?').get(order_id);
  if (existingInvoice) {
    return res.status(400).json({ code: 400, message: '该订单已开票', data: toCamelCase(existingInvoice) });
  }

  const taxRate = 0.06;
  const taxAmount = Math.round(order.amount * taxRate * 100) / 100;
  const preTaxAmount = Math.round((order.amount - taxAmount) * 100) / 100;

  const invoiceId = `inv_${uuidv4().substring(0, 8)}`;
  db.prepare(`
    INSERT INTO invoices (id, user_id, order_id, amount, type, title, tax_number, email, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'issued')
  `).run(invoiceId, req.userId, order_id, order.amount, type, title || '个人', tax_number || '', email || '');

  res.json({
    code: 0,
    message: '开票成功',
    data: toCamelCase({
      invoice_id: invoiceId,
      order_id,
      total_amount: order.amount,
      pre_tax_amount: preTaxAmount,
      tax_amount: taxAmount,
      tax_rate: '6%',
      title: title || '个人',
      tax_number: tax_number || '',
      type,
    }),
  });
});

module.exports = router;
