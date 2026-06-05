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

function validatePlateNumber(plate) {
  return /^[京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤川青藏琼宁使领][A-Z][A-Z0-9]{5}$/.test(plate);
}

router.get('/', authMiddleware, (req, res) => {
  const db = getDb();
  const vehicles = db.prepare('SELECT * FROM vehicles WHERE user_id = ? ORDER BY is_default DESC').all(req.userId);
  res.json({ code: 0, data: toCamelCase(vehicles) });
});

router.post('/', authMiddleware, (req, res) => {
  const plate_number = req.body.plateNumber || req.body.plate_number;
  const is_default = req.body.isDefault !== undefined ? req.body.isDefault : req.body.is_default;
  const { brand, model, color } = req.body;
  if (!plate_number) {
    return res.status(400).json({ code: 400, message: '请输入车牌号' });
  }

  if (!validatePlateNumber(plate_number)) {
    return res.status(400).json({ code: 400, message: '车牌号格式不正确，请输入如：京A88888' });
  }

  const db = getDb();
  const existing = db.prepare('SELECT id FROM vehicles WHERE plate_number = ?').get(plate_number);
  if (existing) {
    return res.status(409).json({ code: 409, message: '该车牌号已添加' });
  }

  const userVehicles = db.prepare('SELECT COUNT(*) as count FROM vehicles WHERE user_id = ?').get(req.userId).count;
  const isDefault = is_default !== undefined ? (is_default ? 1 : 0) : (userVehicles === 0 ? 1 : 0);

  const vehicleId = `v_${uuidv4().substring(0, 8)}`;
  db.prepare(
    'INSERT INTO vehicles (id, user_id, plate_number, brand, model, color, is_default) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(vehicleId, req.userId, plate_number, brand || '', model || '', color || '', isDefault);

  res.json({
    code: 0,
    message: '添加成功',
    data: toCamelCase({ id: vehicleId, plate_number, brand, model, color, is_default: isDefault }),
  });
});

router.delete('/:id', authMiddleware, (req, res) => {
  const db = getDb();
  const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ? AND user_id = ?').get(req.params.id, req.userId);
  if (!vehicle) {
    return res.status(404).json({ code: 404, message: '车辆不存在' });
  }

  db.prepare('DELETE FROM vehicles WHERE id = ?').run(req.params.id);

  if (vehicle.is_default) {
    const next = db.prepare('SELECT id FROM vehicles WHERE user_id = ? LIMIT 1').get(req.userId);
    if (next) {
      db.prepare('UPDATE vehicles SET is_default = 1 WHERE id = ?').run(next.id);
    }
  }

  res.json({ code: 0, message: '删除成功' });
});

router.put('/:id/default', authMiddleware, (req, res) => {
  const db = getDb();
  const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ? AND user_id = ?').get(req.params.id, req.userId);
  if (!vehicle) {
    return res.status(404).json({ code: 404, message: '车辆不存在' });
  }

  const transaction = db.transaction(() => {
    db.prepare('UPDATE vehicles SET is_default = 0 WHERE user_id = ?').run(req.userId);
    db.prepare('UPDATE vehicles SET is_default = 1 WHERE id = ?').run(req.params.id);
  });

  transaction();
  res.json({ code: 0, message: '设置成功' });
});

module.exports = router;
