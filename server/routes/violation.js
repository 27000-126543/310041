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
  const plateNumber = req.query.plateNumber || req.query.plate_number;
  const db = getDb();

  let violations;
  if (plateNumber) {
    violations = db.prepare('SELECT * FROM violations WHERE plate_number = ? ORDER BY violation_time DESC').all(plateNumber);
  } else {
    violations = db.prepare('SELECT * FROM violations WHERE user_id = ? ORDER BY violation_time DESC').all(req.userId);
  }

  res.json({ code: 0, data: toCamelCase(violations) });
});

router.post('/:id/pay', authMiddleware, (req, res) => {
  const db = getDb();
  const violation = db.prepare('SELECT * FROM violations WHERE id = ?').get(req.params.id);
  if (!violation) {
    return res.status(404).json({ code: 404, message: '违章记录不存在' });
  }
  if (violation.status === 'paid') {
    return res.status(400).json({ code: 400, message: '该违章已缴纳' });
  }

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
  if (user.balance < violation.fine_amount) {
    return res.status(400).json({ code: 400, message: '余额不足，请先充值' });
  }

  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const updateViolation = db.prepare("UPDATE violations SET status = 'paid', paid_at = ?, user_id = ? WHERE id = ?");
  const deductBalance = db.prepare('UPDATE users SET balance = balance - ?, credit_score = MAX(credit_score - 5, 0) WHERE id = ?');
  const insertNotification = db.prepare(`
    INSERT INTO notifications (id, user_id, type, title, content, read, created_at)
    VALUES (?, ?, 'violation', '违章缴费成功', ?, 0, datetime('now', 'localtime'))
  `);

  const transaction = db.transaction(() => {
    updateViolation.run(now, req.userId, req.params.id);
    deductBalance.run(violation.fine_amount, req.userId);
    insertNotification.run(`n_${uuidv4().substring(0, 8)}`, req.userId, `您已缴纳${violation.plate_number}的${violation.violation_type}罚款${violation.fine_amount}元，扣5信用分`);
  });

  transaction();

  const updatedUser = db.prepare('SELECT balance, credit_score FROM users WHERE id = ?').get(req.userId);
  res.json({
    code: 0,
    message: '缴费成功',
    data: toCamelCase({
      fine_amount: violation.fine_amount,
      balance: updatedUser.balance,
      credit_score: updatedUser.credit_score,
    }),
  });
});

module.exports = router;
