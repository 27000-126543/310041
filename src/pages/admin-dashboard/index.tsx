import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { View, Text, ScrollView, Picker } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import classnames from 'classnames';
import styles from './index.module.scss';
import { adminService } from '@/services/adminService';
import { parkingService } from '@/services/parkingService';
import { bookingService } from '@/services/bookingService';
import { monthlyService } from '@/services/monthlyService';
import { AdminDashboardData } from '@/types';

const AdminDashboardPage: React.FC = () => {
  const [parkingLots, setParkingLots] = useState<any[]>([]);
  const [selectedArea, setSelectedArea] = useState<string>('all');
  const [selectedTimeRange, setSelectedTimeRange] = useState<string>('today');
  const [activeTab, setActiveTab] = useState<'overview' | 'prediction' | 'parking'>('overview');
  const [dashboardData, setDashboardData] = useState<AdminDashboardData | null>(null);
  const [lastUpdate, setLastUpdate] = useState<string>('');
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const refreshData = useCallback(async () => {
    const filters = {
      area: selectedArea === 'all' ? undefined : selectedArea,
      timeRange: selectedTimeRange
    };
    try {
      const [dashRes, parkingsRes] = await Promise.all([
        adminService.getDashboard(filters),
        parkingService.getNearby(39.9042, 116.4074)
      ]);
      setDashboardData(dashRes.data);
      setParkingLots(parkingsRes.parkingLots || []);
      setLastUpdate(new Date().toLocaleTimeString());
    } catch (error) {
      console.error(error);
    }
  }, [selectedArea, selectedTimeRange]);

  useDidShow(() => {
    bookingService.checkExpiry().catch(() => {});
    monthlyService.checkExpiry().catch(() => {});
    refreshData();
  });

  useEffect(() => {
    timerRef.current = setInterval(() => {
      refreshData();
    }, 10000);
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [refreshData]);

  const areas = useMemo(() => {
    const areaSet = new Set<string>();
    parkingLots.forEach(lot => {
      const match = lot.address.match(/朝阳区|海淀区|东城区|西城区|丰台区/);
      if (match) areaSet.add(match[0]);
    });
    return ['all', ...Array.from(areaSet)];
  }, [parkingLots]);

  const timeRanges = [
    { value: 'today', label: '今日' },
    { value: 'week', label: '本周' },
    { value: 'month', label: '本月' }
  ];

  const handleExportReport = useCallback(async () => {
    try {
      const res = await adminService.getReport();
      const report = res.report;
      Taro.showModal({
        title: '月度运营报表',
        content: report,
        showCancel: true,
        cancelText: '关闭',
        confirmText: '复制',
        success: (modalRes) => {
          if (modalRes.confirm) {
            Taro.setClipboardData({
              data: report,
              success: () => {
                Taro.showToast({ title: '已复制到剪贴板', icon: 'success' });
              }
            });
          }
        }
      });
    } catch {
      Taro.showToast({ title: '导出报表失败', icon: 'none' });
    }
  }, []);

  const metricCards = useMemo(() => {
    if (!dashboardData) return [];
    return [
      {
        icon: '🅿️',
        label: '车位占用率',
        value: `${dashboardData.occupancyRate}%`,
        trend: dashboardData.occupancyRate > 70 ? 'up' : 'down',
        color: dashboardData.occupancyRate > 85 ? '#FF4D4F' : dashboardData.occupancyRate > 70 ? '#FA8C16' : '#52C41A'
      },
      {
        icon: '💰',
        label: '今日营收',
        value: `¥${dashboardData.todayRevenue.toFixed(2)}`,
        trend: 'up',
        color: '#1890FF'
      },
      {
        icon: '🔄',
        label: '周转率',
        value: `${dashboardData.turnoverRate}%`,
        trend: 'stable',
        color: '#722ED1'
      },
      {
        icon: '⚠️',
        label: '投诉率',
        value: `${dashboardData.complaintRate.toFixed(1)}%`,
        trend: dashboardData.complaintRate > 3 ? 'up' : 'down',
        color: dashboardData.complaintRate > 3 ? '#FF4D4F' : '#52C41A'
      },
      {
        icon: '⚡',
        label: '充电桩使用率',
        value: `${dashboardData.chargerUsageRate}%`,
        trend: 'up',
        color: '#13C2C2'
      },
      {
        icon: '👥',
        label: '活跃会员',
        value: dashboardData.activeMembers,
        trend: 'up',
        color: '#EB2F96'
      }
    ];
  }, [dashboardData]);

  const demandChartData = useMemo(() => {
    if (!dashboardData) return [];
    return dashboardData.predictions.demandForecast.map((value: number, hour: number) => ({
      hour: `${hour.toString().padStart(2, '0')}:00`,
      value,
      height: `${value}%`
    }));
  }, [dashboardData]);

  if (!dashboardData) {
    return (
      <ScrollView className={styles.page} scrollY>
        <View className={styles.emptyState}>
          <Text>数据加载中...</Text>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView className={styles.page} scrollY>
      <View className={styles.header}>
        <Text className={styles.headerTitle}>管理员看板</Text>
        <Text className={styles.updateTime}>更新于 {lastUpdate}</Text>
      </View>

      <View className={styles.filterSection}>
        <View className={styles.filterRow}>
          <View className={styles.filterItem}>
            <Text className={styles.filterLabel}>区域筛选</Text>
            <Picker
              mode='selector'
              range={areas}
              value={areas.indexOf(selectedArea)}
              onChange={(e) => setSelectedArea(areas[e.detail.value])}
            >
              <View className={styles.filterPicker}>
                <Text>{selectedArea === 'all' ? '全部区域' : selectedArea}</Text>
                <Text className={styles.pickerArrow}>▼</Text>
              </View>
            </Picker>
          </View>
          <View className={styles.filterItem}>
            <Text className={styles.filterLabel}>时间范围</Text>
            <View className={styles.timeRangeGroup}>
              {timeRanges.map(range => (
                <Text
                  key={range.value}
                  className={classnames(
                    styles.timeRangeBtn,
                    selectedTimeRange === range.value && styles.active
                  )}
                  onClick={() => setSelectedTimeRange(range.value)}
                >
                  {range.label}
                </Text>
              ))}
            </View>
          </View>
        </View>
      </View>

      <View className={styles.tabs}>
        <Text
          className={classnames(styles.tab, activeTab === 'overview' && styles.active)}
          onClick={() => setActiveTab('overview')}
        >
          实时概览
        </Text>
        <Text
          className={classnames(styles.tab, activeTab === 'prediction' && styles.active)}
          onClick={() => setActiveTab('prediction')}
        >
          预测建议
        </Text>
        <Text
          className={classnames(styles.tab, activeTab === 'parking' && styles.active)}
          onClick={() => setActiveTab('parking')}
        >
          停车场明细
        </Text>
      </View>

      {activeTab === 'overview' && (
        <>
          <View className={styles.metricsSection}>
            <Text className={styles.sectionTitle}>核心指标</Text>
            <View className={styles.metricsGrid}>
              {metricCards.map((metric, index) => (
                <View key={index} className={styles.metricCard}>
                  <View className={styles.metricHeader}>
                    <Text className={styles.metricIcon}>{metric.icon}</Text>
                    <Text className={classnames(styles.metricTrend, styles[metric.trend])}>
                      {metric.trend === 'up' ? '↑' : metric.trend === 'down' ? '↓' : '→'}
                    </Text>
                  </View>
                  <Text className={styles.metricValue} style={{ color: metric.color }}>
                    {metric.value}
                  </Text>
                  <Text className={styles.metricLabel}>{metric.label}</Text>
                </View>
              ))}
            </View>
          </View>

          <View className={styles.statsSection}>
            <Text className={styles.sectionTitle}>今日统计</Text>
            <View className={styles.statsRow}>
              <View className={styles.statItem}>
                <Text className={styles.statValue}>{dashboardData.todayOrders}</Text>
                <Text className={styles.statLabel}>今日订单</Text>
              </View>
              <View className={styles.statDivider} />
              <View className={styles.statItem}>
                <Text className={styles.statValue}>¥{dashboardData.monthRevenue.toFixed(0)}</Text>
                <Text className={styles.statLabel}>本月营收</Text>
              </View>
              <View className={styles.statDivider} />
              <View className={styles.statItem}>
                <Text className={styles.statValue}>{dashboardData.sharedTransactions}</Text>
                <Text className={styles.statLabel}>共享交易</Text>
              </View>
            </View>
          </View>

          <View className={styles.exportSection}>
            <View className={styles.exportBtn} onClick={handleExportReport}>
              <Text className={styles.exportIcon}>📊</Text>
              <Text className={styles.exportText}>导出月度运营报表</Text>
            </View>
          </View>
        </>
      )}

      {activeTab === 'prediction' && (
        <>
          <View className={styles.demandSection}>
            <Text className={styles.sectionTitle}>24小时需求预测</Text>
            <View className={styles.demandChart}>
              {demandChartData.map((item, index) => (
                <View key={index} className={styles.chartBarWrap}>
                  <View
                    className={classnames(
                      styles.chartBar,
                      item.value > 80 && styles.high,
                      item.value > 60 && item.value <= 80 && styles.medium
                    )}
                    style={{ height: item.height }}
                  />
                  <Text className={styles.chartLabel}>{item.hour.substring(0, 2)}</Text>
                </View>
              ))}
            </View>
            <View className={styles.peakHours}>
              <Text className={styles.peakLabel}>高峰时段预警：</Text>
              <View className={styles.peakTags}>
                {dashboardData.predictions.peakHours.map((hour: string, index: number) => (
                  <View key={index} className={styles.peakTag}>
                    <Text>{hour}</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>

          <View className={styles.priceSection}>
            <Text className={styles.sectionTitle}>动态定价建议</Text>
            {dashboardData.predictions.priceSuggestion.map((suggestion: any, index: number) => {
              const lot = parkingLots.find(l => l.id === suggestion.parkingId);
              return (
                <View key={index} className={styles.priceCard}>
                  <View className={styles.priceHeader}>
                    <Text className={styles.priceName}>{lot?.name || '停车场'}</Text>
                    <View className={classnames(
                      styles.priceBadge,
                      suggestion.suggestedPrice > (lot?.price || 0) && styles.up,
                      suggestion.suggestedPrice < (lot?.price || 0) && styles.down
                    )}>
                      <Text>
                        {suggestion.suggestedPrice > (lot?.price || 0) ? '建议涨价' :
                         suggestion.suggestedPrice < (lot?.price || 0) ? '建议降价' : '价格合理'}
                      </Text>
                    </View>
                  </View>
                  <View className={styles.priceRow}>
                    <View className={styles.priceItem}>
                      <Text className={styles.priceItemLabel}>当前价格</Text>
                      <Text className={styles.priceItemValue}>¥{lot?.price || 0}/小时</Text>
                    </View>
                    <View className={styles.priceArrow}>→</View>
                    <View className={styles.priceItem}>
                      <Text className={styles.priceItemLabel}>建议价格</Text>
                      <Text className={classnames(
                        styles.priceItemValue,
                        suggestion.suggestedPrice > (lot?.price || 0) && styles.up,
                        suggestion.suggestedPrice < (lot?.price || 0) && styles.down
                      )}>¥{suggestion.suggestedPrice}/小时</Text>
                    </View>
                  </View>
                  <Text className={styles.priceReason}>{suggestion.reason}</Text>
                </View>
              );
            })}
          </View>

          <View className={styles.aiSection}>
            <Text className={styles.sectionTitle}>🤖 AI运营建议</Text>
            <View className={styles.aiCard}>
              <View className={styles.aiItem}>
                <Text className={styles.aiIcon}>📈</Text>
                <View className={styles.aiContent}>
                  <Text className={styles.aiTitle}>增加高峰时段收入</Text>
                  <Text className={styles.aiDesc}>建议在{dashboardData.predictions.peakHours[0]}高峰时段，对核心商圈停车场实施溢价15-20%策略，预计可增加收入¥{(dashboardData.todayRevenue * 0.15).toFixed(2)}</Text>
                </View>
              </View>
              <View className={styles.aiItem}>
                <Text className={styles.aiIcon}>💡</Text>
                <View className={styles.aiContent}>
                  <Text className={styles.aiTitle}>优化充电桩运营</Text>
                  <Text className={styles.aiDesc}>当前充电桩使用率{dashboardData.chargerUsageRate}%，建议在12:00-14:00和18:00-20:00高峰时段推出充电优惠套餐，提升使用率10-15%</Text>
                </View>
              </View>
              <View className={styles.aiItem}>
                <Text className={styles.aiIcon}>🎯</Text>
                <View className={styles.aiContent}>
                  <Text className={styles.aiTitle}>提升会员活跃度</Text>
                  <Text className={styles.aiDesc}>当前活跃会员{dashboardData.activeMembers}人，建议针对月卡到期用户推出续费优惠，预计可提升续费率20%</Text>
                </View>
              </View>
            </View>
          </View>
        </>
      )}

      {activeTab === 'parking' && (
        <View className={styles.parkingSection}>
          <Text className={styles.sectionTitle}>停车场运营明细</Text>
          {parkingLots.map((lot, index) => {
            const occupancy = lot.totalSpots > 0
              ? Math.round(((lot.totalSpots - lot.availableSpots) / lot.totalSpots) * 100)
              : 0;
            return (
              <View key={index} className={styles.parkingCard}>
                <View className={styles.parkingHeader}>
                  <Text className={styles.parkingName}>{lot.name}</Text>
                  <View className={classnames(
                    styles.occupancyBadge,
                    occupancy > 85 && styles.high,
                    occupancy > 60 && occupancy <= 85 && styles.medium,
                    occupancy <= 60 && styles.low
                  )}>
                    <Text>{occupancy}%</Text>
                  </View>
                </View>
                <Text className={styles.parkingAddress}>{lot.address}</Text>
                <View className={styles.parkingStats}>
                  <View className={styles.parkingStat}>
                    <Text className={styles.parkingStatLabel}>总车位</Text>
                    <Text className={styles.parkingStatValue}>{lot.totalSpots}</Text>
                  </View>
                  <View className={styles.parkingStat}>
                    <Text className={styles.parkingStatLabel}>已占用</Text>
                    <Text className={styles.parkingStatValue}>{lot.totalSpots - lot.availableSpots}</Text>
                  </View>
                  <View className={styles.parkingStat}>
                    <Text className={styles.parkingStatLabel}>空闲</Text>
                    <Text className={styles.parkingStatValue}>{lot.availableSpots}</Text>
                  </View>
                  <View className={styles.parkingStat}>
                    <Text className={styles.parkingStatLabel}>价格</Text>
                    <Text className={styles.parkingStatValue}>¥{lot.price}/h</Text>
                  </View>
                </View>
                <View className={styles.occupancyBar}>
                  <View
                    className={classnames(
                      styles.occupancyFill,
                      occupancy > 85 && styles.high,
                      occupancy > 60 && occupancy <= 85 && styles.medium,
                      occupancy <= 60 && styles.low
                    )}
                    style={{ width: `${occupancy}%` }}
                  />
                </View>
                {lot.hasCharger && (
                  <View className={styles.chargerInfo}>
                    <Text className={styles.chargerIcon}>⚡</Text>
                    <Text className={styles.chargerText}>
                      充电桩 {lot.availableChargers || 0}/{lot.chargerCount || 0} 可用
                    </Text>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
};

export default AdminDashboardPage;
