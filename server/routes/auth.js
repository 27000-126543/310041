const express = require('express');
const { getDb } = require('../db');
const { v4: uuidv4 } = require('uuid');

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

router.post('/login', (req, res) => {
  const { phone, password } = req.body;
  if (!phone || !password) {
    return res.status(400).json({ code: 400, message: '请输入手机号和密码' });
  }

  const db = getDb();
  const user = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone);
  if (!user) {
    return res.status(404).json({ code: 404, message: '用户不存在' });
  }

  if (user.password_hash !== `hash_${password}`) {
    return res.status(401).json({ code: 401, message: '密码错误' });
  }

  const token = user.id;
  res.json({
    code: 0,
    message: '登录成功',
    data: {
      token,
      user: toCamelCase({
        id: user.id,
        name: user.name,
        phone: user.phone,
        balance: user.balance,
        credit_score: user.credit_score,
        level: user.level,
        total_spent: user.total_spent,
        total_parking_times: user.total_parking_times,
      }),
    },
  });
});

router.post('/register', (req, res) => {
  const { name, phone, password } = req.body;
  if (!phone || !password) {
    return res.status(400).json({ code: 400, message: '请输入手机号和密码' });
  }

  const db = getDb();
  const existing = db.prepare('SELECT id FROM users WHERE phone = ?').get(phone);
  if (existing) {
    return res.status(409).json({ code: 409, message: '该手机号已注册' });
  }

  const userId = `user_${uuidv4().substring(0, 8)}`;
  db.prepare(
    'INSERT INTO users (id, name, phone, password_hash, balance, credit_score, level) VALUES (?, ?, ?, ?, 0, 100, ?)'
  ).run(userId, name || '新用户', phone, `hash_${password}`, 'basic');

  const token = userId;
  res.json({
    code: 0,
    message: '注册成功',
    data: {
      token,
      user: toCamelCase({ id: userId, name: name || '新用户', phone, balance: 0, credit_score: 100, level: 'basic' }),
    },
  });
});

router.get('/profile', (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ code: 401, message: '未登录' });
  }

  const userId = authHeader.substring(7);
  const db = getDb();
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!user) {
    return res.status(404).json({ code: 404, message: '用户不存在' });
  }

  res.json({
    code: 0,
    data: toCamelCase({
      id: user.id,
      name: user.name,
      phone: user.phone,
      balance: user.balance,
      credit_score: user.credit_score,
      level: user.level,
      total_spent: user.total_spent,
      total_parking_times: user.total_parking_times,
      registration_date: user.registration_date,
    }),
  });
});

module.exports = router;
