import React, { useState, useMemo, useCallback } from 'react';
import { View, Text, ScrollView } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import styles from './index.module.scss';
import { authService } from '@/services/authService';
import { vehicleService } from '@/services/vehicleService';
import { monthlyService } from '@/services/monthlyService';
import { orderService } from '@/services/orderService';
import { notificationService } from '@/services/notificationService';
import { invoiceService } from '@/services/invoiceService';
import { paymentService } from '@/services/paymentService';
import { bookingService } from '@/services/bookingService';
import { memberBenefits } from '@/data/member';

const MinePage: React.FC = () => {
  const [user, setUser] = useState<any>(null);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [monthlyCards, setMonthlyCards] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);

  const loadAllData = useCallback(async () => {
    try {
      const [profileRes, vehiclesRes, cardsRes, ordersRes, invoicesRes, notifRes] = await Promise.all([
        authService.getProfile(),
        vehicleService.list(),
        monthlyService.list(),
        orderService.list(),
        invoiceService.list(),
        notificationService.list()
      ]);
      setUser(profileRes.user);
      setVehicles(vehiclesRes.vehicles || []);
      setMonthlyCards(cardsRes.cards || []);
      setOrders(ordersRes.orders || []);
      setInvoices(invoicesRes.invoices || []);
      setNotifications(notifRes.notifications || []);
    } catch (error) {
      console.error(error);
    }
  }, []);

  useDidShow(() => {
    loadAllData();
    bookingService.checkExpiry().catch(() => {});
    monthlyService.checkExpiry().catch(() => {});
  });

  const levelNames: Record<string, string> = {
    basic: '普卡会员',
    silver: '银卡会员',
    gold: '金卡会员'
  };

  const walletData = useMemo(() => {
    if (!user) return null;

    const activeMonthlyCards = monthlyCards.filter(m => m.status === 'active');
    const unreadNotifications = notifications.filter(n => !n.read).length;

    return [
      { value: `¥${user.balance.toFixed(2)}`, label: '余额', path: '' },
      { value: `${unreadNotifications}`, label: '消息', path: '' },
      { value: `${vehicles.length}`, label: '车辆', path: '/pages/vehicle-manage/index' },
      { value: `${activeMonthlyCards.length}张`, label: '月卡', path: '/pages/monthly-card/index' }
    ];
  }, [user, vehicles, monthlyCards, notifications]);

  const statsData = useMemo(() => {
    if (!user) return null;

    const paidOrders = orders.filter(o => o.status === 'paid' || o.status === 'completed');
    const totalParkingAmount = paidOrders
      .filter(o => o.type === 'parking')
      .reduce((sum, o) => sum + o.amount, 0);
    const totalChargingAmount = paidOrders
      .filter(o => o.type === 'charging')
      .reduce((sum, o) => sum + o.amount, 0);
    const totalSaved = paidOrders.reduce((sum, o) => {
      const originalPrice = o.amount / (user.level === 'gold' ? 0.8 : user.level === 'silver' ? 0.9 : 1);
      return sum + (originalPrice - o.amount);
    }, 0);

    return [
      { icon: '🚗', value: paidOrders.length, label: '停车次数' },
      { icon: '💰', value: `¥${totalParkingAmount.toFixed(0)}`, label: '停车消费' },
      { icon: '⚡', value: `¥${totalChargingAmount.toFixed(0)}`, label: '充电消费' },
      { icon: '🎁', value: `¥${totalSaved.toFixed(0)}`, label: '累计优惠' }
    ];
  }, [user, orders]);

  const menuItems = useMemo(() => [
    { icon: '🚗', title: '车辆管理', path: '/pages/vehicle-manage/index', badge: '' },
    { icon: '📄', title: '电子发票', path: '/pages/invoice/index', badge: invoices.length > 0 ? `${invoices.length}张` : '' },
    { icon: '📍', title: '常用地址', path: '', badge: '' },
    { icon: '🔔', title: '消息通知', path: '', badge: notifications.filter(n => !n.read).length > 0 ? `${notifications.filter(n => !n.read).length}条` : '' },
    { icon: '⚙️', title: '设置', path: '', badge: '' },
    { icon: '❓', title: '帮助与反馈', path: '', badge: '' }
  ], [invoices, notifications]);

  const handleNavigate = useCallback((path: string) => {
    if (path) {
      Taro.navigateTo({ url: path });
    } else {
      Taro.showToast({ title: '功能开发中', icon: 'none' });
    }
  }, []);

  const handleRecharge = useCallback(() => {
    Taro.showActionSheet({
      itemList: ['充值50元', '充值100元', '充值200元', '充值500元'],
      success: async (res) => {
        const amounts = [50, 100, 200, 500];
        const amount = amounts[res.tapIndex];
        try {
          await paymentService.recharge(amount);
          Taro.showToast({ title: `充值成功¥${amount}`, icon: 'success' });
          loadAllData();
        } catch {
          Taro.showToast({ title: '充值失败', icon: 'none' });
        }
      }
    });
  }, [loadAllData]);

  if (!user || !walletData) {
    return (
      <ScrollView className={styles.page} scrollY>
        <View className={styles.emptyState}>
          <Text>请先登录</Text>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView className={styles.page} scrollY>
      <View className={styles.userHeader}>
        <View className={styles.userInfo}>
          <View className={styles.avatar}>
            <Text>👤</Text>
          </View>
          <View className={styles.userDetail}>
            <Text className={styles.userName}>{user.name}</Text>
            <Text className={styles.userPhone}>
              {user.phone.substring(0, 3)}****{user.phone.substring(7)}
            </Text>
          </View>
          <View className={styles.levelTag}>{levelNames[user.level]}</View>
        </View>
      </View>

      <View className={styles.walletCard}>
        <View className={styles.walletHeader}>
          <Text className={styles.walletTitle}>我的钱包</Text>
          <View className={styles.rechargeBtn} onClick={handleRecharge}>
            <Text>充值</Text>
          </View>
        </View>
        <View className={styles.walletRow}>
          {walletData.map((item, index) => (
            <View
              key={index}
              className={styles.walletItem}
              onClick={() => handleNavigate(item.path)}
            >
              <Text className={styles.walletValue}>{item.value}</Text>
              <Text className={styles.walletLabel}>{item.label}</Text>
            </View>
          ))}
        </View>
      </View>

      {statsData && (
        <View className={styles.statsSection}>
          <Text className={styles.sectionTitle}>消费统计</Text>
          <View className={styles.statsGrid}>
            {statsData.map((item, index) => (
              <View key={index} className={styles.statsItem}>
                <Text className={styles.statsIcon}>{item.icon}</Text>
                <Text className={styles.statsValue}>{item.value}</Text>
                <Text className={styles.statsLabel}>{item.label}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      <View className={styles.menuSection}>
        <Text className={styles.sectionTitle}>常用功能</Text>
        <View className={styles.menuCard}>
          {menuItems.map((item, index) => (
            <View
              key={index}
              className={styles.menuItem}
              onClick={() => handleNavigate(item.path)}
            >
              <View className={styles.menuIcon}>
                <Text>{item.icon}</Text>
              </View>
              <View className={styles.menuContent}>
                <Text className={styles.menuTitle}>{item.title}</Text>
              </View>
              {item.badge && (
                <View className={styles.menuBadge}>
                  <Text>{item.badge}</Text>
                </View>
              )}
              <Text className={styles.menuArrow}>›</Text>
            </View>
          ))}
        </View>
      </View>

      <View className={styles.serviceSection}>
        <Text className={styles.sectionTitle}>更多服务</Text>
        <View className={styles.serviceGrid}>
          <View className={styles.serviceItem} onClick={() => Taro.navigateTo({ url: '/pages/orders/index' })}>
            <Text className={styles.serviceIcon}>📋</Text>
            <Text className={styles.serviceName}>我的订单</Text>
          </View>
          <View className={styles.serviceItem} onClick={() => Taro.navigateTo({ url: '/pages/share-publish/index' })}>
            <Text className={styles.serviceIcon}>🏠</Text>
            <Text className={styles.serviceName}>共享车位</Text>
          </View>
          <View className={styles.serviceItem} onClick={() => Taro.navigateTo({ url: '/pages/charger-detail/index' })}>
            <Text className={styles.serviceIcon}>⚡</Text>
            <Text className={styles.serviceName}>充电桩</Text>
          </View>
          <View className={styles.serviceItem} onClick={() => Taro.navigateTo({ url: '/pages/violation-query/index' })}>
            <Text className={styles.serviceIcon}>📝</Text>
            <Text className={styles.serviceName}>违章查询</Text>
          </View>
        </View>
      </View>

      <View className={styles.footer}>
        <Text className={styles.footerText}>智慧停车 v1.0.0</Text>
      </View>
    </ScrollView>
  );
};

export default MinePage;
