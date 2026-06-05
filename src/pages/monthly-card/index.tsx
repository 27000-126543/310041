import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { View, Text, ScrollView } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import classnames from 'classnames';
import dayjs from 'dayjs';
import styles from './index.module.scss';
import { monthlyService } from '@/services/monthlyService';
import { parkingService } from '@/services/parkingService';
import { vehicleService } from '@/services/vehicleService';
import { authService } from '@/services/authService';
import { bookingService } from '@/services/bookingService';
import { ParkingLot, Vehicle, MonthlyCard } from '@/types';

type PackageType = 'monthly' | 'quarterly' | 'yearly';
type TabType = 'my' | 'buy';

const MonthlyCardPage: React.FC = () => {
  const [monthlyCards, setMonthlyCards] = useState<MonthlyCard[]>([]);
  const [parkingLots, setParkingLots] = useState<ParkingLot[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [user, setUser] = useState<any>(null);

  const [activeTab, setActiveTab] = useState<TabType>('my');
  const [selectedPackage, setSelectedPackage] = useState<PackageType>('monthly');
  const [selectedParking, setSelectedParking] = useState<ParkingLot | null>(null);
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [showParkingModal, setShowParkingModal] = useState(false);
  const [showVehicleModal, setShowVehicleModal] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [cardsRes, profileRes, vehiclesRes] = await Promise.all([
        monthlyService.list(),
        authService.getProfile(),
        vehicleService.list()
      ]);
      setMonthlyCards(cardsRes.cards || []);
      setUser(profileRes.user);
      setVehicles(vehiclesRes.vehicles || []);
    } catch (error) {
      console.error(error);
    }
  }, []);

  const loadParkingLots = useCallback(async () => {
    try {
      const res = await parkingService.getNearby(39.9042, 116.4074);
      setParkingLots(res.parkingLots || []);
    } catch (error) {
      console.error(error);
    }
  }, []);

  useDidShow(() => {
    loadData();
    monthlyService.checkExpiry().catch(() => {});
    bookingService.checkExpiry().catch(() => {});
  });

  useEffect(() => {
    loadParkingLots();
  }, []);

  const packages = useMemo(() => {
    const basePrice = selectedParking?.monthlyPrice || 300;
    return [
      {
        type: 'monthly' as PackageType,
        name: '月卡',
        duration: 30,
        price: basePrice,
        originalPrice: basePrice,
        saving: 0,
        features: ['30天有效期', '无限次进出', '优先预约'],
        recommended: false
      },
      {
        type: 'quarterly' as PackageType,
        name: '季卡',
        duration: 90,
        price: Math.round(basePrice * 2.8),
        originalPrice: basePrice * 3,
        saving: Math.round(basePrice * 0.2),
        features: ['90天有效期', '无限次进出', '优先预约', '专属客服'],
        recommended: true
      },
      {
        type: 'yearly' as PackageType,
        name: '年卡',
        duration: 365,
        price: Math.round(basePrice * 11),
        originalPrice: basePrice * 12,
        saving: Math.round(basePrice * 1),
        features: ['365天有效期', '无限次进出', '优先预约', '专属客服', '免费洗车2次/月'],
        recommended: false
      }
    ];
  }, [selectedParking]);

  const activeCards = useMemo(() => {
    return monthlyCards.filter(card => card.status === 'active' || card.status === 'expired');
  }, [monthlyCards]);

  const getCardStatusClass = useCallback((card: MonthlyCard) => {
    if (card.status === 'expired') return 'expired';
    if (card.remainingDays <= 3 && card.remainingDays > 0) return 'expiring';
    return 'active';
  }, []);

  const getCardStatusText = useCallback((card: MonthlyCard) => {
    if (card.status === 'expired') return '已过期';
    if (card.remainingDays <= 3 && card.remainingDays > 0) return '即将到期';
    return '使用中';
  }, []);

  const getPackageTypeText = useCallback((type: PackageType) => {
    const map = { monthly: '月卡', quarterly: '季卡', yearly: '年卡' };
    return map[type];
  }, []);

  const calculateEndDate = useCallback(() => {
    if (!selectedParking || !selectedVehicle) return null;

    const existingCard = monthlyCards.find(
      c => c.parkingId === selectedParking.id &&
           c.plateNumber === selectedVehicle.plateNumber &&
           c.status === 'active'
    );

    const startDate = existingCard ? dayjs(existingCard.endDate).add(1, 'day') : dayjs();
    const duration = packages.find(p => p.type === selectedPackage)?.duration || 30;
    return startDate.add(duration - 1, 'day');
  }, [selectedParking, selectedVehicle, selectedPackage, monthlyCards, packages]);

  const handlePurchase = useCallback(() => {
    if (!selectedParking || !selectedVehicle) {
      Taro.showToast({ title: '请选择停车场和车辆', icon: 'none' });
      return;
    }

    const pkg = packages.find(p => p.type === selectedPackage);
    if (!pkg) return;

    if (!user || user.balance < pkg.price) {
      Taro.showToast({ title: '余额不足，请先充值', icon: 'none' });
      return;
    }

    Taro.showModal({
      title: '确认购买',
      content: `确认购买${selectedParking.name}的${getPackageTypeText(selectedPackage)}？\n价格：¥${pkg.price}\n有效期至：${calculateEndDate()?.format('YYYY-MM-DD')}`,
      success: async (res) => {
        if (res.confirm) {
          try {
            const result = await monthlyService.purchase(selectedParking.id, selectedPackage, selectedVehicle.id);
            if (result.order?.status === 'paid' || result.card) {
              Taro.showToast({ title: '购买成功', icon: 'success' });
              setActiveTab('my');
              setSelectedPackage('monthly');
              setSelectedParking(null);
              setSelectedVehicle(null);
              loadData();
            } else {
              Taro.showToast({ title: '购买失败，请重试', icon: 'none' });
            }
          } catch {
            Taro.showToast({ title: '购买失败，请重试', icon: 'none' });
          }
        }
      }
    });
  }, [selectedParking, selectedVehicle, selectedPackage, packages, user, calculateEndDate, getPackageTypeText, loadData]);

  const handleRenew = useCallback((card: MonthlyCard) => {
    const parking = parkingLots.find(p => p.id === card.parkingId);
    const vehicle = vehicles.find(v => v.plateNumber === card.plateNumber);
    if (!parking || !vehicle) return;

    setSelectedParking(parking);
    setSelectedVehicle(vehicle);
    setSelectedPackage(card.type);
    setActiveTab('buy');
  }, [parkingLots, vehicles]);

  const canPurchase = selectedParking && selectedVehicle && user;

  return (
    <ScrollView className={styles.page} scrollY>
      <View className={styles.header}>
        <Text className={styles.headerTitle}>月卡中心</Text>
        <Text className={styles.headerDesc}>购买月卡，享受更多优惠</Text>
      </View>

      <View className={styles.tabs}>
        <Text
          className={classnames(styles.tab, activeTab === 'my' && styles.active)}
          onClick={() => setActiveTab('my')}
        >
          我的月卡
        </Text>
        <Text
          className={classnames(styles.tab, activeTab === 'buy' && styles.active)}
          onClick={() => setActiveTab('buy')}
        >
          购买月卡
        </Text>
      </View>

      {activeTab === 'my' && (
        <View className={styles.section}>
          <Text className={styles.sectionTitle}>我的月卡</Text>
          {activeCards.length === 0 ? (
            <View className={styles.emptyState}>
              <Text className={styles.emptyIcon}>💳</Text>
              <Text className={styles.emptyText}>暂无月卡，点击购买月卡享受优惠</Text>
            </View>
          ) : (
            <View className={styles.myCards}>
              {activeCards.map(card => {
                const totalDays = dayjs(card.endDate).diff(dayjs(card.startDate), 'day') + 1;
                const progress = (card.usedDays / totalDays) * 100;

                return (
                  <View
                    key={card.id}
                    className={classnames(styles.cardItem, styles[getCardStatusClass(card)])}
                  >
                    <View className={styles.cardHeader}>
                      <View>
                        <Text className={styles.cardName}>{card.parkingName}</Text>
                        <Text className={styles.cardType}>{getPackageTypeText(card.type)}</Text>
                      </View>
                      <Text className={classnames(styles.cardStatus, styles[getCardStatusClass(card)])}>
                        {getCardStatusText(card)}
                      </Text>
                    </View>

                    <View className={styles.cardInfo}>
                      <View className={styles.infoItem}>
                        <Text className={styles.infoLabel}>车牌号</Text>
                        <Text className={styles.infoValue}>{card.plateNumber}</Text>
                      </View>
                      <View className={styles.infoItem}>
                        <Text className={styles.infoLabel}>剩余天数</Text>
                        <Text className={styles.infoValue}>{card.remainingDays}天</Text>
                      </View>
                      <View className={styles.infoItem}>
                        <Text className={styles.infoLabel}>开始日期</Text>
                        <Text className={styles.infoValue}>{card.startDate}</Text>
                      </View>
                      <View className={styles.infoItem}>
                        <Text className={styles.infoLabel}>到期日期</Text>
                        <Text className={styles.infoValue}>{card.endDate}</Text>
                      </View>
                    </View>

                    {card.status === 'active' && (
                      <View className={styles.progressWrap}>
                        <View className={styles.progressBar}>
                          <View className={styles.progressFill} style={{ width: `${Math.min(100, progress)}%` }} />
                        </View>
                        <View className={styles.progressText}>
                          <Text>已使用 {card.usedDays} 天</Text>
                          <Text>共 {totalDays} 天</Text>
                        </View>
                      </View>
                    )}

                    {card.status !== 'expired' && (
                      <View className={styles.cardActions}>
                        <Text
                          className={classnames(styles.actionBtn, styles.primary)}
                          onClick={() => handleRenew(card)}
                        >
                          立即续费
                        </Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </View>
      )}

      {activeTab === 'buy' && (
        <View className={styles.section}>
          <Text className={styles.sectionTitle}>选择停车场</Text>
          <View className={styles.selectorSection}>
            <Text className={styles.selectorLabel}>停车场</Text>
            <View
              className={classnames(styles.selectorBox, selectedParking && styles.selected)}
              onClick={() => setShowParkingModal(true)}
            >
              {selectedParking ? (
                <Text className={styles.selectorValue}>{selectedParking.name}</Text>
              ) : (
                <Text className={styles.selectorPlaceholder}>请选择停车场</Text>
              )}
              <Text className={styles.selectorArrow}>›</Text>
            </View>
          </View>

          <View className={styles.selectorSection}>
            <Text className={styles.selectorLabel}>绑定车辆</Text>
            <View
              className={classnames(styles.selectorBox, selectedVehicle && styles.selected)}
              onClick={() => setShowVehicleModal(true)}
            >
              {selectedVehicle ? (
                <Text className={styles.selectorValue}>{selectedVehicle.plateNumber}</Text>
              ) : (
                <Text className={styles.selectorPlaceholder}>请选择车辆</Text>
              )}
              <Text className={styles.selectorArrow}>›</Text>
            </View>
          </View>

          {selectedParking && (
            <>
              <Text className={styles.sectionTitle}>选择套餐</Text>
              <View className={styles.packages}>
                {packages.map(pkg => (
                  <View
                    key={pkg.type}
                    className={classnames(
                      styles.packageCard,
                      selectedPackage === pkg.type && styles.selected,
                      pkg.recommended && styles.recommended
                    )}
                    onClick={() => setSelectedPackage(pkg.type)}
                  >
                    <View className={styles.packageHeader}>
                      <Text className={styles.packageName}>{pkg.name}</Text>
                      <Text className={styles.packagePrice}>
                        ¥{pkg.price}
                        <small>/{pkg.duration}天</small>
                      </Text>
                    </View>

                    <View className={styles.packageFeatures}>
                      {pkg.features.map((feature, index) => (
                        <Text key={index} className={styles.featureItem}>{feature}</Text>
                      ))}
                    </View>

                    {pkg.saving > 0 && (
                      <Text className={styles.packageSaving}>
                        立省 ¥{pkg.saving}（原价 ¥{pkg.originalPrice}）
                      </Text>
                    )}
                  </View>
                ))}
              </View>
            </>
          )}

          {calculateEndDate() && (
            <View style={{ marginTop: 32, padding: 24, background: 'rgba(0, 122, 255, 0.05)', borderRadius: 12 }}>
              <Text style={{ fontSize: 28, color: '#666' }}>
                有效期至：{calculateEndDate()?.format('YYYY-MM-DD')}
              </Text>
            </View>
          )}
        </View>
      )}

      {activeTab === 'buy' && (
        <View
          className={classnames(styles.purchaseBtn, !canPurchase && styles.disabled)}
          onClick={canPurchase ? handlePurchase : undefined}
        >
          {!selectedParking
            ? '请选择停车场'
            : !selectedVehicle
            ? '请选择车辆'
            : `立即购买 ¥${packages.find(p => p.type === selectedPackage)?.price || 0}`
          }
        </View>
      )}

      {showParkingModal && (
        <View className={styles.modalOverlay} onClick={() => setShowParkingModal(false)}>
          <View className={styles.modalContent} onClick={e => e.stopPropagation()}>
            <Text className={styles.modalTitle}>选择停车场</Text>
            {parkingLots.map(lot => (
              <View
                key={lot.id}
                className={classnames(styles.modalItem, selectedParking?.id === lot.id && styles.selected)}
                onClick={() => {
                  setSelectedParking(lot);
                  setShowParkingModal(false);
                }}
              >
                <View>
                  <Text className={styles.modalItemText}>{lot.name}</Text>
                  <Text className={styles.modalItemSub}>
                    ¥{lot.monthlyPrice || 300}/月 · {lot.address}
                  </Text>
                </View>
                {selectedParking?.id === lot.id && <Text>✓</Text>}
              </View>
            ))}
            <Text className={styles.modalClose} onClick={() => setShowParkingModal(false)}>
              取消
            </Text>
          </View>
        </View>
      )}

      {showVehicleModal && (
        <View className={styles.modalOverlay} onClick={() => setShowVehicleModal(false)}>
          <View className={styles.modalContent} onClick={e => e.stopPropagation()}>
            <Text className={styles.modalTitle}>选择车辆</Text>
            {vehicles.map(vehicle => (
              <View
                key={vehicle.id}
                className={classnames(styles.modalItem, selectedVehicle?.id === vehicle.id && styles.selected)}
                onClick={() => {
                  setSelectedVehicle(vehicle);
                  setShowVehicleModal(false);
                }}
              >
                <View>
                  <Text className={styles.modalItemText}>{vehicle.plateNumber}</Text>
                  <Text className={styles.modalItemSub}>
                    {vehicle.brand} {vehicle.model} · {vehicle.color}
                  </Text>
                </View>
                {selectedVehicle?.id === vehicle.id && <Text>✓</Text>}
              </View>
            ))}
            <Text className={styles.modalClose} onClick={() => setShowVehicleModal(false)}>
              取消
            </Text>
          </View>
        </View>
      )}
    </ScrollView>
  );
};

export default MonthlyCardPage;
