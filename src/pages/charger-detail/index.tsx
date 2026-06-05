import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { View, Text, ScrollView } from '@tarojs/components';
import Taro, { useDidShow, useDidHide } from '@tarojs/taro';
import classnames from 'classnames';
import dayjs from 'dayjs';
import styles from './index.module.scss';
import { chargingService } from '@/services/chargingService';
import { authService } from '@/services/authService';
import { bookingService } from '@/services/bookingService';
import { monthlyService } from '@/services/monthlyService';
import { ChargingStation } from '@/types';

type FilterType = 'all' | 'fast' | 'slow' | 'available';

const ChargerDetailPage: React.FC = () => {
  const [chargingStations, setChargingStations] = useState<ChargingStation[]>([]);
  const [currentCharging, setCurrentCharging] = useState<any>(null);
  const [user, setUser] = useState<any>(null);

  const [filter, setFilter] = useState<FilterType>('all');
  const [loading, setLoading] = useState(false);
  const [showScanModal, setShowScanModal] = useState(false);
  const [showEndModal, setShowEndModal] = useState(false);
  const [, setTick] = useState(0);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadChargingStations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await chargingService.getStations();
      setChargingStations(res.stations || []);
    } catch (error) {
      console.error(error);
      Taro.showToast({ title: '加载失败', icon: 'none' });
    } finally {
      setLoading(false);
    }
  }, []);

  const loadUserData = useCallback(async () => {
    try {
      const profileRes = await authService.getProfile();
      setUser(profileRes.user);
    } catch (error) {
      console.error(error);
    }
  }, []);

  useDidShow(() => {
    loadChargingStations();
    loadUserData();
    monthlyService.checkExpiry().catch(() => {});
    bookingService.checkExpiry().catch(() => {});

    timerRef.current = setInterval(() => {
      setTick(t => t + 1);
    }, 5000);
  });

  useDidHide(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  });

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const filteredStations = useMemo(() => {
    return chargingStations.filter(station => {
      if (filter === 'fast') return station.type === 'fast';
      if (filter === 'slow') return station.type === 'slow';
      if (filter === 'available') return station.status === 'available';
      return true;
    });
  }, [chargingStations, filter]);

  const stats = useMemo(() => {
    const available = chargingStations.filter(s => s.status === 'available').length;
    const charging = chargingStations.filter(s => s.status === 'charging').length;
    const offline = chargingStations.filter(s => s.status === 'offline').length;
    return { total: chargingStations.length, available, charging, offline };
  }, [chargingStations]);

  const chargingDuration = useMemo(() => {
    if (!currentCharging?.startTime) return { hours: 0, minutes: 0, seconds: 0 };
    const diff = dayjs().diff(dayjs(currentCharging.startTime), 'second');
    return {
      hours: Math.floor(diff / 3600),
      minutes: Math.floor((diff % 3600) / 60),
      seconds: diff % 60
    };
  }, [currentCharging]);

  const currentCost = useMemo(() => {
    if (!currentCharging || !currentCharging.chargedKwh) return 0;
    return Number((currentCharging.chargedKwh * currentCharging.pricePerKwh).toFixed(2));
  }, [currentCharging]);

  const getStatusText = useCallback((status: string) => {
    const map: Record<string, string> = {
      available: '空闲',
      charging: '充电中',
      offline: '离线',
      reserved: '已预约'
    };
    return map[status] || status;
  }, []);

  const getTypeText = useCallback((type: string) => {
    return type === 'fast' ? '快充' : '慢充';
  }, []);

  const handleScan = useCallback(() => {
    if (currentCharging) {
      Taro.showToast({ title: '您有正在进行的充电', icon: 'none' });
      return;
    }
    setShowScanModal(true);
  }, [currentCharging]);

  const handleStartCharging = useCallback(async (stationId: string) => {
    if (currentCharging) {
      Taro.showToast({ title: '您有正在进行的充电', icon: 'none' });
      return;
    }

    const station = chargingStations.find(s => s.id === stationId);
    if (!station) return;

    if (station.status !== 'available') {
      Taro.showToast({ title: '该充电桩不可用', icon: 'none' });
      return;
    }

    Taro.showModal({
      title: '确认充电',
      content: `确认开始使用${station.name}？\n类型：${getTypeText(station.type)}\n功率：${station.power}kW\n费率：¥${station.pricePerKwh}/度`,
      success: async (res) => {
        if (res.confirm) {
          try {
            const result = await chargingService.start(stationId);
            setCurrentCharging(result.session);
            Taro.showToast({ title: '充电已开始', icon: 'success' });
            setShowScanModal(false);
            loadChargingStations();
          } catch {
            Taro.showToast({ title: '开始充电失败', icon: 'none' });
          }
        }
      }
    });
  }, [currentCharging, chargingStations, getTypeText, loadChargingStations]);

  const handleEndCharging = useCallback(() => {
    if (!currentCharging) return;

    setShowEndModal(true);
  }, [currentCharging]);

  const confirmEndCharging = useCallback(async () => {
    try {
      const result = await chargingService.end();
      setCurrentCharging(null);
      Taro.showToast({ title: '充电已结束', icon: 'success' });
      setShowEndModal(false);
      loadChargingStations();
    } catch {
      Taro.showToast({ title: '结束充电失败', icon: 'none' });
    }
  }, [loadChargingStations]);

  const simulateScan = useCallback(() => {
    const available = chargingStations.filter(s => s.status === 'available');
    if (available.length === 0) {
      Taro.showToast({ title: '附近暂无可用充电桩', icon: 'none' });
      return;
    }
    const randomStation = available[Math.floor(Math.random() * available.length)];
    setShowScanModal(false);
    handleStartCharging(randomStation.id);
  }, [chargingStations, handleStartCharging]);

  const filterButtons = [
    { key: 'all', label: '全部' },
    { key: 'fast', label: '快充' },
    { key: 'slow', label: '慢充' },
    { key: 'available', label: '空闲' }
  ];

  return (
    <ScrollView className={styles.page} scrollY>
      <View className={styles.header}>
        <Text className={styles.headerTitle}>充电桩</Text>
        <Text className={styles.headerDesc}>
          共{stats.total}个 · 空闲{stats.available}个 · 充电中{stats.charging}个
        </Text>
      </View>

      <View className={styles.filterBar}>
        {filterButtons.map(btn => (
          <Text
            key={btn.key}
            className={classnames(styles.filterBtn, filter === btn.key && styles.active)}
            onClick={() => setFilter(btn.key as FilterType)}
          >
            {btn.label}
          </Text>
        ))}
      </View>

      {currentCharging && (
        <View className={styles.section}>
          <View className={styles.chargingSession}>
            <View className={styles.sessionHeader}>
              <View style={{ display: 'flex', alignItems: 'center' }}>
                <View className={styles.pulseDot} />
                <Text className={styles.sessionTitle}>{currentCharging.name}</Text>
              </View>
              <Text className={classnames(styles.chargerType, styles[currentCharging.type])}>
                {getTypeText(currentCharging.type)} · {currentCharging.power}kW
              </Text>
            </View>

            <View className={styles.sessionStats}>
              <View className={styles.sessionStat}>
                <Text className={styles.statValue}>
                  {String(chargingDuration.hours).padStart(2, '0')}:
                  {String(chargingDuration.minutes).padStart(2, '0')}:
                  {String(chargingDuration.seconds).padStart(2, '0')}
                </Text>
                <Text className={styles.statLabel}>充电时长</Text>
              </View>
              <View className={styles.sessionStat}>
                <Text className={styles.statValue}>
                  {currentCharging.chargedKwh?.toFixed(2) || '0.00'}
                </Text>
                <Text className={styles.statLabel}>已充电(kWh)</Text>
              </View>
              <View className={styles.sessionStat}>
                <Text className={styles.statValue}>{currentCharging.pricePerKwh}</Text>
                <Text className={styles.statLabel}>费率(元/度)</Text>
              </View>
            </View>

            <View className={styles.sessionCost}>
              <Text className={styles.costLabel}>预计费用</Text>
              <Text className={styles.costValue}>¥{currentCost.toFixed(2)}</Text>
            </View>

            <View className={styles.endChargingBtn} onClick={handleEndCharging}>
              <Text>结束充电</Text>
            </View>
          </View>
        </View>
      )}

      <View className={styles.section}>
        <Text className={styles.sectionTitle}>充电桩列表</Text>
        {loading ? (
          <View className={styles.emptyState}>
            <Text className={styles.emptyIcon}>🔄</Text>
            <Text className={styles.emptyText}>加载中...</Text>
          </View>
        ) : filteredStations.length === 0 ? (
          <View className={styles.emptyState}>
            <Text className={styles.emptyIcon}>🔌</Text>
            <Text className={styles.emptyText}>暂无符合条件的充电桩</Text>
          </View>
        ) : (
          <View className={styles.chargerList}>
            {filteredStations.map(station => (
              <View
                key={station.id}
                className={classnames(
                  styles.chargerCard,
                  styles[station.type],
                  station.status === 'offline' && styles.offline
                )}
              >
                <View className={styles.chargerHeader}>
                  <View>
                    <Text className={styles.chargerName}>{station.name}</Text>
                    <Text className={classnames(styles.chargerType, styles[station.type])}>
                      <Text className={styles.typeIcon}>{station.type === 'fast' ? '⚡' : '🔋'}</Text>
                      {getTypeText(station.type)} · {station.power}kW
                    </Text>
                  </View>
                  <Text className={classnames(styles.statusBadge, styles[station.status])}>
                    {getStatusText(station.status)}
                  </Text>
                </View>

                <View className={styles.chargerInfo}>
                  <View className={styles.infoItem}>
                    <Text className={styles.infoLabel}>充电费率</Text>
                    <Text className={styles.infoValue}>¥{station.pricePerKwh}/度</Text>
                  </View>
                  <View className={styles.infoItem}>
                    <Text className={styles.infoLabel}>服务费用</Text>
                    <Text className={styles.infoValue}>¥0.8/度</Text>
                  </View>
                </View>

                <View className={styles.chargerActions}>
                  {station.status === 'available' && !currentCharging ? (
                    <Text
                      className={classnames(styles.actionBtn, styles.primary)}
                      onClick={() => handleStartCharging(station.id)}
                    >
                      立即充电
                    </Text>
                  ) : station.status === 'charging' && currentCharging?.id === station.id ? (
                    <Text
                      className={classnames(styles.actionBtn, styles.secondary)}
                      onClick={handleEndCharging}
                    >
                      我的充电
                    </Text>
                  ) : (
                    <Text className={classnames(styles.actionBtn, styles.disabled)}>
                      {station.status === 'offline' ? '设备维护中' :
                       station.status === 'charging' ? '使用中' :
                       station.status === 'reserved' ? '已预约' : '不可用'}
                    </Text>
                  )}
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      {!currentCharging && (
        <View className={styles.scanBtn} onClick={handleScan}>
          <Text>📷</Text>
          <Text>扫码充电</Text>
        </View>
      )}

      {showScanModal && (
        <View className={styles.modalOverlay} onClick={(e) => e.stopPropagation()}>
          <View className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <Text className={styles.modalIcon}>📷</Text>
            <Text className={styles.modalTitle}>扫码充电</Text>
            <View className={styles.qrCode}>
              <Text>🔲</Text>
            </View>
            <Text className={styles.modalDesc}>
              请将摄像头对准充电桩上的二维码
            </Text>
            <View className={styles.modalActions}>
              <Text
                className={classnames(styles.modalBtn, styles.cancel)}
                onClick={() => setShowScanModal(false)}
              >
                取消
              </Text>
              <Text
                className={classnames(styles.modalBtn, styles.confirm)}
                onClick={simulateScan}
              >
                模拟扫码
              </Text>
            </View>
          </View>
        </View>
      )}

      {showEndModal && currentCharging && (
        <View className={styles.modalOverlay} onClick={(e) => e.stopPropagation()}>
          <View className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <Text className={styles.modalIcon}>⚡</Text>
            <Text className={styles.modalTitle}>确认结束充电</Text>
            <Text className={styles.modalDesc}>
              已充电 {currentCharging.chargedKwh?.toFixed(2) || '0.00'} 度
              {'\n'}
              预计费用 ¥{currentCost.toFixed(2)}
              {'\n'}
              将从您的余额中扣除
            </Text>
            <View className={styles.modalActions}>
              <Text
                className={classnames(styles.modalBtn, styles.cancel)}
                onClick={() => setShowEndModal(false)}
              >
                继续充电
              </Text>
              <Text
                className={classnames(styles.modalBtn, styles.confirm)}
                onClick={confirmEndCharging}
              >
                确认结束
              </Text>
            </View>
          </View>
        </View>
      )}
    </ScrollView>
  );
};

export default ChargerDetailPage;
