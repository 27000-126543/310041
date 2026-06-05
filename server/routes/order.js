const express = require('express');
const { getDb } = require('../db');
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
  const { status, type } = req.query;
  const db = getDb();

  let sql = 'SELECT * FROM orders WHERE user_id = ?';
  const params = [req.userId];

  if (status) {
    sql += ' AND status = ?';
    params.push(status);
  }
  if (type) {
    sql += ' AND type = ?';
    params.push(type);
  }
  sql += ' ORDER BY CASE WHEN status = \'pending\' THEN 0 ELSE 1 END, paid_at DESC, entry_time DESC';

  const orders = db.prepare(sql).all(...params);
  res.json({ code: 0, data: toCamelCase(orders) });
});

router.get('/:id', authMiddleware, (req, res) => {
  const db = getDb();
  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(req.params.id, req.userId);
  if (!order) {
    return res.status(404).json({ code: 404, message: '订单不存在' });
  }

  const invoice = db.prepare('SELECT * FROM invoices WHERE order_id = ?').get(req.params.id);
  res.json({ code: 0, data: toCamelCase({ ...order, invoice: invoice || null }) });
});

module.exports = router;
