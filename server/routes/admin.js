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

router.get('/dashboard', (req, res) => {
  const area = req.query.area || 'all';
  const timeRange = req.query.timeRange || req.query.time_range || 'today';
  const db = getDb();

  const lots = db.prepare('SELECT * FROM parking_lots').all();
  const totalSpots = lots.reduce((s, l) => s + l.total_spots, 0);
  const availableSpots = lots.reduce((s, l) => s + l.available_spots, 0);
  const occupiedSpots = totalSpots - availableSpots;
  const occupancyRate = totalSpots > 0 ? Math.round((occupiedSpots / totalSpots) * 1000) / 10 : 0;

  const todayOrders = db.prepare("SELECT * FROM orders WHERE date(paid_at) = date('now', 'localtime') AND status = 'paid'").all();
  const todayRevenue = todayOrders.reduce((s, o) => s + o.amount, 0);

  const yesterdayOrders = db.prepare("SELECT * FROM orders WHERE date(paid_at) = date('now', 'localtime', '-1 day') AND status = 'paid'").all();
  const yesterdayRevenue = yesterdayOrders.reduce((s, o) => s + o.amount, 0);

  const thisMonthOrders = db.prepare("SELECT * FROM orders WHERE strftime('%Y-%m', paid_at) = strftime('%Y-%m', 'now', 'localtime') AND status = 'paid'").all();
  const monthlyRevenue = thisMonthOrders.reduce((s, o) => s + o.amount, 0);
  const monthlyTarget = 500000;
  const monthlyProgress = monthlyTarget > 0 ? Math.round((monthlyRevenue / monthlyTarget) * 1000) / 10 : 0;

  const activeSessions = db.prepare("SELECT COUNT(*) as count FROM parking_sessions WHERE status = 'active'").get().count;
  const todaySessions = db.prepare("SELECT * FROM parking_sessions WHERE date(entry_time) = date('now', 'localtime')").all();
  const turnoverRate = totalSpots > 0 ? Math.round((todaySessions.length / totalSpots) * 1000) / 10 : 0;

  const avgDuration = todaySessions.length > 0
    ? Math.round(todaySessions.reduce((s, sess) => s + (sess.duration || 0), 0) / todaySessions.length)
    : 0;

  const chargerTotal = lots.reduce((s, l) => s + l.charger_count, 0);
  const chargerAvailable = lots.reduce((s, l) => s + l.available_chargers, 0);
  const chargerUsageRate = chargerTotal > 0 ? Math.round(((chargerTotal - chargerAvailable) / chargerTotal) * 1000) / 10 : 0;

  const activeMembers = db.prepare("SELECT COUNT(*) as count FROM users WHERE level IN ('silver', 'gold')").get().count;

  const sharedTransactions = db.prepare("SELECT COUNT(*) as count FROM shared_parkings WHERE status = 'rented'").get().count;
  const sharedEarnings = db.prepare("SELECT COALESCE(SUM(earnings), 0) as total FROM shared_parkings").get().total;

  const totalUsers = db.prepare('SELECT COUNT(*) as count FROM users').get().count;
  const newUsersToday = db.prepare("SELECT COUNT(*) as count FROM users WHERE date(registration_date) = date('now', 'localtime')").get().count;

  const allOrders = db.prepare("SELECT * FROM orders WHERE status = 'paid'").all();
  const totalRevenue = allOrders.reduce((s, o) => s + o.amount, 0);
  const totalOrders = allOrders.length;

  const revenueGrowth = yesterdayRevenue > 0
    ? Math.round(((todayRevenue - yesterdayRevenue) / yesterdayRevenue) * 1000) / 10
    : 0;

  const dbComplaints = db.prepare("SELECT COUNT(*) as count FROM admin_metrics WHERE metric_date = date('now', 'localtime')").get().count;

  res.json({
    code: 0,
    data: toCamelCase({
      occupancy_rate: occupancyRate,
      total_spots: totalSpots,
      occupied_spots: occupiedSpots,
      available_spots: availableSpots,
      revenue: {
        today: Math.round(todayRevenue * 100) / 100,
        yesterday: Math.round(yesterdayRevenue * 100) / 100,
        monthly: Math.round(monthlyRevenue * 100) / 100,
        total: Math.round(totalRevenue * 100) / 100,
        monthly_target: monthlyTarget,
        monthly_progress: monthlyProgress,
        growth: revenueGrowth,
      },
      turnover_rate: turnoverRate,
      avg_duration: avgDuration,
      charger_usage_rate: chargerUsageRate,
      charger_total: chargerTotal,
      charger_in_use: chargerTotal - chargerAvailable,
      today_orders: todayOrders.length,
      total_orders: totalOrders,
      active_members: activeMembers,
      total_users: totalUsers,
      new_users_today: newUsersToday,
      active_sessions: activeSessions,
      shared_transactions: sharedTransactions,
      shared_earnings: sharedEarnings,
      area,
      time_range: timeRange,
    }),
  });
});

