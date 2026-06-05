const express = require('express');
const cors = require('cors');
const { initDatabase, getDb } = require('./db');

const authRoutes = require('./routes/auth');
const parkingRoutes = require('./routes/parking');
const bookingRoutes = require('./routes/booking');
const sessionRoutes = require('./routes/session');
const paymentRoutes = require('./routes/payment');
const orderRoutes = require('./routes/order');
const vehicleRoutes = require('./routes/vehicle');
const chargingRoutes = require('./routes/charging');
const sharedRoutes = require('./routes/shared');
const violationRoutes = require('./routes/violation');
const monthlyRoutes = require('./routes/monthly');
const invoiceRoutes = require('./routes/invoice');
const adminRoutes = require('./routes/admin');
const notificationRoutes = require('./routes/notification');

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

initDatabase();

app.use('/api/auth', authRoutes);
app.use('/api/parking', parkingRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/payment', paymentRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/charging', chargingRoutes);
app.use('/api/shared', sharedRoutes);
app.use('/api/violations', violationRoutes);
app.use('/api/monthly-cards', monthlyRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);

app.get('/api/health', (req, res) => {
  res.json({ code: 0, message: 'ok', timestamp: new Date().toISOString() });
});

async function recordAdminMetric() {
  try {
    const db = getDb();
    const today = new Date().toISOString().split('T')[0];

    const totalRevenue = db.prepare(`
      SELECT COALESCE(SUM(amount), 0) as total FROM orders 
      WHERE status = 'paid' AND DATE(paid_at) = ?
    `).get(today).total;

    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    const yesterdayRevenue = db.prepare(`
      SELECT COALESCE(SUM(amount), 0) as total FROM orders 
      WHERE status = 'paid' AND DATE(paid_at) = ?
    `).get(yesterday).total;

    const totalParkingSpots = db.prepare('SELECT COALESCE(SUM(total_spots), 0) as total FROM parking_lots').get().total;
    const occupiedSpots = db.prepare(`
      SELECT COUNT(*) as total FROM parking_sessions WHERE status = 'active'
    `).get().total;
    const occupancyRate = totalParkingSpots > 0 ? Math.round((occupiedSpots / totalParkingSpots) * 10000) / 100 : 0;

    const totalUsers = db.prepare('SELECT COUNT(*) as total FROM users').get().total;
    const activeUsersToday = db.prepare(`
      SELECT COUNT(DISTINCT user_id) as total FROM parking_sessions 
      WHERE DATE(entry_time) = ?
    `).get(today).total;

    const newUsersToday = db.prepare(`
      SELECT COUNT(*) as total FROM users WHERE DATE(registration_date) = ?
    `).get(today).total;

    const totalOrdersToday = db.prepare(`
      SELECT COUNT(*) as total FROM orders WHERE DATE(paid_at) = ? AND status = 'paid'
    `).get(today).total;

    const avgParkingDuration = db.prepare(`
      SELECT COALESCE(AVG(duration), 0) as avg_min 
      FROM parking_sessions WHERE status = 'completed' AND DATE(entry_time) = ?
    `).get(today).avg_min;

    const existing = db.prepare('SELECT id FROM admin_metrics WHERE metric_date = ?').get(today);
    if (existing) {
      db.prepare(`
        UPDATE admin_metrics SET 
          total_revenue = ?, occupancy_rate = ?, active_users = ?, 
          new_users = ?, total_orders = ?, avg_parking_duration = ?,
          yesterday_revenue = ?, total_users = ?, updated_at = datetime('now','localtime')
        WHERE metric_date = ?
      `).run(totalRevenue, occupancyRate, activeUsersToday, newUsersToday, 
             totalOrdersToday, Math.round(avgParkingDuration), 
             yesterdayRevenue, totalUsers, today);
    } else {
      db.prepare(`
        INSERT INTO admin_metrics 
        (metric_date, total_revenue, occupancy_rate, active_users, new_users, 
         total_orders, avg_parking_duration, yesterday_revenue, total_users, 
         created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now','localtime'), datetime('now','localtime'))
      `).run(today, totalRevenue, occupancyRate, activeUsersToday, newUsersToday,
             totalOrdersToday, Math.round(avgParkingDuration), yesterdayRevenue, totalUsers);
    }
    console.log(`[Admin Metrics] Recorded metrics for ${today}`);
  } catch (e) {
    console.error('[Admin Metrics] Failed to record:', e.message);
  }
}

