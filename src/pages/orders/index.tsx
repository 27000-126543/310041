import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, Button } from '@tarojs/components';
import Taro, { useRouter } from '@tarojs/taro';
import classnames from 'classnames';
import styles from './index.module.scss';
import { orderService } from '@/services/orderService';
import { bookingService } from '@/services/bookingService';
import { sessionService } from '@/services/sessionService';
import { invoiceService } from '@/services/invoiceService';
import { authService } from '@/services/authService';
import { Booking, ParkingSession, Order, ChargingSession, MonthlyCard, SharedParking } from '@/types';
import dayjs from 'dayjs';

const OrdersPage: React.FC = () => {
  const router = useRouter();
  const { tab = 'all' } = router.params;

  const tabs = [
    { key: 'all', label: '全部' },
    { key: 'booking', label: '预约' },
    { key: 'parking', label: '停车中' },
    { key: 'charging', label: '充电中' },
    { key: 'completed', label: '已完成' }
  ];

  const [activeTab, setActiveTab] = useState(
    tabs.findIndex(t => t.key === tab) !== -1 ? tabs.findIndex(t => t.key === tab) : 0
  );
  const [countdowns, setCountdowns] = useState<Record<string, number>>({});
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [parkingSessions, setParkingSessions] = useState<ParkingSession[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [chargingSessions, setChargingSessions] = useState<ChargingSession[]>([]);
  const [monthlyCards, setMonthlyCards] = useState<MonthlyCard[]>([]);
  const [sharedParkings, setSharedParkings] = useState<SharedParking[]>([]);
  const [user, setUser] = useState<any>(null);

  const activeBookings = bookings.filter(b => b.status === 'locked');
  const activeParking = parkingSessions.filter(s => s.status === 'ongoing');
  const activeCharging = chargingSessions.filter(c => c.status === 'charging');

  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    try {
      const [profileRes, bookingRes, sessionRes, orderRes] = await Promise.all([
        authService.getProfile().catch(() => ({ user: null })),
        bookingService.list().catch(() => ({ bookings: [] })),
        sessionService.list().catch(() => ({ sessions: [] })),
        orderService.list().catch(() => ({ orders: [] }))
      ]);
      setUser(profileRes.user);
      setBookings(bookingRes.bookings);
      setParkingSessions(sessionRes.sessions);
      setOrders(orderRes.orders);
    } catch (error) {
      console.error(error);
    }
  };

  const updateCountdowns = useCallback(() => {
    const newCountdowns: Record<string, number> = {};
    const now = dayjs();

    activeBookings.forEach(booking => {
      const expireTime = dayjs(booking.expireTime);
      const diff = expireTime.diff(now, 'second');
      if (diff > 0) {
        newCountdowns[booking.id] = diff;
      }
    });

    setCountdowns(newCountdowns);
  }, [activeBookings]);

  useEffect(() => {
    updateCountdowns();

    const timer = setInterval(() => {
      updateCountdowns();
      bookingService.checkExpiry().catch(() => {});
    }, 1000);

    return () => clearInterval(timer);
  }, [updateCountdowns]);

  const formatCountdown = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours > 0) {
      return `${hours}小时${mins}分钟`;
    }
    return `${mins}分钟`;
  };

  const getStatusClass = (status: string) => {
    const statusMap: Record<string, string> = {
      locked: styles.locked,
      parked: styles.ongoing,
      ongoing: styles.ongoing,
      completed: styles.completed,
      expired: styles.expired,
      cancelled: styles.cancelled,
      charging: styles.charging,
      paid: styles.paid,
      pending: styles.pending
    };
    return statusMap[status] || '';
  };

  const getStatusText = (status: string) => {
    const statusMap: Record<string, string> = {
      locked: '已锁定',
      parked: '已入场',
      ongoing: '进行中',
      completed: '已完成',
      expired: '已超时',
      cancelled: '已取消',
      charging: '充电中',
      paid: '已支付',
      pending: '待支付'
    };
    return statusMap[status] || status;
  };

  const handleCancelBooking = async (booking: Booking) => {
    Taro.showModal({
      title: '取消预约',
      content: '确定要取消这个预约吗？取消后车位将释放给其他用户。',
      success: async (res) => {
        if (res.confirm) {
          try {
            await bookingService.cancel(booking.id);
            Taro.showToast({ title: '已取消预约', icon: 'success' });
            loadAllData();
          } catch (error) {
            Taro.showToast({ title: '取消失败', icon: 'error' });
          }
        }
      }
    });
  };

  const handleStartParking = async (booking: Booking) => {
    Taro.showModal({
      title: '确认入场',
      content: `确认车牌 ${booking.plateNumber} 入场 ${booking.parkingName}？`,
      success: async (res) => {
        if (res.confirm) {
          try {
            await sessionService.entry(booking.parkingId, booking.vehicleId || '');
            Taro.showToast({ title: '入场成功', icon: 'success' });
            loadAllData();
          } catch (error) {
            Taro.showToast({ title: '入场失败', icon: 'error' });
          }
        }
      }
    });
  };

  const handleEndParking = async (session: ParkingSession) => {
    Taro.showModal({
      title: '确认出场',
      content: `确认 ${session.plateNumber} 出场？系统将自动计算费用。`,
      success: async (res) => {
        if (res.confirm) {
          try {
            const result = await sessionService.exit(session.id);
            if (result.order) {
              Taro.navigateTo({
                url: `/pages/payment/index?orderId=${result.order.id}`
              });
            }
          } catch (error) {
            Taro.showToast({ title: '出场失败', icon: 'error' });
          }
        }
      }
    });
  };

  const handleEndCharging = async (session: ChargingSession) => {
    Taro.showModal({
      title: '结束充电',
      content: `当前已充电 ${session.kwh.toFixed(1)}kWh，费用 ¥${session.amount.toFixed(2)}，确认结束？`,
      success: async (res) => {
        if (res.confirm) {
          try {
            const result = await (await import('@/services/chargingService')).chargingService.end();
            if (result.order) {
              Taro.navigateTo({
                url: `/pages/payment/index?orderId=${result.order.id}`
              });
            }
          } catch (error) {
            Taro.showToast({ title: '结束充电失败', icon: 'error' });
          }
        }
      }
    });
  };

  const handlePayOrder = (order: Order) => {
    Taro.navigateTo({
      url: `/pages/payment/index?orderId=${order.id}`
    });
  };

  const handleViewInvoice = async (order: Order) => {
    if (order.invoiceId) {
      Taro.navigateTo({
        url: `/pages/invoice/index?invoiceId=${order.invoiceId}`
      });
    } else {
      Taro.showModal({
        title: '开具发票',
        content: `确定为订单 ¥${order.amount} 开具电子发票？`,
        success: async (res) => {
          if (res.confirm) {
            Taro.showLoading({ title: '开票中...' });
            try {
              await invoiceService.create(order.id, order.amount, 'personal', user?.name || '个人', user?.email || '');
              Taro.hideLoading();
              Taro.showToast({ title: '发票已开具', icon: 'success' });
            } catch (error) {
              Taro.hideLoading();
              Taro.showToast({ title: '开票失败', icon: 'error' });
            }
          }
        }
      });
    }
  };

  const renderBookingCard = (booking: Booking) => {
    const countdown = countdowns[booking.id];
    const isUrgent = countdown && countdown < 180;

    return (
      <View key={booking.id} className={styles.orderCard}>
        <View className={styles.orderCardHeader}>
          <View className={styles.orderType}>
            <Text className={styles.typeIcon}>📅</Text>
            <Text className={styles.typeText}>车位预约</Text>
          </View>
          <Text className={classnames(styles.orderStatus, getStatusClass(booking.status))}>
            {getStatusText(booking.status)}
          </Text>
        </View>

        <View className={styles.orderBody}>
          <Text className={styles.parkingName}>{booking.parkingName}</Text>
          <View className={styles.orderInfo}>
            <View className={styles.infoRow}>
              <Text className={styles.label}>车牌号</Text>
              <Text className={styles.value}>{booking.plateNumber}</Text>
            </View>
            <View className={styles.infoRow}>
              <Text className={styles.label}>车位号</Text>
              <Text className={`${styles.value} ${styles.highlight}`}>{booking.spotNumber}</Text>
            </View>
            <View className={styles.infoRow}>
              <Text className={styles.label}>预约时间</Text>
              <Text className={styles.value}>
                {dayjs(booking.bookTime).format('YYYY-MM-DD HH:mm')}
              </Text>
            </View>
            <View className={styles.infoRow}>
              <Text className={styles.label}>到期时间</Text>
              <Text className={classnames(styles.value, isUrgent && styles.error)}>
                {dayjs(booking.expireTime).format('HH:mm')}
              </Text>
            </View>
          </View>

          {countdown !== undefined && countdown > 0 && (
            <View className={classnames(styles.countdownBar, isUrgent && styles.timerWarning)}>
              <Text className={styles.countdownLabel}>⏱️ 预约锁定剩余</Text>
              <Text className={classnames(styles.countdownValue, isUrgent && styles.error)}>
                {formatCountdown(countdown)}
              </Text>
            </View>
          )}

          {booking.penaltyAmount && booking.penaltyAmount > 0 && (
            <View className={styles.infoRow}>
              <Text className={styles.label}>超时违约金</Text>
              <Text className={`${styles.value} ${styles.error}`}>¥{booking.penaltyAmount}</Text>
            </View>
          )}
        </View>

        {booking.status === 'locked' && (
          <View className={styles.orderFooter}>
            <Button
              className={classnames(styles.btn, styles.outline)}
              onClick={() => handleCancelBooking(booking)}
            >
              取消预约
            </Button>
            <Button
              className={classnames(styles.btn, styles.primary)}
              onClick={() => handleStartParking(booking)}
            >
              我已到达
            </Button>
          </View>
        )}
      </View>
    );
  };

  const renderParkingCard = (session: ParkingSession) => {
    const duration = dayjs().diff(dayjs(session.entryTime), 'minute');
    const estAmount = session.amount || Math.ceil(duration / 60) * 8;

    return (
      <View key={session.id} className={styles.orderCard}>
        <View className={styles.orderCardHeader}>
          <View className={styles.orderType}>
            <Text className={styles.typeIcon}>🚗</Text>
            <Text className={styles.typeText}>停车中</Text>
          </View>
          <Text className={classnames(styles.orderStatus, getStatusClass(session.status))}>
            {getStatusText(session.status)}
          </Text>
        </View>

        <View className={styles.orderBody}>
          <Text className={styles.parkingName}>{session.parkingName}</Text>
          <View className={styles.orderInfo}>
            <View className={styles.infoRow}>
              <Text className={styles.label}>车牌号</Text>
              <Text className={styles.value}>{session.plateNumber}</Text>
            </View>
            <View className={styles.infoRow}>
              <Text className={styles.label}>入场时间</Text>
              <Text className={styles.value}>
                {dayjs(session.entryTime).format('YYYY-MM-DD HH:mm')}
              </Text>
            </View>
            <View className={styles.infoRow}>
              <Text className={styles.label}>已停时长</Text>
              <Text className={`${styles.value} ${styles.highlight}`}>
                {formatDuration(duration)}
              </Text>
            </View>
            <View className={styles.infoRow}>
              <Text className={styles.label}>预计费用</Text>
              <Text className={`${styles.value} ${styles.highlight}`}>¥{estAmount}</Text>
            </View>
          </View>
        </View>

        <View className={styles.orderFooter}>
          <Button
            className={classnames(styles.btn, styles.secondary)}
            onClick={() => Taro.navigateTo({ url: '/pages/parking-detail/index' })}
          >
            停车场详情
          </Button>
          <Button
            className={classnames(styles.btn, styles.primary)}
            onClick={() => handleEndParking(session)}
          >
            出场缴费
          </Button>
        </View>
      </View>
    );
  };

  const renderChargingCard = (session: ChargingSession) => {
    const duration = dayjs().diff(dayjs(session.startTime), 'minute');

    return (
      <View key={session.id} className={styles.orderCard}>
        <View className={styles.orderCardHeader}>
          <View className={styles.orderType}>
            <Text className={styles.typeIcon}>⚡</Text>
            <Text className={styles.typeText}>充电中</Text>
          </View>
          <Text className={classnames(styles.orderStatus, getStatusClass(session.status))}>
            {getStatusText(session.status)}
          </Text>
        </View>

        <View className={styles.orderBody}>
          <Text className={styles.parkingName}>{session.stationName}</Text>
          <View className={styles.orderInfo}>
            <View className={styles.infoRow}>
              <Text className={styles.label}>充电桩</Text>
              <Text className={styles.value}>{session.chargerId}</Text>
            </View>
            <View className={styles.infoRow}>
              <Text className={styles.label}>开始时间</Text>
              <Text className={styles.value}>
                {dayjs(session.startTime).format('YYYY-MM-DD HH:mm')}
              </Text>
            </View>
          </View>

          <View className={styles.chargingInfo}>
            <Text className={styles.chargingIcon}>⚡</Text>
            <View className={styles.chargingDetails}>
              <View className={styles.chargingRow}>
                <Text>充电量</Text>
                <Text className={styles.highlight}>{session.kwh.toFixed(1)} kWh</Text>
              </View>
              <View className={styles.chargingRow}>
                <Text>充电时长</Text>
                <Text>{formatDuration(duration)}</Text>
              </View>
              <View className={styles.chargingRow}>
                <Text>当前费用</Text>
                <Text className={styles.highlight}>¥{session.amount.toFixed(2)}</Text>
              </View>
            </View>
          </View>
        </View>

        <View className={styles.orderFooter}>
          <Button
            className={classnames(styles.btn, styles.secondary)}
            onClick={() => Taro.navigateTo({ url: '/pages/charger-detail/index' })}
          >
            充电桩详情
          </Button>
          <Button
            className={classnames(styles.btn, styles.primary)}
            onClick={() => handleEndCharging(session)}
          >
            结束充电
          </Button>
        </View>
      </View>
    );
  };

  const renderOrderCard = (order: Order) => {
    return (
      <View key={order.id} className={styles.orderCard}>
        <View className={styles.orderCardHeader}>
          <View className={styles.orderType}>
            <Text className={styles.typeIcon}>
              {order.type === 'parking' ? '🚗' :
               order.type === 'charging' ? '⚡' :
               order.type === 'monthly_card' ? '💳' :
               order.type === 'shared_parking' ? '🤝' : '📋'}
            </Text>
            <Text className={styles.typeText}>
              {order.type === 'parking' ? '停车订单' :
               order.type === 'charging' ? '充电订单' :
               order.type === 'monthly_card' ? '月卡订单' :
               order.type === 'shared_parking' ? '共享车位' : '订单'}
            </Text>
          </View>
          <Text className={classnames(styles.orderStatus, getStatusClass(order.status))}>
            {getStatusText(order.status)}
          </Text>
        </View>

        <View className={styles.orderBody}>
          <Text className={styles.parkingName}>{order.title}</Text>
          <View className={styles.orderInfo}>
            <View className={styles.infoRow}>
              <Text className={styles.label}>订单号</Text>
              <Text className={styles.value}>{order.id}</Text>
            </View>
            <View className={styles.infoRow}>
              <Text className={styles.label}>创建时间</Text>
              <Text className={styles.value}>
                {dayjs(order.createdAt).format('YYYY-MM-DD HH:mm')}
              </Text>
            </View>
            {order.plateNumber && (
              <View className={styles.infoRow}>
                <Text className={styles.label}>车牌号</Text>
                <Text className={styles.value}>{order.plateNumber}</Text>
              </View>
            )}
            {order.duration !== undefined && (
              <View className={styles.infoRow}>
                <Text className={styles.label}>停车时长</Text>
                <Text className={styles.value}>{formatDuration(order.duration)}</Text>
              </View>
            )}
            <View className={styles.infoRow}>
              <Text className={styles.label}>支付方式</Text>
              <Text className={styles.value}>
                {order.paymentMethod === 'balance' ? '余额支付' :
                 order.paymentMethod === 'wechat' ? '微信支付' :
                 order.paymentMethod === 'alipay' ? '支付宝' : '未支付'}
              </Text>
            </View>
            <View className={styles.infoRow}>
              <Text className={styles.label}>订单金额</Text>
              <Text className={`${styles.value} ${styles.highlight}`}>¥{order.amount.toFixed(2)}</Text>
            </View>
            {order.discountAmount !== undefined && order.discountAmount > 0 && (
              <View className={styles.infoRow}>
                <Text className={styles.label}>会员优惠</Text>
                <Text className={`${styles.value} ${styles.success}`}>-¥{order.discountAmount.toFixed(2)}</Text>
              </View>
            )}
          </View>
        </View>

        <View className={styles.orderFooter}>
          {order.status === 'pending' && (
            <Button
              className={classnames(styles.btn, styles.primary)}
              onClick={() => handlePayOrder(order)}
            >
              立即支付
            </Button>
          )}
          {order.status === 'paid' && !order.invoiceId && (
            <Button
              className={classnames(styles.btn, styles.secondary)}
              onClick={() => handleViewInvoice(order)}
            >
              开具发票
            </Button>
          )}
          {order.invoiceId && (
            <Button
              className={classnames(styles.btn, styles.secondary)}
              onClick={() => handleViewInvoice(order)}
            >
              查看发票
            </Button>
          )}
        </View>
      </View>
    );
  };

  const renderMonthlyCard = (card: MonthlyCard) => {
    const validDays = dayjs(card.endDate).diff(dayjs(), 'day');
    const isExpiring = validDays <= 3;

    return (
      <View key={card.id} className={styles.orderCard}>
        <View className={styles.orderCardHeader}>
          <View className={styles.orderType}>
            <Text className={styles.typeIcon}>💳</Text>
            <Text className={styles.typeText}>月卡</Text>
          </View>
          <Text className={classnames(styles.orderStatus, styles.ongoing)}>
            {card.status === 'active' ? '有效' : '已过期'}
          </Text>
        </View>

        <View className={styles.orderBody}>
          <Text className={styles.parkingName}>{card.parkingName}</Text>

          <View className={styles.monthlyCardInfo}>
            <Text className={styles.monthlyIcon}>📅</Text>
            <View className={styles.monthlyDetails}>
              <View className={styles.monthlyRow}>
                <Text>套餐类型</Text>
                <Text className={styles.highlight}>
                  {card.type === 'monthly' ? '月卡' :
                   card.type === 'quarterly' ? '季卡' : '年卡'}
                </Text>
              </View>
              <View className={styles.monthlyRow}>
                <Text>有效期</Text>
                <Text>{dayjs(card.startDate).format('YYYY-MM-DD')} ~ {dayjs(card.endDate).format('YYYY-MM-DD')}</Text>
              </View>
              <View className={styles.monthlyRow}>
                <Text>剩余天数</Text>
                <Text className={classnames(isExpiring && styles.expiring)}>
                  {Math.max(0, validDays)} 天
                </Text>
              </View>
            </View>
          </View>

          {isExpiring && card.status === 'active' && (
            <View className={styles.infoRow} style={{ marginTop: 16 }}>
              <Text className={styles.label}>🔔</Text>
              <Text className={classnames(styles.value, styles.warning)}>
                月卡即将到期，请及时续费
              </Text>
            </View>
          )}
        </View>

        {card.status === 'active' && isExpiring && (
          <View className={styles.orderFooter}>
            <Button
              className={classnames(styles.btn, styles.primary)}
              onClick={() => Taro.navigateTo({ url: '/pages/monthly-card/index' })}
            >
              立即续费
            </Button>
          </View>
        )}
      </View>
    );
  };

  const renderSharedParking = (item: SharedParking) => {
    return (
      <View key={item.id} className={styles.orderCard}>
        <View className={styles.orderCardHeader}>
          <View className={styles.orderType}>
            <Text className={styles.typeIcon}>🤝</Text>
            <Text className={styles.typeText}>
              {item.type === 'publish' ? '车位发布' : '车位租用'}
            </Text>
          </View>
          <Text className={classnames(styles.orderStatus, getStatusClass(item.status))}>
            {item.status === 'available' ? '可租用' :
             item.status === 'rented' ? '已租用' :
             item.status === 'completed' ? '已完成' : item.status}
          </Text>
        </View>

        <View className={styles.orderBody}>
          <Text className={styles.parkingName}>{item.address}</Text>

          <View className={styles.sharedInfo}>
            <Text className={styles.sharedIcon}>🏠</Text>
            <View className={styles.sharedDetails}>
              <View className={styles.sharedRow}>
                <Text>车位编号</Text>
                <Text className={styles.highlight}>{item.spotNumber}</Text>
              </View>
              <View className={styles.sharedRow}>
                <Text>可用时段</Text>
                <Text>{item.availableTime}</Text>
              </View>
              <View className={styles.sharedRow}>
                <Text>价格</Text>
                <Text className={styles.highlight}>¥{item.price}/小时</Text>
              </View>
              {item.earnings !== undefined && (
                <View className={styles.sharedRow}>
                  <Text>累计收益</Text>
                  <Text className={styles.success}>¥{item.earnings.toFixed(2)}</Text>
                </View>
              )}
            </View>
          </View>
        </View>

        {item.type === 'publish' && item.status === 'available' && (
          <View className={styles.orderFooter}>
            <Button
              className={classnames(styles.btn, styles.secondary)}
              onClick={() => Taro.navigateTo({ url: '/pages/share-publish/index' })}
            >
              编辑
            </Button>
            <Button
              className={classnames(styles.btn, styles.outline)}
              onClick={() => Taro.showToast({ title: '已下架', icon: 'success' })}
            >
              下架
            </Button>
          </View>
        )}
      </View>
    );
  };

  const renderContent = () => {
    let content: React.ReactNode[] = [];

    const showBookings = activeTab === 0 || activeTab === 1;
    const showParking = activeTab === 0 || activeTab === 2;
    const showCharging = activeTab === 0 || activeTab === 3;
    const showCompleted = activeTab === 0 || activeTab === 4;

    if (showBookings && activeBookings.length > 0) {
      content.push(
        <View key="bookings">
          <Text className={styles.sectionTitle}>预约中 ({activeBookings.length})</Text>
          {activeBookings.map(renderBookingCard)}
        </View>
      );
    }

    if (showParking && activeParking.length > 0) {
      content.push(
        <View key="parking">
          <Text className={styles.sectionTitle}>停车中 ({activeParking.length})</Text>
          {activeParking.map(renderParkingCard)}
        </View>
      );
    }

    if (showCharging && activeCharging.length > 0) {
      content.push(
        <View key="charging">
          <Text className={styles.sectionTitle}>充电中 ({activeCharging.length})</Text>
          {activeCharging.map(renderChargingCard)}
        </View>
      );
    }

    const activeMonthlyCards = monthlyCards.filter(c => c.status === 'active');
    if (showCompleted && activeMonthlyCards.length > 0) {
      content.push(
        <View key="monthly">
          <Text className={styles.sectionTitle}>我的月卡</Text>
          {activeMonthlyCards.map(renderMonthlyCard)}
        </View>
      );
    }

    const myShared = sharedParkings.filter(s => s.ownerId === user?.id);
    if (showCompleted && myShared.length > 0) {
      content.push(
        <View key="shared">
          <Text className={styles.sectionTitle}>共享车位</Text>
          {myShared.map(renderSharedParking)}
        </View>
      );
    }

    const completedOrders = orders.filter(o => o.status !== 'pending');
    if (showCompleted && completedOrders.length > 0) {
      content.push(
        <View key="orders">
          <Text className={styles.sectionTitle}>历史订单</Text>
          {completedOrders.slice(0, 10).map(renderOrderCard)}
        </View>
      );
    }

    if (content.length === 0) {
      content.push(
        <View key="empty" className={styles.emptyState}>
          <Text className={styles.emptyIcon}>📋</Text>
          <Text className={styles.emptyText}>暂无订单记录</Text>
          <Button
            className={styles.emptyBtn}
            onClick={() => Taro.switchTab({ url: '/pages/home/index' })}
          >
            去停车
          </Button>
        </View>
      );
    }

    return content;
  };

  return (
    <View className={styles.page}>
      <View className={styles.header}>
        <Text className={styles.title}>我的订单</Text>
        <Text className={styles.subtitle}>
          {activeBookings.length > 0 && ` ${activeBookings.length}个预约待使用`}
          {activeParking.length > 0 && ` ${activeParking.length}辆车在停`}
          {activeCharging.length > 0 && ` ${activeCharging.length}个充电中`}
          {activeBookings.length === 0 && activeParking.length === 0 && activeCharging.length === 0 &&
            ' 管理您的所有停车订单'}
        </Text>
      </View>

      <View className={styles.tabs}>
        {tabs.map((tab, index) => (
          <View
            key={tab.key}
            className={classnames(styles.tabItem, activeTab === index && styles.active)}
            onClick={() => setActiveTab(index)}
          >
            {tab.label}
            {tab.key === 'booking' && activeBookings.length > 0 && (
              <Text className={styles.badge}>{activeBookings.length}</Text>
            )}
            {tab.key === 'parking' && activeParking.length > 0 && (
              <Text className={styles.badge}>{activeParking.length}</Text>
            )}
            {tab.key === 'charging' && activeCharging.length > 0 && (
              <Text className={styles.badge}>{activeCharging.length}</Text>
            )}
          </View>
        ))}
      </View>

      <ScrollView scrollY>
        <View className={styles.orderList}>
          {renderContent()}
        </View>
      </ScrollView>
    </View>
  );
};

export default OrdersPage;
