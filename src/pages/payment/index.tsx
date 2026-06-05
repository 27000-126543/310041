import React, { useState, useEffect } from 'react';
import { View, Text, Button, Input, ScrollView, Switch } from '@tarojs/components';
import Taro, { useRouter } from '@tarojs/taro';
import classnames from 'classnames';
import styles from './index.module.scss';
import { orderService } from '@/services/orderService';
import { authService } from '@/services/authService';
import { paymentService } from '@/services/paymentService';
import { invoiceService } from '@/services/invoiceService';
import { Order, PaymentMethod } from '@/types';
import dayjs from 'dayjs';

const PaymentPage: React.FC = () => {
  const router = useRouter();
  const { orderId } = router.params;

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('balance');
  const [selectedCoupon, setSelectedCoupon] = useState<string | null>(null);
  const [needInvoice, setNeedInvoice] = useState(false);
  const [invoiceTitle, setInvoiceTitle] = useState('');
  const [invoiceEmail, setInvoiceEmail] = useState('');
  const [payLoading, setPayLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [paidOrder, setPaidOrder] = useState<Order | null>(null);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    loadOrderDetail();
    loadUserProfile();
  }, [orderId]);

  const loadOrderDetail = async () => {
    if (!orderId) return;

    setLoading(true);
    try {
      const res = await orderService.getDetail(orderId);
      setOrder(res.order);
    } catch (error) {
      console.error(error);
      Taro.showToast({ title: '订单不存在', icon: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const loadUserProfile = async () => {
    try {
      const res = await authService.getProfile();
      setUser(res.user);
      setInvoiceTitle(res.user?.name || '');
      setInvoiceEmail(res.user?.email || '');
    } catch (error) {
      console.error(error);
    }
  };

  const paymentMethods = [
    {
      key: 'balance' as PaymentMethod,
      name: '余额支付',
      desc: '使用账户余额支付',
      icon: '💰',
      iconClass: styles.balance
    },
    {
      key: 'wechat' as PaymentMethod,
      name: '微信支付',
      desc: '微信安全支付',
      icon: '💚',
      iconClass: styles.wechat
    },
    {
      key: 'alipay' as PaymentMethod,
      name: '支付宝',
      desc: '支付宝快捷支付',
      icon: '💙',
      iconClass: styles.alipay
    }
  ];

  const coupons = user?.coupons || [];
  const availableCoupons = coupons.filter(c => !c.used && new Date(c.expireDate) > new Date());

  const getDiscountAmount = () => {
    if (!order) return 0;
    return order.discountAmount || 0;
  };

  const getCouponDiscount = () => {
    if (!selectedCoupon) return 0;
    const coupon = coupons.find(c => c.id === selectedCoupon);
    return coupon?.amount || 0;
  };

  const getFinalAmount = () => {
    if (!order) return 0;
    return order.amount - getDiscountAmount() - getCouponDiscount();
  };

  const isBalanceSufficient = () => {
    if (!user) return false;
    return user.balance >= getFinalAmount();
  };

  const getLevelName = (level: string) => {
    const names: Record<string, string> = {
      basic: '普卡',
      silver: '银卡',
      gold: '金卡'
    };
    return names[level] || level;
  };

  const getLevelDiscount = (level: string) => {
    const discounts: Record<string, number> = {
      basic: 1,
      silver: 0.9,
      gold: 0.8
    };
    return discounts[level] || 1;
  };

  const getFreeMinutes = (level: string) => {
    const minutes: Record<string, number> = {
      basic: 15,
      silver: 30,
      gold: 60
    };
    return minutes[level] || 15;
  };

  const handlePayment = async () => {
    if (!order) return;

    if (payMethod === 'balance' && !isBalanceSufficient()) {
      Taro.showToast({ title: '余额不足，请选择其他支付方式', icon: 'none' });
      return;
    }

    setPayLoading(true);
    try {
      const invoiceData = needInvoice && (invoiceTitle || invoiceEmail) ? {
        type: 'personal' as const,
        title: invoiceTitle,
        email: invoiceEmail
      } : undefined;

      const res = await paymentService.pay(order.id, payMethod, invoiceData);
      setPaidOrder(res.order);
      setShowSuccess(true);
    } catch (error) {
      console.error(error);
      Taro.showToast({ title: '支付失败', icon: 'error' });
    } finally {
      setPayLoading(false);
    }
  };

  const handleViewInvoice = () => {
    setShowSuccess(false);
    if (paidOrder?.invoiceId) {
      Taro.navigateTo({
        url: `/pages/invoice/index?invoiceId=${paidOrder.invoiceId}`
      });
    }
  };

  const handleViewOrders = () => {
    setShowSuccess(false);
    Taro.redirectTo({ url: '/pages/orders/index' });
  };

  const handleBackHome = () => {
    setShowSuccess(false);
    Taro.switchTab({ url: '/pages/home/index' });
  };

  if (loading) {
    return (
      <View className={styles.container}>
        <View className={styles.loading}>加载中...</View>
      </View>
    );
  }

  if (!order) {
    return (
      <View className={styles.container}>
        <View className={styles.loading}>订单不存在</View>
      </View>
    );
  }

  const finalAmount = getFinalAmount();
  const discountAmount = getDiscountAmount();
  const couponDiscount = getCouponDiscount();

  return (
    <ScrollView className={styles.container} scrollY>
      <View className={styles.header}>
      <Text className={styles.title}>订单支付</Text>
      <Text className={styles.amount}>
        <Text className={styles.currency}>¥</Text>
        {finalAmount.toFixed(2)}
      </Text>
      <Text className={styles.desc}>{order.title}</Text>
    </View>

    <View className={styles.section}>
      <Text className={styles.sectionTitle}>订单信息</Text>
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
            <Text className={styles.value}>
              {Math.floor(order.duration / 60)}小时{order.duration % 60}分钟
            </Text>
          </View>
        )}
        <View className={styles.divider} />
        <View className={styles.infoRow}>
          <Text className={styles.label}>原始金额</Text>
          <Text className={styles.value}>¥{order.amount.toFixed(2)}</Text>
        </View>
        {discountAmount > 0 && (
          <View className={styles.infoRow}>
            <Text className={styles.label}>会员折扣</Text>
            <Text className={`${styles.value} ${styles.success}`}>-¥{discountAmount.toFixed(2)}</Text>
          </View>
        )}
        {couponDiscount > 0 && (
          <View className={styles.infoRow}>
            <Text className={styles.label}>优惠券</Text>
            <Text className={`${styles.value} ${styles.success}`}>-¥{couponDiscount.toFixed(2)}</Text>
          </View>
        )}
        <View className={styles.divider} />
        <View className={styles.infoRow}>
          <Text className={styles.label}>应付金额</Text>
          <Text className={`${styles.value} ${styles.highlight}`}>¥{finalAmount.toFixed(2)}</Text>
        </View>
      </View>
    </View>

    {user && user.level !== 'basic' && (
      <View className={styles.section}>
        <View className={styles.memberDiscount}>
          <Text className={styles.discountTitle}>
            <Text className={styles.discountIcon}>🎁</Text>
            {getLevelName(user.level)}会员权益
          </Text>
          <View className={styles.discountContent}>
            <View className={styles.discountRow}>
              <Text>会员等级</Text>
              <Text className={styles.value}>{getLevelName(user.level)}</Text>
            </View>
            <View className={styles.discountRow}>
              <Text>折扣优惠</Text>
              <Text className={styles.value}>{Math.round((1 - getLevelDiscount(user.level)) * 100)}% OFF</Text>
            </View>
            <View className={styles.discountRow}>
              <Text>免费时长</Text>
              <Text className={styles.value}>{getFreeMinutes(user.level)}分钟</Text>
            </View>
            {discountAmount > 0 && (
              <View className={styles.discountRow}>
                <Text>已为您节省</Text>
                <Text className={styles.saved}>¥{discountAmount.toFixed(2)}</Text>
              </View>
            )}
          </View>
        </View>
      </View>
    )}

    <View className={styles.section}>
      <Text className={styles.sectionTitle}>支付方式</Text>
      <View className={styles.paymentMethods}>
        {paymentMethods.map((method) => {
          const isDisabled = method.key === 'balance' && !isBalanceSufficient();
          return (
            <View
              key={method.key}
              className={`${styles.paymentMethod} ${payMethod === method.key ? styles.active : ''} ${isDisabled ? styles.disabled : ''}`}
              onClick={() => !isDisabled && setPayMethod(method.key)}
            >
              <View className={`${styles.methodIcon} ${method.iconClass}`}>
                <Text>{method.icon}</Text>
              </View>
              <View className={styles.methodInfo}>
                <Text className={styles.methodName}>{method.name}</Text>
                <Text className={styles.methodDesc}>{method.desc}</Text>
              </View>
              {method.key === 'balance' && user && (
                <View className={styles.balanceInfo}>
                  <Text className={styles.balanceAmount}>
                    ¥{user.balance.toFixed(2)}
                  </Text>
                  {isDisabled && (
                    <Text className={styles.insufficient}>(余额不足)</Text>
                  )}
                </View>
              )}
              <View className={`${styles.methodRadio} ${payMethod === method.key ? styles.active : ''}`} />
            </View>
          );
        })}
      </View>
    </View>

    {availableCoupons.length > 0 && (
      <View className={styles.section}>
        <Text className={styles.sectionTitle}>优惠券</Text>
        <View className={styles.couponSection}>
          {availableCoupons.map((coupon) => {
            const isSelected = selectedCoupon === coupon.id;
            const canUse = finalAmount >= coupon.minAmount;
            return (
              <View
                key={coupon.id}
                className={`${styles.couponItem} ${isSelected ? styles.selected : ''} ${!canUse ? styles.disabled : ''}`}
                onClick={() => canUse && setSelectedCoupon(isSelected ? null : coupon.id)}
              >
                <View className={styles.couponInfo}>
                  <Text className={styles.couponAmount}>¥{coupon.amount}</Text>
                  <Text className={styles.couponDesc}>{coupon.name}</Text>
                  <Text className={styles.couponValidity}>
                    满¥{coupon.minAmount}可用 · 至 {dayjs(coupon.expireDate).format('YYYY-MM-DD')}
                  </Text>
                </View>
                <View className={`${styles.couponRadio} ${isSelected ? styles.selected : ''}`} />
              </View>
            );
          })}
        </View>
      </View>
    )}

    <View className={styles.section}>
      <Text className={styles.sectionTitle}>电子发票</Text>
      <View className={styles.invoiceSection}>
        <View className={styles.invoiceOption}>
          <Text className={styles.invoiceLabel}>
            <Text>📄</Text>
            <Text>开具电子发票</Text>
          </Text>
          <View
            className={`${styles.switch} ${needInvoice ? styles.active : ''}`}
            onClick={() => setNeedInvoice(!needInvoice)}
          />
        </View>
        {needInvoice && (
          <View>
            <Input
              className={styles.invoiceInput}
              placeholder="请输入发票抬头"
              value={invoiceTitle}
              onInput={(e) => setInvoiceTitle(e.detail.value)}
            />
            <Input
              className={styles.invoiceInput}
              placeholder="请输入接收邮箱"
              value={invoiceEmail}
              onInput={(e) => setInvoiceEmail(e.detail.value)}
            />
          </View>
        )}
      </View>
    </View>

    <View className={styles.bottomBar}>
      <View className={styles.totalInfo}>
        <Text className={styles.totalLabel}>应付金额</Text>
        <Text className={styles.totalValue}>¥{finalAmount.toFixed(2)}</Text>
      </View>
      <Button
        className={`${styles.payBtn} ${payLoading ? styles.disabled : ''}`}
        onClick={handlePayment}
        disabled={payLoading}
      >
        {payLoading ? '支付中...' : '确认支付'}
      </Button>
    </View>

    {showSuccess && paidOrder && (
      <View className={styles.successModal}>
        <View className={styles.successContent}>
          <View className={styles.successIcon}>✅</View>
          <Text className={styles.successTitle}>支付成功</Text>
          <Text className={styles.successAmount}>¥{paidOrder.amount.toFixed(2)}</Text>
          <View className={styles.successInfo}>
            <Text>支付方式：{payMethod === 'balance' ? '余额支付' : payMethod === 'wechat' ? '微信支付' : '支付宝'}</Text>
            {paidOrder.invoiceId && (
              <Text>{"\n"}发票已开具，将发送至您的邮箱</Text>
            )}
          </View>
          <View className={styles.successButtons}>
            <Button className={`${styles.successBtn} ${styles.secondary}`} onClick={handleBackHome}>
              返回首页
            </Button>
            <Button className={`${styles.successBtn} ${styles.primary}`} onClick={handleViewOrders}>
              查看订单
            </Button>
          </View>
          {paidOrder.invoiceId && (
            <Button
              className={`${styles.successBtn} ${styles.secondary}`}
              onClick={handleViewInvoice}
              style={{ marginTop: 16, width: '100%' }}
            >
              查看发票
            </Button>
          )}
        </View>
      </View>
    )}
  </ScrollView>
  );
};

export default PaymentPage;
