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
  const cards = db.prepare('SELECT * FROM monthly_cards WHERE user_id = ? ORDER BY start_date DESC').all(req.userId);
  res.json({ code: 0, data: toCamelCase(cards) });
});

router.post('/', authMiddleware, (req, res) => {
  const parking_id = req.body.parkingId || req.body.parking_id;
  const vehicle_id = req.body.vehicleId || req.body.vehicle_id;
  const plate_number = req.body.plateNumber || req.body.plate_number;
  const card_type = req.body.type || req.body.cardType || req.body.card_type || 'monthly';
  const auto_renew = req.body.autoRenew || req.body.auto_renew || false;
  if (!parking_id || !plate_number) {
    return res.status(400).json({ code: 400, message: '请提供停车场和车牌号' });
  }

  const db = getDb();
  const lot = db.prepare('SELECT * FROM parking_lots WHERE id = ?').get(parking_id);
  if (!lot) {
    return res.status(404).json({ code: 404, message: '停车场不存在' });
  }

  let price, days;
  switch (card_type) {
    case 'quarterly':
      price = Math.round(lot.monthly_price * 2.8 * 100) / 100;
      days = 90;
      break;
    case 'yearly':
      price = Math.round(lot.monthly_price * 11 * 100) / 100;
      days = 365;
      break;
    default:
      price = lot.monthly_price;
      days = 30;
  }

  const now = new Date();
  const endDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  const startDateStr = now.toISOString().replace('T', ' ').substring(0, 10);
  const endDateStr = endDate.toISOString().replace('T', ' ').substring(0, 10);

  const cardId = `mc_${uuidv4().substring(0, 8)}`;
  const orderId = `ord_${uuidv4().substring(0, 8)}`;

  const insertCard = db.prepare(`
    INSERT INTO monthly_cards (id, user_id, parking_id, parking_name, type, plate_number, start_date, end_date, price, status, used_days, remaining_days, auto_renew)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 0, ?, ?)
  `);
  const insertOrder = db.prepare(`
    INSERT INTO orders (id, user_id, parking_name, plate_number, amount, status, type, payment_method, paid_at)
    VALUES (?, ?, ?, ?, ?, 'pending', 'monthly_card', ?, datetime('now', 'localtime'))
  `);

  const transaction = db.transaction(() => {
    insertCard.run(cardId, req.userId, parking_id, lot.name, card_type, plate_number, startDateStr, endDateStr, price, days, auto_renew ? 1 : 0);
    insertOrder.run(orderId, req.userId, `${lot.name}${card_type === 'monthly' ? '月卡' : card_type === 'quarterly' ? '季卡' : '年卡'}`, plate_number, price, 'balance');
  });

  transaction();

  res.json({
    code: 0,
    message: '购买成功',
    data: toCamelCase({
      card_id: cardId,
      order_id: orderId,
      parking_name: lot.name,
      card_type,
      price,
      start_date: startDateStr,
      end_date: endDateStr,
      days,
    }),
  });
});

router.post('/check-expiry', (req, res) => {
  const db = getDb();

  const threeDaysLater = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)
    .toISOString()
    .replace('T', ' ')
    .substring(0, 10);

  const expiringCards = db.prepare(
    "SELECT * FROM monthly_cards WHERE status = 'active' AND end_date <= ?"
  ).all(threeDaysLater);

  const insertNotification = db.prepare(`
    INSERT INTO notifications (id, user_id, type, title, content, read, created_at)
    VALUES (?, ?, 'monthly_card', '月卡即将到期', ?, 0, datetime('now', 'localtime'))
  `);

  let notified = 0;
  const transaction = db.transaction(() => {
    for (const card of expiringCards) {
      insertNotification.run(
        `n_${uuidv4().substring(0, 8)}`,
        card.user_id,
        `您在${card.parking_name}的${card.type === 'monthly' ? '月卡' : card.type === 'quarterly' ? '季卡' : '年卡'}将于${card.end_date}到期，请及时续费`
      );
      notified++;

      if (card.end_date < new Date().toISOString().replace('T', ' ').substring(0, 10)) {
        db.prepare("UPDATE monthly_cards SET status = 'expired' WHERE id = ?").run(card.id);
      }
    }
  });

  transaction();
  res.json({ code: 0, message: `发送了${notified}条到期提醒`, data: { notified } });
});

module.exports = router;