function seedHistoricalMetrics() {
  try {
    const db = getDb();
    const count = db.prepare('SELECT COUNT(*) as total FROM admin_metrics').get().total;
    if (count > 0) {
      console.log('[Admin Metrics] Historical data already exists, skipping seed');
      return;
    }

    const baseRevenue = [1200, 1450, 1380, 1620, 1890, 2100, 1950];
    const baseOccupancy = [45, 48, 52, 55, 62, 68, 60];
    const baseUsers = [15, 18, 20, 22, 28, 35, 30];
    const baseNewUsers = [3, 5, 4, 6, 8, 10, 7];
    const baseOrders = [25, 30, 28, 35, 42, 48, 40];
    const baseDuration = [45, 48, 52, 55, 60, 65, 58];

    const insertStmt = db.prepare(`
      INSERT INTO admin_metrics 
      (metric_date, total_revenue, occupancy_rate, active_users, new_users, 
       total_orders, avg_parking_duration, yesterday_revenue, total_users, 
       created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now','localtime'), datetime('now','localtime'))
    `);

    const transaction = db.transaction(() => {
      for (let i = 6; i >= 0; i--) {
        const date = new Date(Date.now() - i * 86400000).toISOString().split('T')[0];
        const revenue = baseRevenue[6 - i] + Math.floor(Math.random() * 200) - 100;
        const yesterdayRev = i > 0 ? baseRevenue[7 - i] + Math.floor(Math.random() * 200) - 100 : 0;
        
        insertStmt.run(
          date,
          revenue,
          baseOccupancy[6 - i] + Math.floor(Math.random() * 10) - 5,
          baseUsers[6 - i] + Math.floor(Math.random() * 5) - 2,
          baseNewUsers[6 - i] + Math.floor(Math.random() * 3) - 1,
          baseOrders[6 - i] + Math.floor(Math.random() * 8) - 4,
          baseDuration[6 - i] + Math.floor(Math.random() * 10) - 5,
          yesterdayRev,
          150 + Math.floor(Math.random() * 20)
        );
      }
    });

    transaction();
    console.log('[Admin Metrics] Seeded 7 days of historical data');
  } catch (e) {
    console.error('[Admin Metrics] Failed to seed:', e.message);
  }
}

seedHistoricalMetrics();
recordAdminMetric();

setInterval(recordAdminMetric, 60 * 60 * 1000);

setInterval(() => {
  try {
    const db = getDb();
    const lots = db.prepare('SELECT id, available_spots, total_spots FROM parking_lots').all();
    const updateStmt = db.prepare('UPDATE parking_lots SET available_spots = ? WHERE id = ?');

    const transaction = db.transaction(() => {
      for (const lot of lots) {
        const change = Math.floor(Math.random() * 7) - 3;
        let newAvailable = lot.available_spots + change;
        newAvailable = Math.max(0, Math.min(newAvailable, lot.total_spots));
        updateStmt.run(newAvailable, lot.id);
      }
    });

    transaction();
  } catch (e) {
    console.error('Failed to update parking spots:', e.message);
  }
}, 30000);

setInterval(() => {
  try {
    const db = getDb();
    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const expired = db.prepare("SELECT id FROM bookings WHERE status = 'active' AND expire_time < ?").all(now);

    if (expired.length > 0) {
      const { v4: uuidv4 } = require('uuid');
      const updateBooking = db.prepare("UPDATE bookings SET status = 'expired', penalty_amount = 5 WHERE id = ?");
      const updateSpots = db.prepare('UPDATE parking_lots SET available_spots = available_spots + 1 WHERE id = (SELECT parking_id FROM bookings WHERE id = ?)');
      const deductBalance = db.prepare('UPDATE users SET balance = balance - 5, credit_score = MAX(credit_score - 2, 0) WHERE id = (SELECT user_id FROM bookings WHERE id = ?)');
      const insertNotification = db.prepare(`
        INSERT INTO notifications (id, user_id, type, title, content, read, created_at)
        VALUES (?, (SELECT user_id FROM bookings WHERE id = ?), 'penalty', '预约超时处罚', ?, 0, datetime('now', 'localtime'))
      `);

      const transaction = db.transaction(() => {
        for (const b of expired) {
          updateBooking.run(b.id);
          updateSpots.run(b.id);
          deductBalance.run(b.id);
          const booking = db.prepare('SELECT parking_name FROM bookings WHERE id = ?').get(b.id);
          insertNotification.run(`n_${uuidv4().substring(0, 8)}`, b.id, `您在${booking.parking_name}的预约已超时，扣除5元违约金`);
        }
      });

      transaction();
      console.log(`[Booking Expiry] Processed ${expired.length} expired bookings`);
    }
  } catch (e) {
    console.error('Booking expiry check failed:', e.message);
  }
}, 60000);

app.listen(PORT, () => {
  console.log(`Smart Parking Server running on http://localhost:${PORT}`);
  console.log(`API base URL: http://localhost:${PORT}/api`);
  console.log(`Health check: http://localhost:${PORT}/api/health`);
});
