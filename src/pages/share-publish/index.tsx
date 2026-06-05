import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { View, Text, ScrollView, Input, Textarea } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import classnames from 'classnames';
import dayjs from 'dayjs';
import styles from './index.module.scss';
import { sharedService } from '@/services/sharedService';
import { authService } from '@/services/authService';
import { bookingService } from '@/services/bookingService';
import { monthlyService } from '@/services/monthlyService';
import { SharedParking } from '@/types';

type TabType = 'browse' | 'my' | 'rented';

const SharePublishPage: React.FC = () => {
  const [sharedParkings, setSharedParkings] = useState<SharedParking[]>([]);
  const [user, setUser] = useState<any>(null);

  const [activeTab, setActiveTab] = useState<TabType>('browse');
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [showRentModal, setShowRentModal] = useState(false);
  const [selectedParking, setSelectedParking] = useState<SharedParking | null>(null);
  const [rentFrom, setRentFrom] = useState(dayjs().format('YYYY-MM-DD'));
  const [rentTo, setRentTo] = useState(dayjs().add(1, 'day').format('YYYY-MM-DD'));

  const [publishForm, setPublishForm] = useState({
    address: '',
    spotNumber: '',
    pricePerDay: '',
    pricePerHour: '',
    availableFrom: dayjs().format('YYYY-MM-DD'),
    availableTo: dayjs().add(30, 'day').format('YYYY-MM-DD')
  });

  const loadData = useCallback(async () => {
    try {
      const [parkingsRes, profileRes] = await Promise.all([
        sharedService.getAvailable(),
        authService.getProfile()
      ]);
      setSharedParkings(parkingsRes.parkings || []);
      setUser(profileRes.user);
    } catch (error) {
      console.error(error);
    }
  }, []);

  useDidShow(() => {
    loadData();
    monthlyService.checkExpiry().catch(() => {});
    bookingService.checkExpiry().catch(() => {});
  });

  const availableParkings = useMemo(() => {
    return sharedParkings.filter(p => p.status === 'available' && user?.id !== p.ownerId);
  }, [sharedParkings, user]);

  const myParkings = useMemo(() => {
    return sharedParkings.filter(p => user?.id === p.ownerId);
  }, [sharedParkings, user]);

  const rentedParkings = useMemo(() => {
    return sharedParkings.filter(p => user?.id === p.renterId);
  }, [sharedParkings, user]);

  const stats = useMemo(() => {
    const myActive = myParkings.filter(p => p.status === 'rented');
    const myEarnings = myParkings.reduce((sum, p) => sum + (p.earnings || 0), 0);
    return {
      published: myParkings.length,
      activeRenting: myActive.length,
      totalEarnings: myEarnings
    };
  }, [myParkings]);

  const totalRentPrice = useMemo(() => {
    if (!selectedParking) return 0;
    const days = dayjs(rentTo).diff(dayjs(rentFrom), 'day') + 1;
    return days * selectedParking.pricePerDay;
  }, [selectedParking, rentFrom, rentTo]);

  const getStatusText = useCallback((status: string) => {
    const map: Record<string, string> = {
      available: '可租用',
      rented: '已租用',
      expired: '已过期'
    };
    return map[status] || status;
  }, []);

  const handlePublishInput = useCallback((field: keyof typeof publishForm, value: string) => {
    setPublishForm(prev => ({ ...prev, [field]: value }));
  }, []);

  const handlePublish = useCallback(async () => {
    const { address, spotNumber, pricePerDay, pricePerHour, availableFrom, availableTo } = publishForm;

    if (!address.trim()) {
      Taro.showToast({ title: '请输入详细地址', icon: 'none' });
      return;
    }

    if (!spotNumber.trim()) {
      Taro.showToast({ title: '请输入车位编号', icon: 'none' });
      return;
    }

    if (!pricePerDay || Number(pricePerDay) <= 0) {
      Taro.showToast({ title: '请输入有效的日租金', icon: 'none' });
      return;
    }

    if (dayjs(availableFrom).isAfter(dayjs(availableTo))) {
      Taro.showToast({ title: '开始日期不能晚于结束日期', icon: 'none' });
      return;
    }

    try {
      await sharedService.publish({
        address: address.trim(),
        availableTime: `${availableFrom}~${availableTo}`,
        price: Number(pricePerDay),
        description: spotNumber.trim()
      });
      Taro.showToast({ title: '发布成功', icon: 'success' });
      setShowPublishModal(false);
      setPublishForm({
        address: '',
        spotNumber: '',
        pricePerDay: '',
        pricePerHour: '',
        availableFrom: dayjs().format('YYYY-MM-DD'),
        availableTo: dayjs().add(30, 'day').format('YYYY-MM-DD')
      });
      loadData();
    } catch {
      Taro.showToast({ title: '发布失败，请重试', icon: 'none' });
    }
  }, [publishForm, loadData]);

  const handleRent = useCallback(() => {
    if (!selectedParking) return;

    if (dayjs(rentFrom).isAfter(dayjs(rentTo))) {
      Taro.showToast({ title: '开始日期不能晚于结束日期', icon: 'none' });
      return;
    }

    if (dayjs(rentFrom).isBefore(dayjs(selectedParking.availableFrom)) ||
        dayjs(rentTo).isAfter(dayjs(selectedParking.availableTo))) {
      Taro.showToast({ title: '租用日期需在可用范围内', icon: 'none' });
      return;
    }

    if (!user || user.balance < totalRentPrice) {
      Taro.showToast({ title: '余额不足，请先充值', icon: 'none' });
      return;
    }

    Taro.showModal({
      title: '确认租用',
      content: `确认租用${selectedParking.address}的车位？\n租期：${rentFrom} 至 ${rentTo}\n费用：¥${totalRentPrice}`,
      success: async (res) => {
        if (res.confirm) {
          try {
            await sharedService.rent(selectedParking.id, rentFrom, rentTo);
            Taro.showToast({ title: '租用成功', icon: 'success' });
            setShowRentModal(false);
            setSelectedParking(null);
            loadData();
          } catch {
            Taro.showToast({ title: '租用失败，请重试', icon: 'none' });
          }
        }
      }
    });
  }, [selectedParking, rentFrom, rentTo, totalRentPrice, user, loadData]);

  const handleSettle = useCallback((parkingId: string) => {
    Taro.showModal({
      title: '确认结算',
      content: '确认结算该车位的收益？收益将在扣除平台服务费后转入您的余额。',
      success: async (res) => {
        if (res.confirm) {
          try {
            await sharedService.settle(parkingId);
            Taro.showToast({ title: '结算成功', icon: 'success' });
            loadData();
          } catch {
            Taro.showToast({ title: '结算失败，请重试', icon: 'none' });
          }
        }
      }
    });
  }, [loadData]);

  const openRentModal = useCallback((parking: SharedParking) => {
    setSelectedParking(parking);
    setRentFrom(dayjs().format('YYYY-MM-DD'));
    setRentTo(dayjs().add(1, 'day').format('YYYY-MM-DD'));
    setShowRentModal(true);
  }, []);

  const renderParkingCard = useCallback((parking: SharedParking, isMine: boolean = false) => {
    const isRented = parking.status === 'rented';
    const canSettle = isMine && isRented && parking.earnings;

    return (
      <View
        key={parking.id}
        className={classnames(
          styles.parkingCard,
          styles[parking.status],
          isMine && styles.myParking
        )}
      >
        <View className={styles.cardHeader}>
          <View>
            <Text className={styles.cardTitle}>{parking.address}</Text>
            <Text className={styles.cardAddress}>车位编号：{parking.spotNumber}</Text>
          </View>
          <Text className={classnames(styles.statusBadge, styles[parking.status])}>
            {getStatusText(parking.status)}
          </Text>
        </View>

        <View className={styles.cardInfo}>
          <View className={styles.infoItem}>
            <Text className={styles.infoLabel}>日租金</Text>
            <Text className={styles.infoValue}>¥{parking.pricePerDay}</Text>
          </View>
          <View className={styles.infoItem}>
            <Text className={styles.infoLabel}>时租金</Text>
            <Text className={styles.infoValue}>¥{parking.pricePerHour.toFixed(1)}</Text>
          </View>
          <View className={styles.infoItem}>
            <Text className={styles.infoLabel}>可用开始</Text>
            <Text className={styles.infoValue}>{parking.availableFrom}</Text>
          </View>
          <View className={styles.infoItem}>
            <Text className={styles.infoLabel}>可用结束</Text>
            <Text className={styles.infoValue}>{parking.availableTo}</Text>
          </View>
        </View>

        {isMine ? (
          <>
            {parking.status === 'rented' && (
              <>
                <View className={styles.ownerInfo}>
                  <Text className={styles.ownerLabel}>租用人</Text>
                  <Text className={styles.ownerName}>
                    {parking.renterName}（{parking.rentedFrom} 至 {parking.rentedTo}）
                  </Text>
                </View>

                {parking.earnings && (
                  <View className={styles.earningsInfo}>
                    <View className={styles.earningsRow}>
                      <Text className={styles.earningsLabel}>租金总额</Text>
                      <Text className={styles.earningsValue}>¥{parking.earnings.toFixed(2)}</Text>
                    </View>
                    <View className={styles.earningsRow}>
                      <Text className={styles.earningsLabel}>平台服务费（10%）</Text>
                      <Text className={styles.earningsValue}>-¥{(parking.earnings * 0.1).toFixed(2)}</Text>
                    </View>
                    <View className={styles.earningsRow}>
                      <Text className={styles.earningsLabel}>预计收益</Text>
                      <Text className={classnames(styles.earningsValue, styles.success)}>
                        ¥{(parking.earnings * 0.9).toFixed(2)}
                      </Text>
                    </View>
                  </View>
                )}
              </>
            )}
          </>
        ) : (
          <>
            {parking.status === 'rented' && parking.renterName && (
              <View className={styles.ownerInfo}>
                <Text className={styles.ownerLabel}>车位业主</Text>
                <Text className={styles.ownerName}>{parking.ownerName}</Text>
              </View>
            )}

            {parking.status === 'available' && (
              <View className={styles.ownerInfo}>
                <Text className={styles.ownerLabel}>车位业主</Text>
                <Text className={styles.ownerName}>{parking.ownerName} · {parking.ownerPhone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2')}</Text>
              </View>
            )}
          </>
        )}

        <View className={styles.cardActions}>
          {!isMine && parking.status === 'available' && (
            <Text
              className={classnames(styles.actionBtn, styles.primary)}
              onClick={() => openRentModal(parking)}
            >
              立即租用
            </Text>
          )}
          {canSettle && (
            <Text
              className={classnames(styles.actionBtn, styles.primary)}
              onClick={() => handleSettle(parking.id)}
            >
              结算收益
            </Text>
          )}
          {isMine && parking.status === 'available' && (
            <Text className={classnames(styles.actionBtn, styles.secondary)}>
              等待租用
            </Text>
          )}
          {!isMine && parking.status === 'rented' && parking.renterId === user?.id && (
            <Text className={classnames(styles.actionBtn, styles.warning)}>
              租用中
            </Text>
          )}
        </View>
      </View>
    );
  }, [getStatusText, openRentModal, handleSettle, user]);

  return (
    <ScrollView className={styles.page} scrollY>
      <View className={styles.header}>
        <Text className={styles.headerTitle}>共享车位</Text>
        <Text className={styles.headerDesc}>发布闲置车位，赚取额外收益</Text>
      </View>

      <View className={styles.tabs}>
        <Text
          className={classnames(styles.tab, activeTab === 'browse' && styles.active)}
          onClick={() => setActiveTab('browse')}
        >
          可租车位
        </Text>
        <Text
          className={classnames(styles.tab, activeTab === 'my' && styles.active)}
          onClick={() => setActiveTab('my')}
        >
          我的发布
        </Text>
        <Text
          className={classnames(styles.tab, activeTab === 'rented' && styles.active)}
          onClick={() => setActiveTab('rented')}
        >
          我的租用
        </Text>
      </View>

      {activeTab === 'my' && (
        <View className={styles.section}>
          <View className={styles.statsRow}>
            <View className={styles.statCard}>
              <Text className={styles.statValue}>{stats.published}</Text>
              <Text className={styles.statLabel}>已发布</Text>
            </View>
            <View className={styles.statCard}>
              <Text className={styles.statValue}>{stats.activeRenting}</Text>
              <Text className={styles.statLabel}>出租中</Text>
            </View>
            <View className={styles.statCard}>
              <Text className={styles.statValue}>¥{stats.totalEarnings.toFixed(0)}</Text>
              <Text className={styles.statLabel}>总收益</Text>
            </View>
          </View>
        </View>
      )}

      <View className={styles.section}>
        {activeTab === 'browse' && (
          <>
            <Text className={styles.sectionTitle}>可租用车位</Text>
            {availableParkings.length === 0 ? (
              <View className={styles.emptyState}>
                <Text className={styles.emptyIcon}>🔍</Text>
                <Text className={styles.emptyText}>暂无可用的共享车位</Text>
                <Text className={styles.emptyAction} onClick={() => setActiveTab('my')}>
                  去发布我的车位 →
                </Text>
              </View>
            ) : (
              <View className={styles.parkingList}>
                {availableParkings.map(parking => renderParkingCard(parking, false))}
              </View>
            )}
          </>
        )}

        {activeTab === 'my' && (
          <>
            <Text className={styles.sectionTitle}>我发布的车位</Text>
            {myParkings.length === 0 ? (
              <View className={styles.emptyState}>
                <Text className={styles.emptyIcon}>🏠</Text>
                <Text className={styles.emptyText}>您还没有发布车位</Text>
                <Text className={styles.emptyAction} onClick={() => setShowPublishModal(true)}>
                  立即发布 →
                </Text>
              </View>
            ) : (
              <View className={styles.parkingList}>
                {myParkings.map(parking => renderParkingCard(parking, true))}
              </View>
            )}
          </>
        )}

        {activeTab === 'rented' && (
          <>
            <Text className={styles.sectionTitle}>我租用的车位</Text>
            {rentedParkings.length === 0 ? (
              <View className={styles.emptyState}>
                <Text className={styles.emptyIcon}>🚗</Text>
                <Text className={styles.emptyText}>您还没有租用任何车位</Text>
                <Text className={styles.emptyAction} onClick={() => setActiveTab('browse')}>
                  去寻找车位 →
                </Text>
              </View>
            ) : (
              <View className={styles.parkingList}>
                {rentedParkings.map(parking => renderParkingCard(parking, false))}
              </View>
            )}
          </>
        )}
      </View>

      {activeTab === 'my' && (
        <View className={styles.addBtn} onClick={() => setShowPublishModal(true)}>
          <Text>+ 发布车位</Text>
        </View>
      )}

      {showPublishModal && (
        <View className={styles.modalOverlay} onClick={(e) => e.stopPropagation()}>
          <View className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <Text className={styles.modalTitle}>发布共享车位</Text>

            <View className={styles.formGroup}>
              <Text className={styles.formLabel}>详细地址</Text>
              <Input
                className={styles.formInput}
                placeholder="如：朝阳区建国路88号院地下车库"
                placeholderClass="input-placeholder"
                value={publishForm.address}
                onInput={(e) => handlePublishInput('address', e.detail.value)}
              />
            </View>

            <View className={styles.formGroup}>
              <Text className={styles.formLabel}>车位编号</Text>
              <Input
                className={styles.formInput}
                placeholder="如：B1-123、A-088"
                placeholderClass="input-placeholder"
                value={publishForm.spotNumber}
                onInput={(e) => handlePublishInput('spotNumber', e.detail.value)}
              />
            </View>

            <View className={styles.formRow}>
              <View className={styles.formGroup}>
                <Text className={styles.formLabel}>日租金（元）</Text>
                <Input
                  className={styles.formInput}
                  type="digit"
                  placeholder="如：50"
                  placeholderClass="input-placeholder"
                  value={publishForm.pricePerDay}
                  onInput={(e) => handlePublishInput('pricePerDay', e.detail.value)}
                />
              </View>
              <View className={styles.formGroup}>
                <Text className={styles.formLabel}>时租金（元）</Text>
                <Input
                  className={styles.formInput}
                  type="digit"
                  placeholder="如：5"
                  placeholderClass="input-placeholder"
                  value={publishForm.pricePerHour}
                  onInput={(e) => handlePublishInput('pricePerHour', e.detail.value)}
                />
              </View>
            </View>

            <View className={styles.formGroup}>
              <Text className={styles.formLabel}>可用时间段</Text>
              <View className={styles.datePicker}>
                <View className={classnames(styles.dateInput, publishForm.availableFrom && styles.selected)}>
                  <Text>{publishForm.availableFrom}</Text>
                  <Text>📅</Text>
                </View>
                <Text style={{ alignSelf: 'center', color: '#999' }}>至</Text>
                <View className={classnames(styles.dateInput, publishForm.availableTo && styles.selected)}>
                  <Text>{publishForm.availableTo}</Text>
                  <Text>📅</Text>
                </View>
              </View>
            </View>

            <View className={styles.modalActions}>
              <Text
                className={classnames(styles.modalBtn, styles.cancel)}
                onClick={() => setShowPublishModal(false)}
              >
                取消
              </Text>
              <Text
                className={classnames(styles.modalBtn, styles.confirm)}
                onClick={handlePublish}
              >
                确认发布
              </Text>
            </View>
          </View>
        </View>
      )}

      {showRentModal && selectedParking && (
        <View className={styles.modalOverlay} onClick={(e) => e.stopPropagation()}>
          <View className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <Text className={styles.modalTitle}>租用车位</Text>

            <View className={styles.ownerInfo}>
              <Text className={styles.ownerLabel}>车位信息</Text>
              <Text className={styles.ownerName}>
                {selectedParking.address} · {selectedParking.spotNumber}
              </Text>
            </View>

            <View className={styles.formGroup}>
              <Text className={styles.formLabel}>租用时间段</Text>
              <View className={styles.rentPeriod}>
                <View className={classnames(styles.rentDate, rentFrom && styles.selected)}>
                  <Text>{rentFrom}</Text>
                  <Text>📅</Text>
                </View>
                <Text className={styles.rentArrow}>→</Text>
                <View className={classnames(styles.rentDate, rentTo && styles.selected)}>
                  <Text>{rentTo}</Text>
                  <Text>📅</Text>
                </View>
              </View>
              <Text style={{ fontSize: 24, color: '#999', marginTop: 8 }}>
                可用范围：{selectedParking.availableFrom} 至 {selectedParking.availableTo}
              </Text>
            </View>

            <View className={styles.cardInfo}>
              <View className={styles.infoItem}>
                <Text className={styles.infoLabel}>日租金</Text>
                <Text className={styles.infoValue}>¥{selectedParking.pricePerDay}</Text>
              </View>
              <View className={styles.infoItem}>
                <Text className={styles.infoLabel}>租用天数</Text>
                <Text className={styles.infoValue}>
                  {dayjs(rentTo).diff(dayjs(rentFrom), 'day') + 1}天
                </Text>
              </View>
            </View>

            <View className={styles.totalPrice}>
              <Text className={styles.totalPriceLabel}>应付金额</Text>
              <Text className={styles.totalPriceValue}>¥{totalRentPrice.toFixed(2)}</Text>
            </View>

            <View className={styles.modalActions}>
              <Text
                className={classnames(styles.modalBtn, styles.cancel)}
                onClick={() => {
                  setShowRentModal(false);
                  setSelectedParking(null);
                }}
              >
                取消
              </Text>
              <Text
                className={classnames(styles.modalBtn, styles.confirm)}
                onClick={handleRent}
              >
                确认租用
              </Text>
            </View>
          </View>
        </View>
      )}
    </ScrollView>
  );
};

export default SharePublishPage;
