const { getDb } = require('./db');

const db = getDb();
const today = new Date().toISOString().split('T')[0];

const totalRevenue = db.prepare(`
  SELECT COALESCE(SUM(amount), 0) as total FROM orders 
  WHERE status = 'paid' AND DATE(created_at) = ?
`).get(today).total;

console.log('Total revenue:', totalRevenue);

const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
const yesterdayRevenue = db.prepare(`
  SELECT COALESCE(SUM(amount), 0) as total FROM orders 
  WHERE status = 'paid' AND DATE(created_at) = ?
`).get(yesterday).total;

console.log('Yesterday revenue:', yesterdayRevenue);

const totalParkingSpots = db.prepare('SELECT COALESCE(SUM(total_spots), 0) as total FROM parking_lots').get().total;
const occupiedSpots = db.prepare(`
  SELECT COUNT(*) as total FROM sessions WHERE status = 'active'
`).get().total;
const occupancyRate = totalParkingSpots > 0 ? Math.round((occupiedSpots / totalParkingSpots) * 10000) / 100 : 0;

console.log('Occupancy rate:', occupancyRate);

const totalUsers = db.prepare('SELECT COUNT(*) as total FROM users').get().total;
const activeUsersToday = db.prepare(`
  SELECT COUNT(DISTINCT user_id) as total FROM sessions 
  WHERE DATE(start_time) = ?
`).get(today).total;

console.log('Active users:', activeUsersToday);

const newUsersToday = db.prepare(`
  SELECT COUNT(*) as total FROM users WHERE DATE(created_at) = ?
`).get(today).total;

console.log('New users:', newUsersToday);

const totalOrdersToday = db.prepare(`
  SELECT COUNT(*) as total FROM orders WHERE DATE(created_at) = ?
`).get(today).total;

console.log('Total orders:', totalOrdersToday);

const avgParkingDuration = db.prepare(`
  SELECT COALESCE(AVG(JULIANDAY(end_time) - JULIANDAY(start_time)) * 24 * 60, 0) as avg_min 
  FROM sessions WHERE status = 'completed' AND DATE(start_time) = ?
`).get(today).avg_min;

console.log('Avg duration:', avgParkingDuration);

const existing = db.prepare('SELECT id FROM admin_metrics WHERE metric_date = ?').get(today);
console.log('Existing:', existing);

if (existing) {
  console.log('Running UPDATE...');
  try {
    db.prepare(`
      UPDATE admin_metrics SET 
        total_revenue = ?, occupancy_rate = ?, active_users = ?, 
        new_users = ?, total_orders = ?, avg_parking_duration = ?,
        yesterday_revenue = ?, total_users = ?, updated_at = datetime('now','localtime')
      WHERE metric_date = ?
    `).run(totalRevenue, occupancyRate, activeUsersToday, newUsersToday,
           totalOrdersToday, Math.round(avgParkingDuration),
           yesterdayRevenue, totalUsers, today);
    console.log('UPDATE succeeded');
  } catch (e) {
    console.log('UPDATE error:', e.message);
  }
} else {
  console.log('Running INSERT...');
  try {
    db.prepare(`
      INSERT INTO admin_metrics 
      (metric_date, total_revenue, occupancy_rate, active_users, new_users, 
       total_orders, avg_parking_duration, yesterday_revenue, total_users, 
       created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now','localtime'), datetime('now','localtime'))
    `).run(today, totalRevenue, occupancyRate, activeUsersToday, newUsersToday,
           totalOrdersToday, Math.round(avgParkingDuration), yesterdayRevenue, totalUsers);
    console.log('INSERT succeeded');
  } catch (e) {
    console.log('INSERT error:', e.message);
  }
}
