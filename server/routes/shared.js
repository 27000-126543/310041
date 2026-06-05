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

router.get('/available', (req, res) => {
  const db = getDb();
  const parkings = db.prepare("SELECT * FROM shared_parkings WHERE status = 'available'").all();
  res.json({ code: 0, data: toCamelCase(parkings) });
});

router.post('/publish', authMiddleware, (req, res) => {
  const address = req.body.address;
  const available_time = req.body.availableTime || req.body.available_time;
  const price = req.body.price;
  const description = req.body.description;
  if (!address || !price) {
    return res.status(400).json({ code: 400, message: '请提供地址和价格' });
  }

  const db = getDb();
  const id = `sp_${uuidv4().substring(0, 8)}`;
  db.prepare(
    'INSERT INTO shared_parkings (id, owner_id, address, available_time, price, status, earnings, description) VALUES (?, ?, ?, ?, ?, ?, 0, ?)'
  ).run(id, req.userId, address, available_time || '', price, 'available', description || '');

  res.json({
    code: 0,
    message: '发布成功',
    data: toCamelCase({ id, address, available_time, price, status: 'available' }),
  });
});

router.post('/:id/rent', authMiddleware, (req, res) => {
  const db = getDb();
  const parking = db.prepare('SELECT * FROM shared_parkings WHERE id = ?').get(req.params.id);
  if (!parking) {
    return res.status(404).json({ code: 404, message: '共享车位不存在' });
  }
  if (parking.status !== 'available') {
    return res.status(400).json({ code: 400, message: '该车位已被租用' });
  }

  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  db.prepare(
    "UPDATE shared_parkings SET status = 'rented', rented_by = ?, rented_at = ? WHERE id = ?"
  ).run(req.userId, now, req.params.id);

  res.json({ code: 0, message: '租用成功', data: toCamelCase({ id: req.params.id, rented_at: now }) });
});

router.post('/:id/settle', authMiddleware, (req, res) => {
  const db = getDb();
  const parking = db.prepare('SELECT * FROM shared_parkings WHERE id = ? AND owner_id = ?').get(req.params.id, req.userId);
  if (!parking) {
    return res.status(404).json({ code: 404, message: '共享车位不存在' });
  }

  const { amount } = req.body;
  if (!amount || amount <= 0) {
    return res.status(400).json({ code: 400, message: '请输入有效结算金额' });
  }

  const platformFee = Math.round(amount * 0.1 * 100) / 100;
  const netEarnings = Math.round((amount - platformFee) * 100) / 100;

  const updateEarnings = db.prepare('UPDATE shared_parkings SET earnings = earnings + ? WHERE id = ?');
  const addBalance = db.prepare('UPDATE users SET balance = balance + ? WHERE id = ?');

  const transaction = db.transaction(() => {
    updateEarnings.run(netEarnings, req.params.id);
    addBalance.run(netEarnings, req.userId);
  });

  transaction();

  res.json({
    code: 0,
    message: '结算成功',
    data: toCamelCase({
      total_amount: amount,
      platform_fee: platformFee,
      net_earnings: netEarnings,
      fee_rate: '10%',
    }),
  });
});

module.exports = router;