router.get('/predictions', (req, res) => {
  const db = getDb();
  const lots = db.prepare('SELECT * FROM parking_lots').all();

  const now = new Date();
  const hour = now.getHours();
  let timeMultiplier = 1;
  if (hour >= 8 && hour <= 10) timeMultiplier = 1.3;
  else if (hour >= 11 && hour <= 14) timeMultiplier = 1.1;
  else if (hour >= 17 && hour <= 20) timeMultiplier = 1.4;
  else if (hour >= 22 || hour <= 5) timeMultiplier = 0.6;

  const predictions = lots.map((lot) => {
    const baseOccupancy = lot.total_spots > 0 ? (lot.total_spots - lot.available_spots) / lot.total_spots : 0;
    const predictedOccupancy = Math.min(baseOccupancy * timeMultiplier, 1);
    let demandLevel = 'low';
    let priceMultiplier = 1;

    if (predictedOccupancy > 0.85) {
      demandLevel = 'high';
      priceMultiplier = 1.2;
    } else if (predictedOccupancy > 0.6) {
      demandLevel = 'medium';
      priceMultiplier = 1.0;
    } else {
      demandLevel = 'low';
      priceMultiplier = 0.8;
    }

    return {
      parking_id: lot.id,
      parking_name: lot.name,
      current_occupancy: Math.round(baseOccupancy * 1000) / 10,
      predicted_occupancy: Math.round(predictedOccupancy * 1000) / 10,
      demand_level: demandLevel,
      suggested_price: Math.round(lot.price * priceMultiplier * 10) / 10,
      original_price: lot.price,
      price_multiplier: priceMultiplier,
      time_factor: timeMultiplier,
    };
  });

  res.json({
    code: 0,
    data: toCamelCase({
      predictions,
      current_hour: hour,
      time_period: hour < 6 ? '凌晨' : hour < 11 ? '早高峰' : hour < 14 ? '午间' : hour < 17 ? '下午' : hour < 21 ? '晚高峰' : '夜间',
      summary: {
        high_demand: predictions.filter((p) => p.demand_level === 'high').length,
        medium_demand: predictions.filter((p) => p.demand_level === 'medium').length,
        low_demand: predictions.filter((p) => p.demand_level === 'low').length,
      },
    }),
  });
});

router.get('/report', (req, res) => {
  const month = req.query.month || new Date().toISOString().substring(0, 7);
  const db = getDb();

  const orders = db.prepare("SELECT * FROM orders WHERE strftime('%Y-%m', paid_at) = ? AND status = 'paid'").all(month);
  const parkingRevenue = orders.filter((o) => o.type === 'parking').reduce((s, o) => s + o.amount, 0);
  const chargingRevenue = orders.filter((o) => o.type === 'charging').reduce((s, o) => s + o.amount, 0);
  const monthlyCardRevenue = orders.filter((o) => o.type === 'monthly_card').reduce((s, o) => s + o.amount, 0);

  const activeMembers = db.prepare("SELECT COUNT(*) as count FROM users WHERE level IN ('silver', 'gold')").get().count;
  const totalUsers = db.prepare('SELECT COUNT(*) as count FROM users').get().count;

  const sharedTotal = db.prepare("SELECT COUNT(*) as count FROM shared_parkings WHERE status = 'rented'").get().count;
  const sharedEarnings = db.prepare("SELECT COALESCE(SUM(earnings), 0) as total FROM shared_parkings").get().total;

  const chargerUsage = db.prepare("SELECT COUNT(*) as count FROM charging_stations WHERE status = 'charging'").get().count;
  const chargerTotal = db.prepare('SELECT COUNT(*) as count FROM charging_stations').get().count;

  const avgSpent = totalUsers > 0
    ? Math.round(orders.reduce((s, o) => s + o.amount, 0) / Math.max(orders.length, 1) * 100) / 100
    : 0;

  const report = `【${month}月度运营报告】

一、停车场营收
  总营收: ${Math.round((parkingRevenue + chargingRevenue + monthlyCardRevenue) * 100) / 100}元
  - 停车费收入: ${Math.round(parkingRevenue * 100) / 100}元
  - 充电服务收入: ${Math.round(chargingRevenue * 100) / 100}元
  - 月卡收入: ${Math.round(monthlyCardRevenue * 100) / 100}元

二、会员活跃度
  活跃会员: ${activeMembers}人 (占${totalUsers > 0 ? Math.round((activeMembers / totalUsers) * 100) : 0}%)
  总注册用户: ${totalUsers}人

三、共享停车交易
  成功交易: ${sharedTotal}笔
  总收益: ${sharedEarnings}元

四、充电桩使用
  在用充电桩: ${chargerUsage}/${chargerTotal}
  使用率: ${chargerTotal > 0 ? Math.round((chargerUsage / chargerTotal) * 1000) / 10 : 0}%
  
五、客单价
  平均客单价: ${avgSpent}元`;

  res.json({
    code: 0,
    data: toCamelCase({
      month,
      parking_revenue: Math.round(parkingRevenue * 100) / 100,
      charging_revenue: Math.round(chargingRevenue * 100) / 100,
      monthly_card_revenue: Math.round(monthlyCardRevenue * 100) / 100,
      total_revenue: Math.round((parkingRevenue + chargingRevenue + monthlyCardRevenue) * 100) / 100,
      total_orders: orders.length,
      avg_order_amount: avgSpent,
      active_members: activeMembers,
      total_users: totalUsers,
      shared_transactions: sharedTotal,
      shared_earnings: sharedEarnings,
      charger_usage_rate: chargerTotal > 0 ? Math.round((chargerUsage / chargerTotal) * 1000) / 10 : 0,
      report_text: report,
    }),
  });
});

