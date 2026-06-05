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

router.get('/stations', (req, res) => {
  const parkingId = req.query.parkingId || req.query.parking_id;
  const db = getDb();

  let stations;
  if (parkingId) {
    stations = db.prepare('SELECT * FROM charging_stations WHERE parking_id = ?').all(parkingId);
  } else {
    stations = db.prepare('SELECT * FROM charging_stations').all();
  }

  res.json({ code: 0, data: toCamelCase(stations) });
});

router.post('/start', authMiddleware, (req, res) => {
  const station_id = req.body.stationId || req.body.station_id;
  const plate_number = req.body.plateNumber || req.body.plate_number;
  if (!station_id || !plate_number) {
    return res.status(400).json({ code: 400, message: '请提供充电桩和车牌号' });
  }

  const db = getDb();
  const station = db.prepare('SELECT * FROM charging_stations WHERE id = ?').get(station_id);
  if (!station) {
    return res.status(404).json({ code: 404, message: '充电桩不存在' });
  }
  if (station.status !== 'available') {
    return res.status(400).json({ code: 400, message: '该充电桩正在使用中' });
  }

  db.prepare("UPDATE charging_stations SET status = 'charging' WHERE id = ?").run(station_id);

  const parking = db.prepare('SELECT name FROM parking_lots WHERE id = ?').get(station.parking_id);

  res.json({
    code: 0,
    message: '充电已开始',
    data: toCamelCase({
      session_id: `chg_${uuidv4().substring(0, 8)}`,
      station_id,
      station_name: station.name,
      parking_name: parking?.name || '',
      plate_number,
      type: station.type,
      power: station.power,
      price_per_kwh: station.price_per_kwh,
      start_time: new Date().toISOString().replace('T', ' ').substring(0, 19),
    }),
  });
});

router.put('/end', authMiddleware, (req, res) => {
  const station_id = req.body.stationId || req.body.station_id;
  const kwh_used = req.body.kwhUsed || req.body.kwh_used;
  const session_id = req.body.sessionId || req.body.session_id;
  const plate_number = req.body.plateNumber || req.body.plate_number;
  if (!station_id || !kwh_used) {
    return res.status(400).json({ code: 400, message: '请提供充电桩和用电量' });
  }

  const db = getDb();
  const station = db.prepare('SELECT * FROM charging_stations WHERE id = ?').get(station_id);
  if (!station) {
    return res.status(404).json({ code: 404, message: '充电桩不存在' });
  }

  const amount = Math.round(kwh_used * station.price_per_kwh * 100) / 100;
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const orderId = `ord_${uuidv4().substring(0, 8)}`;
  const parking = db.prepare('SELECT name FROM parking_lots WHERE id = ?').get(station.parking_id);

  const updateStation = db.prepare("UPDATE charging_stations SET status = 'available' WHERE id = ?");
  const insertOrder = db.prepare(`
    INSERT INTO orders (id, user_id, parking_name, plate_number, entry_time, exit_time, duration, amount, status, type)
    VALUES (?, ?, ?, ?, ?, ?, 0, ?, 'pending', 'charging')
  `);

  const transaction = db.transaction(() => {
    updateStation.run(station_id);
    insertOrder.run(orderId, req.userId, parking?.name || '', plate_number || '', now, now, amount);
  });

  transaction();

  res.json({
    code: 0,
    message: '充电已结束',
    data: toCamelCase({
      order_id: orderId,
      station_id,
      kwh_used,
      price_per_kwh: station.price_per_kwh,
      amount,
      end_time: now,
    }),
  });
});

module.exports = router;
