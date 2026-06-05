const express = require('express');
const { getDb } = require('../db');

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

router.get('/nearby', (req, res) => {
  const { lat, lng, radius = 5 } = req.query;
  if (!lat || !lng) {
    return res.status(400).json({ code: 400, message: '请提供经纬度' });
  }

  const userLat = parseFloat(lat);
  const userLng = parseFloat(lng);
  const radiusKm = parseFloat(radius);

  const db = getDb();
  const lots = db.prepare('SELECT * FROM parking_lots').all();

  const nearby = lots
    .map((lot) => {
      const dLat = (lot.latitude - userLat) * Math.PI / 180;
      const dLng = (lot.longitude - userLng) * Math.PI / 180;
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(userLat * Math.PI / 180) * Math.cos(lot.latitude * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
      const distance = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return { ...lot, distance: Math.round(distance * 10) / 10 };
    })
    .filter((lot) => lot.distance <= radiusKm)
    .sort((a, b) => a.distance - b.distance);

  res.json({ code: 0, data: toCamelCase(nearby) });
});

router.get('/search', (req, res) => {
  const { keyword, lat, lng } = req.query;
  if (!keyword) {
    return res.status(400).json({ code: 400, message: '请输入搜索关键词' });
  }

  const db = getDb();
  const lots = db.prepare(
    "SELECT * FROM parking_lots WHERE name LIKE ? OR address LIKE ? OR tags LIKE ?"
  ).all(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);

  let result = lots;
  if (lat && lng) {
    const userLat = parseFloat(lat);
    const userLng = parseFloat(lng);
    result = lots
      .map((lot) => {
        const dLat = (lot.latitude - userLat) * Math.PI / 180;
        const dLng = (lot.longitude - userLng) * Math.PI / 180;
        const a =
          Math.sin(dLat / 2) ** 2 +
          Math.cos(userLat * Math.PI / 180) * Math.cos(lot.latitude * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
        const distance = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return { ...lot, distance: Math.round(distance * 10) / 10 };
      })
      .sort((a, b) => a.distance - b.distance);
  }

  res.json({ code: 0, data: toCamelCase(result) });
});

router.get('/:id', (req, res) => {
  const db = getDb();
  const lot = db.prepare('SELECT * FROM parking_lots WHERE id = ?').get(req.params.id);
  if (!lot) {
    return res.status(404).json({ code: 404, message: '停车场不存在' });
  }

  const chargers = db.prepare('SELECT * FROM charging_stations WHERE parking_id = ?').all(req.params.id);
  res.json({ code: 0, data: toCamelCase({ ...lot, chargers }) });
});

module.exports = router;
