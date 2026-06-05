const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, 'parking.db');

let db;

function getDb() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
  }
  return db;
}

function initDatabase() {
  const db = getDb();

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      balance REAL DEFAULT 0,
      credit_score INTEGER DEFAULT 100,
      level TEXT DEFAULT 'basic',
      total_spent REAL DEFAULT 0,
      total_parking_times INTEGER DEFAULT 0,
      registration_date TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS vehicles (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      plate_number TEXT NOT NULL,
      brand TEXT DEFAULT '',
      model TEXT DEFAULT '',
      color TEXT DEFAULT '',
      is_default INTEGER DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS parking_lots (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      address TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      price REAL NOT NULL,
      price_unit TEXT DEFAULT '元/小时',
      total_spots INTEGER NOT NULL,
      available_spots INTEGER NOT NULL,
      rating REAL DEFAULT 4.5,
      tags TEXT DEFAULT '',
      image TEXT DEFAULT '',
      monthly_price REAL DEFAULT 0,
      quarterly_price REAL DEFAULT 0,
      has_charger INTEGER DEFAULT 0,
      charger_count INTEGER DEFAULT 0,
      available_chargers INTEGER DEFAULT 0,
      open_time TEXT DEFAULT '00:00-24:00'
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      parking_id TEXT NOT NULL,
      parking_name TEXT NOT NULL,
      plate_number TEXT NOT NULL,
      spot_number TEXT NOT NULL,
      book_time TEXT NOT NULL,
      expire_time TEXT NOT NULL,
      status TEXT DEFAULT 'active',
      penalty_amount REAL DEFAULT 0,
      vehicle_id TEXT DEFAULT '',
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS parking_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      parking_id TEXT NOT NULL,
      parking_name TEXT NOT NULL,
      plate_number TEXT NOT NULL,
      entry_time TEXT NOT NULL,
      exit_time TEXT,
      duration INTEGER DEFAULT 0,
      amount REAL DEFAULT 0,
      status TEXT DEFAULT 'active',
      paid_amount REAL DEFAULT 0,
      payment_method TEXT DEFAULT '',
      invoice_id TEXT DEFAULT '',
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      parking_name TEXT NOT NULL,
      plate_number TEXT NOT NULL,
      entry_time TEXT,
      exit_time TEXT,
      duration INTEGER DEFAULT 0,
      amount REAL NOT NULL,
      status TEXT DEFAULT 'pending',
      type TEXT DEFAULT 'parking',
      payment_method TEXT DEFAULT '',
      paid_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS charging_stations (
      id TEXT PRIMARY KEY,
      parking_id TEXT NOT NULL,
      name TEXT NOT NULL,
      type TEXT DEFAULT 'fast',
      power REAL DEFAULT 60,
      price_per_kwh REAL DEFAULT 1.5,
      status TEXT DEFAULT 'available',
      FOREIGN KEY (parking_id) REFERENCES parking_lots(id)
    );

    CREATE TABLE IF NOT EXISTS shared_parkings (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      address TEXT NOT NULL,
      available_time TEXT DEFAULT '',
      price REAL DEFAULT 0,
      status TEXT DEFAULT 'available',
      rented_by TEXT DEFAULT '',
      rented_at TEXT,
      earnings REAL DEFAULT 0,
      description TEXT DEFAULT '',
      FOREIGN KEY (owner_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS violations (
      id TEXT PRIMARY KEY,
      plate_number TEXT NOT NULL,
      violation_type TEXT NOT NULL,
      violation_time TEXT NOT NULL,
      violation_location TEXT NOT NULL,
      fine_amount REAL NOT NULL,
      deduction_points INTEGER DEFAULT 0,
      status TEXT DEFAULT 'unpaid',
      paid_at TEXT,
      user_id TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS monthly_cards (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      parking_id TEXT NOT NULL,
      parking_name TEXT NOT NULL,
      type TEXT DEFAULT 'monthly',
      plate_number TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      price REAL NOT NULL,
      status TEXT DEFAULT 'active',
      used_days INTEGER DEFAULT 0,
      remaining_days INTEGER DEFAULT 30,
      auto_renew INTEGER DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      order_id TEXT NOT NULL,
      amount REAL NOT NULL,
      type TEXT DEFAULT 'electronic',
      title TEXT DEFAULT '',
      tax_number TEXT DEFAULT '',
      email TEXT DEFAULT '',
      status TEXT DEFAULT 'issued',
      issued_at TEXT DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      read INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS payment_records (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      channel TEXT NOT NULL,
      out_trade_no TEXT UNIQUE NOT NULL,
      amount REAL NOT NULL,
      status TEXT DEFAULT 'pending',
      created_at TEXT DEFAULT (datetime('now', 'localtime')),
      paid_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS admin_metrics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      metric_date TEXT NOT NULL UNIQUE,
      total_revenue REAL DEFAULT 0,
      parking_revenue REAL DEFAULT 0,
      charging_revenue REAL DEFAULT 0,
      monthly_card_revenue REAL DEFAULT 0,
      total_sessions INTEGER DEFAULT 0,
      new_users INTEGER DEFAULT 0,
      active_users INTEGER DEFAULT 0,
      total_users INTEGER DEFAULT 0,
      complaints INTEGER DEFAULT 0,
      avg_duration REAL DEFAULT 0,
      avg_parking_duration REAL DEFAULT 0,
      total_orders INTEGER DEFAULT 0,
      occupancy_rate REAL DEFAULT 0,
      yesterday_revenue REAL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime'))
    );
  `);

  seedData(db);
}

function seedData(db) {
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get().count;
  if (userCount > 0) return;

  const insertUser = db.prepare(`
    INSERT INTO users (id, name, phone, password_hash, balance, credit_score, level, total_spent, total_parking_times, registration_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertUser.run('user_001', '智慧停车用户', '13888888888', 'hash_123456', 128.50, 92, 'silver', 3680, 128, '2025-01-15 10:30:00');

  const insertVehicle = db.prepare(`
    INSERT INTO vehicles (id, user_id, plate_number, brand, model, color, is_default)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertVehicle.run('v_001', 'user_001', '京A88888', '宝马', '3系', '白色', 1);
  insertVehicle.run('v_002', 'user_001', '京B66666', '特斯拉', 'Model 3', '黑色', 0);

  const parkingLots = [
    { id: 'pk_001', name: '国贸中心停车场', address: '北京市朝阳区建国门外大街1号', latitude: 39.9087, longitude: 116.4605, price: 10, total_spots: 500, available_spots: 186, rating: 4.8, tags: '商场,地铁', image: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=modern+underground+parking+garage+beijing&image_size=landscape_16_9', monthly_price: 800, has_charger: 1, charger_count: 20, available_chargers: 8, open_time: '06:00-24:00' },
    { id: 'pk_002', name: '中关村科技园停车场', address: '北京市海淀区中关村大街27号', latitude: 39.9836, longitude: 116.3165, price: 8, total_spots: 300, available_spots: 102, rating: 4.5, tags: '科技园,地铁', image: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=tech+park+parking+lot+beijing&image_size=landscape_16_9', monthly_price: 600, has_charger: 1, charger_count: 15, available_chargers: 5, open_time: '00:00-24:00' },
    { id: 'pk_003', name: '望京SOHO停车场', address: '北京市朝阳区望京街10号', latitude: 39.9935, longitude: 116.4748, price: 12, total_spots: 400, available_spots: 225, rating: 4.6, tags: '写字楼,商场', image: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=modern+soho+building+parking+beijing&image_size=landscape_16_9', monthly_price: 900, has_charger: 1, charger_count: 25, available_chargers: 12, open_time: '06:00-24:00' },
    { id: 'pk_004', name: '西单大悦城停车场', address: '北京市西城区西单北大街131号', latitude: 39.9128, longitude: 116.3722, price: 10, total_spots: 350, available_spots: 88, rating: 4.3, tags: '商场,地铁', image: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=shopping+mall+parking+entrance+beijing&image_size=landscape_16_9', monthly_price: 750, has_charger: 0, charger_count: 0, available_chargers: 0, open_time: '07:00-23:00' },
    { id: 'pk_005', name: '三里屯太古里停车场', address: '北京市朝阳区三里屯路19号', latitude: 39.9342, longitude: 116.4539, price: 15, total_spots: 250, available_spots: 63, rating: 4.7, tags: '商圈,餐饮', image: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=taikoo+li+sanlitun+parking+beijing&image_size=landscape_16_9', monthly_price: 1200, has_charger: 1, charger_count: 10, available_chargers: 3, open_time: '10:00-02:00' },
    { id: 'pk_006', name: '五道口停车场', address: '北京市海淀区成府路28号', latitude: 39.9928, longitude: 116.3381, price: 6, total_spots: 200, available_spots: 145, rating: 4.2, tags: '学校,地铁', image: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=university+area+parking+lot+beijing&image_size=landscape_16_9', monthly_price: 400, has_charger: 0, charger_count: 0, available_chargers: 0, open_time: '00:00-24:00' },
    { id: 'pk_007', name: '北京南站停车场', address: '北京市丰台区永外大街车站路12号', latitude: 39.8645, longitude: 116.3786, price: 8, total_spots: 600, available_spots: 312, rating: 4.0, tags: '火车站,地铁', image: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=train+station+parking+lot+beijing&image_size=landscape_16_9', monthly_price: 500, has_charger: 1, charger_count: 30, available_chargers: 15, open_time: '00:00-24:00' },
    { id: 'pk_008', name: '奥林匹克公园停车场', address: '北京市朝阳区国家体育场南路1号', latitude: 39.9930, longitude: 116.3915, price: 6, total_spots: 800, available_spots: 520, rating: 4.4, tags: '公园,体育', image: 'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=olympic+park+parking+area+beijing&image_size=landscape_16_9', monthly_price: 350, has_charger: 1, charger_count: 40, available_chargers: 22, open_time: '06:00-22:00' },
  ];

  const insertParking = db.prepare(`
    INSERT INTO parking_lots (id, name, address, latitude, longitude, price, price_unit, total_spots, available_spots, rating, tags, image, monthly_price, quarterly_price, has_charger, charger_count, available_chargers, open_time)
    VALUES (?, ?, ?, ?, ?, ?, '元/小时', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const p of parkingLots) {
    insertParking.run(p.id, p.name, p.address, p.latitude, p.longitude, p.price, p.total_spots, p.available_spots, p.rating, p.tags, p.image, p.monthly_price, Math.round(p.monthly_price * 2.8), p.has_charger, p.charger_count, p.available_chargers, p.open_time);
  }

  const chargingStations = [
    { id: 'cs_001', parking_id: 'pk_001', name: '国贸快充1号', type: 'fast', power: 120, price: 1.8, status: 'available' },
    { id: 'cs_002', parking_id: 'pk_001', name: '国贸慢充1号', type: 'slow', power: 7, price: 1.2, status: 'available' },
    { id: 'cs_003', parking_id: 'pk_002', name: '中关村快充1号', type: 'fast', power: 120, price: 1.6, status: 'available' },
    { id: 'cs_004', parking_id: 'pk_002', name: '中关村快充2号', type: 'fast', power: 60, price: 1.6, status: 'charging' },
    { id: 'cs_005', parking_id: 'pk_003', name: '望京快充1号', type: 'fast', power: 120, price: 1.8, status: 'available' },
    { id: 'cs_006', parking_id: 'pk_003', name: '望京慢充1号', type: 'slow', power: 7, price: 1.0, status: 'available' },
    { id: 'cs_007', parking_id: 'pk_005', name: '三里屯快充1号', type: 'fast', power: 180, price: 2.0, status: 'available' },
    { id: 'cs_008', parking_id: 'pk_007', name: '南站快充1号', type: 'fast', power: 120, price: 1.5, status: 'available' },
    { id: 'cs_009', parking_id: 'pk_007', name: '南站慢充1号', type: 'slow', power: 7, price: 0.8, status: 'charging' },
    { id: 'cs_010', parking_id: 'pk_008', name: '奥园快充1号', type: 'fast', power: 60, price: 1.5, status: 'available' },
  ];

  const insertCharger = db.prepare(`
    INSERT INTO charging_stations (id, parking_id, name, type, power, price_per_kwh, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  for (const cs of chargingStations) {
    insertCharger.run(cs.id, cs.parking_id, cs.name, cs.type, cs.power, cs.price, cs.status);
  }

  const insertNotification = db.prepare(`
    INSERT INTO notifications (id, user_id, type, title, content, read, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertNotification.run('n_001', 'user_001', 'system', '欢迎使用智慧停车', '感谢您注册智慧停车，祝您停车愉快！', 1, '2025-01-15 10:35:00');
  insertNotification.run('n_002', 'user_001', 'payment', '支付成功', '您在国贸中心停车场的停车费用已支付，金额：35.00元', 1, '2025-06-01 14:20:00');
  insertNotification.run('n_003', 'user_001', 'booking', '预约提醒', '您在望京SOHO的预约车位将在5分钟后过期，请及时入场', 0, '2026-06-04 09:15:00');

  const insertViolation = db.prepare(`
    INSERT INTO violations (id, plate_number, violation_type, violation_time, violation_location, fine_amount, deduction_points, status, user_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertViolation.run('vn_001', '京A88888', '违停', '2026-05-20 15:30:00', '北京市朝阳区三里屯路', 200, 3, 'unpaid', 'user_001');

  const insertShared = db.prepare(`
    INSERT INTO shared_parkings (id, owner_id, address, available_time, price, status, rented_by, rented_at, earnings, description)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertShared.run('sp_001', 'user_001', '北京市朝阳区望京西园四区315楼', '工作日 08:00-18:00', 15, 'available', '', null, 0, '小区地下车位，安全有保障');
  insertShared.run('sp_002', 'user_001', '北京市海淀区中关村南大街5号', '全天', 20, 'rented', 'user_002', '2026-06-01', 600, '靠近地铁站，交通便利');

  console.log('Database seeded successfully');
}

module.exports = { getDb, initDatabase };
