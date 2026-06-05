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

router.post('/', authMiddleware, (req, res) => {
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
  if (lot.available_spots <= 0) {
    return res.status(400).json({ code: 400, message: '该停车场已满' });
  }

  const activeBooking = db.prepare(
    "SELECT id FROM bookings WHERE user_id = ? AND status = 'active'"
  ).get(req.userId);
  if (activeBooking) {
    return res.status(400).json({ code: 400, message: '您已有活跃预约' });
  }

  const now = new Date();
  const expireTime = new Date(now.getTime() + 15 * 60 * 1000);
  const spotNumber = `A${Math.floor(Math.random() * lot.total_spots) + 1}`;

  const booking = {
    id: `bk_${uuidv4().substring(0, 8)}`,
    user_id: req.userId,
    parking_id,
    parking_name: lot.name,
    plate_number,
    spot_number: spotNumber,
    book_time: now.toISOString().replace('T', ' ').substring(0, 19),
    expire_time: expireTime.toISOString().replace('T', ' ').substring(0, 19),
    status: 'active',
    penalty_amount: 0,
    vehicle_id: vehicle_id || '',
  };

  const insertBooking = db.prepare(`
    INSERT INTO bookings (id, user_id, parking_id, parking_name, plate_number, spot_number, book_time, expire_time, status, penalty_amount, vehicle_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const updateSpots = db.prepare('UPDATE parking_lots SET available_spots = available_spots - 1 WHERE id = ?');

  const transaction = db.transaction(() => {
    insertBooking.run(booking.id, booking.user_id, booking.parking_id, booking.parking_name, booking.plate_number, booking.spot_number, booking.book_time, booking.expire_time, booking.status, booking.penalty_amount, booking.vehicle_id);
    updateSpots.run(parking_id);
  });

  transaction();
  res.json({ code: 0, message: '预约成功', data: toCamelCase(booking) });
});

router.get('/', authMiddleware, (req, res) => {
  const db = getDb();
  const bookings = db.prepare(
    'SELECT * FROM bookings WHERE user_id = ? ORDER BY book_time DESC'
  ).all(req.userId);
  res.json({ code: 0, data: toCamelCase(bookings) });
});

router.put('/:id/cancel', authMiddleware, (req, res) => {
  const db = getDb();
  const booking = db.prepare('SELECT * FROM bookings WHERE id = ? AND user_id = ?').get(req.params.id, req.userId);
  if (!booking) {
    return res.status(404).json({ code: 404, message: '预约不存在' });
  }
  if (booking.status !== 'active') {
    return res.status(400).json({ code: 400, message: '该预约已无法取消' });
  }

  const updateBooking = db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?");
  const updateSpots = db.prepare('UPDATE parking_lots SET available_spots = available_spots + 1 WHERE id = ?');

  const transaction = db.transaction(() => {
    updateBooking.run(req.params.id);
    updateSpots.run(booking.parking_id);
  });

  transaction();
  res.json({ code: 0, message: '取消成功' });
});

router.post('/check-expiry', (req, res) => {
  const db = getDb();
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);

  const expiredBookings = db.prepare(
    "SELECT * FROM bookings WHERE status = 'active' AND expire_time < ?"
  ).all(now);

  const updateBooking = db.prepare("UPDATE bookings SET status = 'expired', penalty_amount = 5 WHERE id = ?");
  const updateSpots = db.prepare('UPDATE parking_lots SET available_spots = available_spots + 1 WHERE id = ?');
  const deductBalance = db.prepare('UPDATE users SET balance = balance - 5, credit_score = MAX(credit_score - 2, 0) WHERE id = ?');
  const insertNotification = db.prepare(`
    INSERT INTO notifications (id, user_id, type, title, content, read, created_at)
    VALUES (?, ?, 'penalty', '预约超时处罚', ?, 0, datetime('now', 'localtime'))
  `);

  let processed = 0;
  const transaction = db.transaction(() => {
    for (const b of expiredBookings) {
      updateBooking.run(b.id);
      updateSpots.run(b.parking_id);
      deductBalance.run(b.user_id);
      insertNotification.run(`n_${uuidv4().substring(0, 8)}`, b.user_id, `您在${b.parking_name}的预约已超时，扣除5元违约金，信用分扣2分`);
      processed++;
    }
  });

  transaction();
  res.json({ code: 0, message: `处理了${processed}条过期预约`, data: { processed } });
});

module.exports = router;
