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

function calculateFee(durationMinutes, price, level) {
  let freeMinutes = 15;
  if (level === 'silver') freeMinutes = 30;
  if (level === 'gold') freeMinutes = 60;

  const effectiveMinutes = Math.max(0, durationMinutes - freeMinutes);
  if (effectiveMinutes <= 0) return 0;

  const hours = Math.ceil(effectiveMinutes / 60);
  let amount = hours * price;

  let discount = 1;
  if (level === 'silver') discount = 0.9;
  if (level === 'gold') discount = 0.8;

  amount = Math.round(amount * discount * 100) / 100;
  return amount;
}

router.post('/entry', authMiddleware, (req, res) => {
  const parking_id = req.body.parkingId || req.body.parking_id;
  const vehicle_id = req.body.vehicleId || req.body.vehicle_id;
  const plate_number = req.body.plateNumber || req.body.plate_number;
  if (!parking_id || !plate_number) {
    return res.status(400).json({ code: 400, message: '请提供停车场和车牌号' });
  }

  const db = getDb();
  const lot = db.prepare('SELECT * FROM parking_lots WHERE id = ?').get(parking_id);
  if (!lot) {
    return res.status(404).json({ code: 404, message: '停车场不存在' });
  }

  const activeSession = db.prepare(
    "SELECT id FROM parking_sessions WHERE user_id = ? AND status = 'active'"
  ).get(req.userId);
  if (activeSession) {
    return res.status(400).json({ code: 400, message: '您有正在进行的停车会话' });
  }

  const now = new Date();
  const session = {
    id: `ps_${uuidv4().substring(0, 8)}`,
    user_id: req.userId,
    parking_id,
    parking_name: lot.name,
    plate_number,
    entry_time: now.toISOString().replace('T', ' ').substring(0, 19),
    status: 'active',
  };

  const insertSession = db.prepare(`
    INSERT INTO parking_sessions (id, user_id, parking_id, parking_name, plate_number, entry_time, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const updateSpots = db.prepare('UPDATE parking_lots SET available_spots = available_spots - 1 WHERE id = ? AND available_spots > 0');

  const transaction = db.transaction(() => {
    insertSession.run(session.id, session.user_id, session.parking_id, session.parking_name, session.plate_number, session.entry_time, session.status);
    updateSpots.run(parking_id);
  });

  transaction();
  res.json({ code: 0, message: '入场成功', data: toCamelCase(session) });
});

router.put('/:id/exit', authMiddleware, (req, res) => {
  const payment_method = req.body.paymentMethod || req.body.payment_method;
  const db = getDb();
  const session = db.prepare('SELECT * FROM parking_sessions WHERE id = ? AND user_id = ?').get(req.params.id, req.userId);
  if (!session) {
    return res.status(404).json({ code: 404, message: '停车会话不存在' });
  }
  if (session.status !== 'active') {
    return res.status(400).json({ code: 400, message: '该会话已结束' });
  }

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
  const lot = db.prepare('SELECT * FROM parking_lots WHERE id = ?').get(session.parking_id);

  const now = new Date();
  const entryTime = new Date(session.entry_time);
  const durationMinutes = Math.ceil((now - entryTime) / 60000);
  const amount = calculateFee(durationMinutes, lot.price, user.level);

  const exitTimeStr = now.toISOString().replace('T', ' ').substring(0, 19);
  const orderId = `ord_${uuidv4().substring(0, 8)}`;

  const updateSession = db.prepare(`
    UPDATE parking_sessions SET exit_time = ?, duration = ?, amount = ?, status = 'completed' WHERE id = ?
  `);
  const updateSpots = db.prepare('UPDATE parking_lots SET available_spots = available_spots + 1 WHERE id = ?');
  const insertOrder = db.prepare(`
    INSERT INTO orders (id, user_id, parking_name, plate_number, entry_time, exit_time, duration, amount, status, type)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'parking')
  `);
  const insertNotification = db.prepare(`
    INSERT INTO notifications (id, user_id, type, title, content, read, created_at)
    VALUES (?, ?, 'exit', '车辆出场', ?, 0, datetime('now', 'localtime'))
  `);

  const transaction = db.transaction(() => {
    updateSession.run(exitTimeStr, durationMinutes, amount, req.params.id);
    updateSpots.run(session.parking_id);
    insertOrder.run(orderId, req.userId, lot.name, session.plate_number, session.entry_time, exitTimeStr, durationMinutes, amount);
    insertNotification.run(`n_${uuidv4().substring(0, 8)}`, req.userId, `您的车辆${session.plate_number}已从${lot.name}出场，停车${durationMinutes}分钟，费用${amount}元`);
  });

  transaction();
  res.json({
    code: 0,
    message: '出场成功',
    data: toCamelCase({
      session_id: req.params.id,
      order_id: orderId,
      exit_time: exitTimeStr,
      duration: durationMinutes,
      amount,
      discount: user.level === 'silver' ? '9折' : user.level === 'gold' ? '8折' : '无折扣',
      free_minutes: user.level === 'gold' ? 60 : user.level === 'silver' ? 30 : 15,
    }),
  });
});

router.get('/', authMiddleware, (req, res) => {
  const db = getDb();
  const sessions = db.prepare(
    'SELECT * FROM parking_sessions WHERE user_id = ? ORDER BY entry_time DESC'
  ).all(req.userId);
  res.json({ code: 0, data: toCamelCase(sessions) });
});

router.get('/current', authMiddleware, (req, res) => {
  const db = getDb();
  const session = db.prepare(
    "SELECT * FROM parking_sessions WHERE user_id = ? AND status = 'active'"
  ).get(req.userId);

  if (!session) {
    return res.json({ code: 0, data: null });
  }

  const lot = db.prepare('SELECT * FROM parking_lots WHERE id = ?').get(session.parking_id);
  const entryTime = new Date(session.entry_time);
  const now = new Date();
  const durationMinutes = Math.ceil((now - entryTime) / 60000);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
  const estimatedFee = calculateFee(durationMinutes, lot.price, user.level);

  res.json({
    code: 0,
    data: toCamelCase({ ...session, duration: durationMinutes, estimated_fee: estimatedFee }),
  });
});

module.exports = router;
