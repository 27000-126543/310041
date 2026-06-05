import React, { useState, useEffect } from 'react';
import { View, Text, Button, ScrollView } from '@tarojs/components';
import Taro, { useRouter } from '@tarojs/taro';
import styles from './index.module.scss';
import { parkingService } from '@/services/parkingService';
import { vehicleService } from '@/services/vehicleService';
import { bookingService } from '@/services/bookingService';
import { ParkingLot, Vehicle, Booking, SpotType } from '@/types';

const BookingConfirmPage: React.FC = () => {
  const router = useRouter();
  const { parkingId } = router.params;

  const [parking, setParking] = useState<ParkingLot | null>(null);
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [selectedSpotType, setSelectedSpotType] = useState<SpotType>('standard');
  const [countdown, setCountdown] = useState<number>(900);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [createdBooking, setCreatedBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);

  const defaultVehicle = vehicles.find(v => v.isDefault);

  useEffect(() => {
    loadParkingDetail();
    loadVehicles();
    loadBookings();
  }, [parkingId]);

  useEffect(() => {
    if (defaultVehicle) {
      setSelectedVehicle(defaultVehicle);
    }
  }, [defaultVehicle]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 0) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const loadParkingDetail = async () => {
    if (!parkingId) return;

    setLoading(true);
    try {
      const res = await parkingService.getDetail(parkingId);
      setParking(res.parkingLot);
    } catch (error) {
      console.error(error);
      Taro.showToast({ title: '加载失败', icon: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const loadVehicles = async () => {
    try {
      const res = await vehicleService.list();
      setVehicles(res.vehicles);
    } catch (error) {
      console.error(error);
    }
  };

  const loadBookings = async () => {
    try {
      const res = await bookingService.list();
      setBookings(res.bookings);
    } catch (error) {
      console.error(error);
    }
  };

  const formatCountdown = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getCountdownClass = () => {
    if (countdown <= 60) return styles.urgent;
    if (countdown <= 180) return styles.warning;
    return '';
  };

  const getSpotPrice = () => {
    if (!parking) return 0;

    switch (selectedSpotType) {
      case 'charging':
        return parking.price + 2;
      case 'large':
        return parking.price * 1.5;
      case 'vip':
        return parking.price * 2;
      default:
        return parking.price;
    }
  };

  const getSpotAvailable = () => {
    if (!parking) return 0;

    switch (selectedSpotType) {
      case 'charging':
        return parking.availableChargers || 0;
      case 'large':
        return Math.floor(parking.availableSpots * 0.2);
      case 'vip':
        return Math.floor(parking.availableSpots * 0.1);
      default:
        return parking.availableSpots;
    }
  };

  const isSpotDisabled = (type: SpotType) => {
    if (!parking) return true;

    switch (type) {
      case 'charging':
        return !parking.hasCharger || (parking.availableChargers || 0) <= 0;
      default:
        return getSpotAvailable() <= 0;
    }
  };

  const handleConfirmBooking = async () => {
    if (!parking || !selectedVehicle) {
      Taro.showToast({ title: '请选择车辆', icon: 'none' });
      return;
    }

    if (getSpotAvailable() <= 0) {
      Taro.showToast({ title: '该类型车位已售罄', icon: 'none' });
      return;
    }

    const activeBooking = bookings.find(
      b => b.status === 'locked' && b.vehicleId === selectedVehicle.id
    );

    if (activeBooking) {
      Taro.showModal({
        title: '已有预约',
        content: '您当前有一个有效的预约，是否继续创建新的预约？',
        success: async (res) => {
          if (res.confirm) {
            await doBooking();
          }
        }
      });
      return;
    }

    await doBooking();
  };

  const doBooking = async () => {
    if (!parking || !selectedVehicle) return;

    setBookingLoading(true);
    try {
      const res = await bookingService.create(parking.id, selectedVehicle.id);
      const booking = res.booking;

      setCreatedBooking(booking);
      setShowSuccessModal(true);
    } catch (error) {
      console.error(error);
      Taro.showToast({ title: '预约失败', icon: 'error' });
    } finally {
      setBookingLoading(false);
    }
  };

  const handleModalViewOrders = () => {
    setShowSuccessModal(false);
    Taro.redirectTo({ url: '/pages/orders/index?tab=booking' });
  };

  const handleModalContinue = () => {
    setShowSuccessModal(false);
  };

  const handleCancel = () => {
    Taro.navigateBack();
  };

  const handleAddVehicle = () => {
    Taro.navigateTo({ url: '/pages/vehicle-manage/index?action=add' });
  };

  const spotTypes = [
    { type: 'standard' as SpotType, name: '标准车位', desc: '适合普通轿车', icon: '🚗' },
    { type: 'charging' as SpotType, name: '充电车位', desc: '电动汽车专用', icon: '⚡' },
    { type: 'large' as SpotType, name: '大型车位', desc: 'SUV/MPV专用', icon: '🚙' },
    { type: 'vip' as SpotType, name: 'VIP车位', desc: '宽敞便捷', icon: '👑' }
  ];

  if (loading) {
    return (
      <View className={styles.container}>
        <View className={styles.loading}>加载中...</View>
      </View>
    );
  }

  if (!parking) {
    return (
      <View className={styles.container}>
        <View className={styles.loading}>停车场不存在</View>
      </View>
    );
  }

  const spotPrice = getSpotPrice();
  const penaltyAmount = 5;

  return (
    <ScrollView className={styles.container} scrollY>
      <View className={styles.header}>
        <Text className={styles.headerTitle}>确认预约</Text>
        <Text className={styles.headerDesc}>请在 {formatCountdown(countdown)} 内完成确认</Text>
      </View>

      <View className={styles.section}>
        <Text className={styles.sectionTitle}>停车场信息</Text>
        <View className={styles.parkingInfo}>
          <View className={styles.parkingIcon}>🅿️</View>
          <View className={styles.parkingDetails}>
            <Text className={styles.parkingName}>{parking.name}</Text>
            <Text className={styles.parkingAddress}>{parking.address}</Text>
            <Text className={styles.parkingDistance}>距您 {parking.distance}km · 约{Math.ceil(parking.distance * 15)}分钟</Text>
          </View>
        </View>
        <View className={styles.infoGrid}>
          <View className={styles.infoItem}>
            <Text className={styles.infoLabel}>当前可用车位</Text>
            <Text className={`${styles.infoValue} ${parking.availableSpots < 30 ? styles.warning : styles.success}`}>
              {parking.availableSpots} 个
            </Text>
          </View>
          <View className={styles.infoItem}>
            <Text className={styles.infoLabel}>价格</Text>
            <Text className={styles.infoValue}>¥{parking.price}/小时</Text>
          </View>
        </View>
      </View>

      <View className={styles.countdownSection}>
        <Text className={styles.countdownTitle}>⏱️ 预约锁定倒计时</Text>
        <Text className={`${styles.countdownTimer} ${getCountdownClass()}`}>
          {formatCountdown(countdown)}
        </Text>
        <Text className={styles.countdownDesc}>
          请在倒计时结束前完成确认，超时车位将自动释放
        </Text>
      </View>

      <View className={styles.section}>
        <Text className={styles.sectionTitle}>选择车辆</Text>
        <View className={styles.vehicleSelector}>
          {vehicles.map((vehicle) => (
            <View
              key={vehicle.id}
              className={`${styles.vehicleOption} ${selectedVehicle?.id === vehicle.id ? styles.active : ''}`}
              onClick={() => setSelectedVehicle(vehicle)}
            >
              <View className={`${styles.vehicleRadio} ${selectedVehicle?.id === vehicle.id ? styles.active : ''}`} />
              <View className={styles.vehicleInfo}>
                <View>
                  <Text className={styles.vehiclePlate}>{vehicle.plateNumber}</Text>
                  {vehicle.isDefault && (
                    <Text className={styles.vehicleBadge}>默认</Text>
                  )}
                </View>
                <Text className={styles.vehicleDesc}>
                  {vehicle.color} {vehicle.brand} {vehicle.model}
                </Text>
              </View>
            </View>
          ))}
          <View className={styles.addVehicleBtn} onClick={handleAddVehicle}>
            <Text className={styles.addVehicleIcon}>+</Text>
            <Text>添加车辆</Text>
          </View>
        </View>
      </View>

      <View className={styles.section}>
        <Text className={styles.sectionTitle}>选择车位类型</Text>
        <View className={styles.spotTypeSelector}>
          {spotTypes.map((spot) => (
            <View
              key={spot.type}
              className={`${styles.spotTypeOption} ${selectedSpotType === spot.type ? styles.active : ''} ${isSpotDisabled(spot.type) ? styles.disabled : ''}`}
              onClick={() => !isSpotDisabled(spot.type) && setSelectedSpotType(spot.type)}
            >
              <View className={`${styles.spotTypeRadio} ${selectedSpotType === spot.type ? styles.active : ''}`} />
              <View className={styles.spotTypeInfo}>
                <Text className={styles.spotTypeName}>
                  {spot.icon} {spot.name}
                  {isSpotDisabled(spot.type) && ' (已售罄)'}
                </Text>
                <Text className={styles.spotTypeDesc}>
                  {spot.desc} · 剩余 {getSpotAvailable()} 个
                </Text>
              </View>
              <Text className={styles.spotTypePrice}>¥{spotPrice}/时</Text>
            </View>
          ))}
        </View>
      </View>

      <View className={styles.ruleSection}>
        <Text className={styles.ruleTitle}>
          <Text className={styles.ruleIcon}>⚠️</Text>
          预约规则
        </Text>
        <View className={styles.ruleList}>
          <View className={styles.ruleItem}>
            <Text className={styles.ruleDot}>•</Text>
            <Text>预约成功后，系统为您锁定车位15分钟，请在锁定时间内入场</Text>
          </View>
          <View className={styles.ruleItem}>
            <Text className={styles.ruleDot}>•</Text>
            <Text>超过15分钟未入场，预约自动取消，并扣除违约金 ¥{penaltyAmount}</Text>
          </View>
          <View className={styles.ruleItem}>
            <Text className={styles.ruleDot}>•</Text>
            <Text>如需取消预约，请在锁定时间内操作，不产生任何费用</Text>
          </View>
          <View className={styles.ruleItem}>
            <Text className={styles.ruleDot}>•</Text>
            <Text>月卡用户预约不收取违约金，但频繁爽约将影响信用分</Text>
          </View>
        </View>
      </View>

      <View className={styles.section}>
        <Text className={styles.sectionTitle}>费用明细</Text>
        <View className={styles.summarySection}>
          <View className={styles.summaryRow}>
            <Text>车位类型</Text>
            <Text className={styles.summaryValue}>
              {spotTypes.find(s => s.type === selectedSpotType)?.name}
            </Text>
          </View>
          <View className={styles.summaryRow}>
            <Text>计时价格</Text>
            <Text className={styles.summaryValue}>¥{spotPrice}/小时</Text>
          </View>
          <View className={styles.summaryRow}>
            <Text>预约锁定时长</Text>
            <Text className={styles.summaryValue}>15分钟</Text>
          </View>
          <View className={styles.summaryRow}>
            <Text>超时违约金</Text>
            <Text className={`${styles.summaryValue} ${styles.primary}`}>¥{penaltyAmount}</Text>
          </View>
          <View className={`${styles.summaryRow} ${styles.highlight}`}>
            <Text>预计费用（以实际停车时长为准）</Text>
            <Text className={`${styles.summaryValue} ${styles.primary}`}>¥{spotPrice}起</Text>
          </View>
        </View>
      </View>

      <View className={styles.bottomBar}>
        <View className={styles.priceDisplay}>
          <Text className={styles.priceLabel}>预计费用</Text>
          <Text className={styles.priceValue}>¥{spotPrice}<Text style={{ fontSize: '24rpx', fontWeight: 'normal' }}>/时起</Text></Text>
        </View>
        <Button className={styles.cancelBtn} onClick={handleCancel}>取消</Button>
        <Button
          className={`${styles.confirmBtn} ${bookingLoading || countdown <= 0 ? styles.disabled : ''}`}
          onClick={handleConfirmBooking}
          disabled={bookingLoading || countdown <= 0 || !selectedVehicle}
        >
          {bookingLoading ? '预约中...' : countdown <= 0 ? '预约已超时' : '确认预约'}
        </Button>
      </View>

      {showSuccessModal && createdBooking && (
        <View className={styles.modalOverlay}>
          <View className={styles.modalContent}>
            <View className={styles.modalIcon}>✅</View>
            <Text className={styles.modalTitle}>预约成功</Text>
            <View className={styles.modalInfo}>
              <Text className={styles.modalParking}>{parking.name}</Text>
              <Text className={styles.modalSpot}>
                车位号：{createdBooking.spotNumber} · {spotTypes.find(s => s.type === createdBooking.spotType)?.name}
              </Text>
              <Text className={styles.modalExpire}>
                请在 {new Date(createdBooking.expireTime).toLocaleTimeString()} 前入场
              </Text>
            </View>
            <View className={styles.modalButtons}>
              <Button className={`${styles.modalBtn} ${styles.secondary}`} onClick={handleModalContinue}>
                继续浏览
              </Button>
              <Button className={`${styles.modalBtn} ${styles.primary}`} onClick={handleModalViewOrders}>
                查看预约
              </Button>
            </View>
          </View>
        </View>
      )}
    </ScrollView>
  );
};

export default BookingConfirmPage;