router.get('/trends', (req, res) => {
  const days = parseInt(req.query.days) || 7;
  const db = getDb();
  const trends = [];

  for (let i = days - 1; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const dateStr = date.toISOString().split('T')[0];

    const dayOrders = db.prepare("SELECT * FROM orders WHERE date(paid_at) = ? AND status = 'paid'").all(dateStr);
    const daySessions = db.prepare("SELECT * FROM parking_sessions WHERE date(entry_time) = ?").all(dateStr);

    trends.push({
      date: dateStr,
      revenue: Math.round(dayOrders.reduce((s, o) => s + o.amount, 0) * 100) / 100,
      order_count: dayOrders.length,
      session_count: daySessions.length,
      avg_duration: daySessions.length > 0
        ? Math.round(daySessions.reduce((s, sess) => s + (sess.duration || 0), 0) / daySessions.length)
        : 0,
    });
  }

  const lots = db.prepare('SELECT * FROM parking_lots').all();
  const hourlyDistribution = [];
  for (let h = 0; h < 24; h++) {
    const sessions = db.prepare("SELECT COUNT(*) as count FROM parking_sessions WHERE strftime('%H', entry_time) = ?").get(String(h).padStart(2, '0')).count;
    hourlyDistribution.push({ hour: h, count: sessions });
  }

  res.json({
    code: 0,
    data: toCamelCase({
      daily_trends: trends,
      hourly_distribution: hourlyDistribution,
      parking_lot_stats: lots.map(l => ({
        id: l.id,
        name: l.name,
        total_spots: l.total_spots,
        available_spots: l.available_spots,
        occupancy_rate: l.total_spots > 0 ? Math.round(((l.total_spots - l.available_spots) / l.total_spots) * 1000) / 10 : 0,
        price: l.price,
        revenue_estimate: Math.round(l.price * (l.total_spots - l.available_spots) * 8 * 100) / 100,
      })),
    }),
  });
});

router.post('/record-metric', (req, res) => {
  const db = getDb();
  const today = new Date().toISOString().split('T')[0];

  const lots = db.prepare('SELECT * FROM parking_lots').all();
  const totalSpots = lots.reduce((s, l) => s + l.total_spots, 0);
  const availableSpots = lots.reduce((s, l) => s + l.available_spots, 0);
  const occupancyRate = totalSpots > 0 ? (totalSpots - availableSpots) / totalSpots : 0;

  const todayOrders = db.prepare("SELECT * FROM orders WHERE date(paid_at) = ? AND status = 'paid'").all(today);
  const todaySessions = db.prepare("SELECT * FROM parking_sessions WHERE date(entry_time) = ?").all(today);
  const avgDuration = todaySessions.length > 0
    ? todaySessions.reduce((s, sess) => s + (sess.duration || 0), 0) / todaySessions.length
    : 0;

  const existing = db.prepare('SELECT id FROM admin_metrics WHERE metric_date = ?').get(today);
  if (existing) {
    db.prepare(`UPDATE admin_metrics SET total_revenue=?, parking_revenue=?, charging_revenue=?, monthly_card_revenue=?, total_sessions=?, complaints=?, avg_duration=?, occupancy_rate=? WHERE metric_date=?`).run(
      todayOrders.reduce((s, o) => s + o.amount, 0),
      todayOrders.filter(o => o.type === 'parking').reduce((s, o) => s + o.amount, 0),
      todayOrders.filter(o => o.type === 'charging').reduce((s, o) => s + o.amount, 0),
      todayOrders.filter(o => o.type === 'monthly_card').reduce((s, o) => s + o.amount, 0),
      todaySessions.length,
      0,
      avgDuration,
      occupancyRate,
      today,
    );
  } else {
    db.prepare(`INSERT INTO admin_metrics (id, metric_date, total_revenue, parking_revenue, charging_revenue, monthly_card_revenue, total_sessions, complaints, avg_duration, occupancy_rate) VALUES (?,?,?,?,?,?,?,?,?,?)`).run(
      `metric_${uuidv4().substring(0, 8)}`, today,
      todayOrders.reduce((s, o) => s + o.amount, 0),
      todayOrders.filter(o => o.type === 'parking').reduce((s, o) => s + o.amount, 0),
      todayOrders.filter(o => o.type === 'charging').reduce((s, o) => s + o.amount, 0),
      todayOrders.filter(o => o.type === 'monthly_card').reduce((s, o) => s + o.amount, 0),
      todaySessions.length, 0, avgDuration, occupancyRate,
    );
  }

  res.json({ code: 0, message: '指标已记录' });
});

module.exports = router;
