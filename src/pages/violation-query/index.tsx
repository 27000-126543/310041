import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { View, Text, ScrollView } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import classnames from 'classnames';
import styles from './index.module.scss';
import { violationService } from '@/services/violationService';
import { authService } from '@/services/authService';
import { vehicleService } from '@/services/vehicleService';
import { bookingService } from '@/services/bookingService';
import { monthlyService } from '@/services/monthlyService';
import { Vehicle, Violation } from '@/types';

const ViolationQueryPage: React.FC = () => {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [violations, setViolations] = useState<Violation[]>([]);
  const [user, setUser] = useState<any>(null);

  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [showPayModal, setShowPayModal] = useState(false);
  const [selectedViolation, setSelectedViolation] = useState<Violation | null>(null);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const loadInitialData = useCallback(async () => {
    try {
      const [vehiclesRes, profileRes] = await Promise.all([
        vehicleService.list(),
        authService.getProfile()
      ]);
      const vehicleList = vehiclesRes.vehicles || [];
      setVehicles(vehicleList);
      setUser(profileRes.user);
      if (vehicleList.length > 0) {
        setSelectedVehicle(vehicleList.find(v => v.isDefault) || vehicleList[0]);
      }
    } catch (error) {
      console.error(error);
    }
  }, []);

  useDidShow(() => {
    loadInitialData();
    monthlyService.checkExpiry().catch(() => {});
    bookingService.checkExpiry().catch(() => {});
  });

  const unpaidViolations = useMemo(() => {
    return violations.filter(v => v.status === 'unpaid' &&
      selectedVehicle && v.plateNumber === selectedVehicle.plateNumber
    );
  }, [violations, selectedVehicle]);

  const paidViolations = useMemo(() => {
    return violations.filter(v => v.status === 'paid' &&
      selectedVehicle && v.plateNumber === selectedVehicle.plateNumber
    );
  }, [violations, selectedVehicle]);

  const totalUnpaid = useMemo(() => {
    return unpaidViolations.reduce((sum, v) => sum + v.fineAmount, 0);
  }, [unpaidViolations]);

  const creditLevel = useMemo(() => {
    if (!user) return { level: 'excellent', text: '信用优秀' };
    if (user.creditScore >= 90) return { level: 'excellent', text: '信用优秀' };
    if (user.creditScore >= 75) return { level: 'good', text: '信用良好' };
    if (user.creditScore >= 60) return { level: 'medium', text: '信用一般' };
    return { level: 'low', text: '信用较差' };
  }, [user]);

  const handleQuery = useCallback(async () => {
    if (!selectedVehicle) {
      Taro.showToast({ title: '请选择车辆', icon: 'none' });
      return;
    }

    setLoading(true);
    try {
      const result = await violationService.query(selectedVehicle.plateNumber);
      const queryViolations = result.violations || [];
      setViolations(queryViolations);
      setHasSearched(true);
      if (queryViolations.length > 0) {
        Taro.showToast({ title: `查询到${queryViolations.length}条违章记录`, icon: 'none' });
      } else {
        Taro.showToast({ title: '暂无违章记录', icon: 'success' });
      }
    } catch (error) {
      console.error(error);
      Taro.showToast({ title: '查询失败，请重试', icon: 'none' });
    } finally {
      setLoading(false);
    }
  }, [selectedVehicle]);

  const handlePaySingle = useCallback((violation: Violation) => {
    if (!user || user.balance < violation.fineAmount) {
      Taro.showToast({ title: '余额不足，请先充值', icon: 'none' });
      return;
    }
    setSelectedViolation(violation);
    setShowPayModal(true);
  }, [user]);

  const handlePayAll = useCallback(() => {
    if (!user || user.balance < totalUnpaid) {
      Taro.showToast({ title: '余额不足，请先充值', icon: 'none' });
      return;
    }

    if (unpaidViolations.length === 0) {
      Taro.showToast({ title: '暂无待缴违章', icon: 'none' });
      return;
    }

    Taro.showModal({
      title: '确认代缴',
      content: `确认代缴${unpaidViolations.length}笔违章罚款？\n合计：¥${totalUnpaid.toFixed(2)}\n\n注意：每笔违章代缴将扣除5分信用分。`,
      success: async (res) => {
        if (res.confirm) {
          let successCount = 0;
          for (const v of unpaidViolations) {
            try {
              await violationService.pay(v.id);
              successCount++;
            } catch {}
          }
          if (successCount > 0) {
            Taro.showToast({ title: `成功代缴${successCount}笔`, icon: 'success' });
            handleQuery();
          } else {
            Taro.showToast({ title: '代缴失败', icon: 'none' });
          }
        }
      }
    });
  }, [unpaidViolations, totalUnpaid, user, handleQuery]);

  const confirmPaySingle = useCallback(async () => {
    if (!selectedViolation) return;

    try {
      await violationService.pay(selectedViolation.id);
      Taro.showToast({ title: '代缴成功', icon: 'success' });
      handleQuery();
    } catch {
      Taro.showToast({ title: '代缴失败', icon: 'none' });
    }
    setShowPayModal(false);
    setSelectedViolation(null);
  }, [selectedViolation, handleQuery]);

  const allViolations = useMemo(() => {
    if (!selectedVehicle) return violations;
    return violations.filter(v => v.plateNumber === selectedVehicle.plateNumber);
  }, [violations, selectedVehicle]);

  return (
    <ScrollView className={styles.page} scrollY>
      <View className={styles.header}>
        <Text className={styles.headerTitle}>违章查询</Text>
        <Text className={styles.headerDesc}>快速查询车辆违章记录，在线代缴</Text>
      </View>

      {user && (
        <View className={styles.creditCard}>
          <View className={styles.creditHeader}>
            <Text className={styles.creditLabel}>我的信用分</Text>
            <View style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <Text className={styles.creditScore}>{user.creditScore}</Text>
              <Text className={classnames(styles.creditLevel, styles[creditLevel.level])}>
                {creditLevel.text}
              </Text>
            </View>
          </View>
          <Text className={styles.creditDesc}>
            信用分影响您的预约权限和优惠活动。每笔违章代缴将扣除5分信用分，请遵守交通规则。
          </Text>
        </View>
      )}

      <View className={styles.searchSection}>
        <View className={styles.searchBox}>
          <Text className={styles.searchTitle}>选择查询车辆</Text>
          <ScrollView className={styles.vehicleSelector} scrollX>
            {vehicles.map(vehicle => (
              <View
                key={vehicle.id}
                className={classnames(styles.vehicleOption, selectedVehicle?.id === vehicle.id && styles.selected)}
                onClick={() => setSelectedVehicle(vehicle)}
              >
                <Text className={styles.vehiclePlate}>{vehicle.plateNumber}</Text>
                <Text className={styles.vehicleName}>{vehicle.brand} {vehicle.model}</Text>
              </View>
            ))}
          </ScrollView>
          <View className={styles.searchBtn} onClick={loading ? undefined : handleQuery}>
            <Text>{loading ? '🔄' : '🔍'}</Text>
            <Text>{loading ? '查询中...' : '查询违章'}</Text>
          </View>
        </View>
      </View>

      {hasSearched && (
        <>
          {unpaidViolations.length > 0 && (
            <View className={styles.section}>
              <Text className={styles.sectionTitle}>待缴罚款 ({unpaidViolations.length})</Text>
              <View className={styles.totalSection}>
                <View className={styles.totalRow}>
                  <Text className={styles.totalLabel}>违章笔数</Text>
                  <Text className={styles.totalValue}>{unpaidViolations.length} 笔</Text>
                </View>
                <View className={styles.totalRow}>
                  <Text className={styles.totalLabel}>扣分合计</Text>
                  <Text className={styles.totalValue}>
                    {unpaidViolations.reduce((sum, v) => sum + v.deductionPoints, 0)} 分
                  </Text>
                </View>
                <View className={styles.totalRow}>
                  <Text className={styles.totalLabel}>罚款合计</Text>
                  <Text className={classnames(styles.totalValue, styles.highlight)}>
                    ¥{totalUnpaid.toFixed(2)}
                  </Text>
                </View>
              </View>
              <View
                className={classnames(styles.payAllBtn, totalUnpaid <= 0 && styles.disabled)}
                onClick={totalUnpaid > 0 ? handlePayAll : undefined}
              >
                <Text>一键代缴 ¥{totalUnpaid.toFixed(2)}</Text>
              </View>
            </View>
          )}

          <View className={styles.section}>
            <Text className={styles.sectionTitle}>违章记录</Text>
            {allViolations.length === 0 ? (
              <View className={styles.emptyState}>
                <Text className={styles.emptyIcon}>✅</Text>
                <Text className={styles.emptyText}>暂无违章记录</Text>
                <Text className={styles.emptySubText}>请继续保持良好的驾驶习惯</Text>
              </View>
            ) : (
              <View className={styles.violationList}>
                {allViolations.map(violation => (
                  <View
                    key={violation.id}
                    className={classnames(styles.violationCard, violation.status === 'paid' && styles.paid)}
                  >
                    <View className={styles.violationHeader}>
                      <Text className={styles.violationType}>{violation.violationType}</Text>
                      <Text className={classnames(styles.violationStatus, styles[violation.status])}>
                        {violation.status === 'paid' ? '已缴纳' : '待缴纳'}
                      </Text>
                    </View>

                    <View className={styles.violationInfo}>
                      <View className={styles.infoItem}>
                        <Text className={styles.infoLabel}>违章时间</Text>
                        <Text className={styles.infoValue}>{violation.violationTime}</Text>
                      </View>
                      <View className={styles.infoItem}>
                        <Text className={styles.infoLabel}>违章地点</Text>
                        <Text className={styles.infoValue}>{violation.violationLocation}</Text>
                      </View>
                      <View className={styles.infoItem}>
                        <Text className={styles.infoLabel}>罚款金额</Text>
                        <Text className={styles.infoValue}>¥{violation.fineAmount}</Text>
                      </View>
                      <View className={styles.infoItem}>
                        <Text className={styles.infoLabel}>扣除积分</Text>
                        <Text className={styles.infoValue}>{violation.deductionPoints} 分</Text>
                      </View>
                    </View>

                    {violation.status === 'unpaid' && (
                      <View className={styles.violationActions}>
                        <Text
                          className={classnames(styles.actionBtn, styles.primary)}
                          onClick={() => handlePaySingle(violation)}
                        >
                          立即代缴
                        </Text>
                      </View>
                    )}

                    {violation.status === 'paid' && violation.paidAt && (
                      <View className={styles.violationActions}>
                        <Text className={classnames(styles.actionBtn, styles.secondary)}>
                          已缴纳 · {violation.paidAt}
                        </Text>
                      </View>
                    )}
                  </View>
                ))}
              </View>
            )}
          </View>
        </>
      )}

      {showPayModal && selectedViolation && (
        <View className={styles.modalOverlay} onClick={(e) => e.stopPropagation()}>
          <View className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <Text className={styles.modalTitle}>确认代缴</Text>
            <Text className={styles.modalDesc}>
              {selectedViolation.violationType}
              {'\n'}
              罚款金额：¥{selectedViolation.fineAmount.toFixed(2)}
              {'\n'}
              扣除积分：{selectedViolation.deductionPoints} 分
            </Text>
            <View className={styles.warningBox}>
              <Text className={styles.warningText}>
                ⚠️ 温馨提示：代缴违章将扣除5分信用分。信用分过低将影响您的预约权限。
              </Text>
            </View>
            <View className={styles.modalActions}>
              <Text
                className={classnames(styles.modalBtn, styles.cancel)}
                onClick={() => {
                  setShowPayModal(false);
                  setSelectedViolation(null);
                }}
              >
                取消
              </Text>
              <Text
                className={classnames(styles.modalBtn, styles.confirm)}
                onClick={confirmPaySingle}
              >
                确认代缴 ¥{selectedViolation.fineAmount.toFixed(2)}
              </Text>
            </View>
          </View>
        </View>
      )}
    </ScrollView>
  );
};

export default ViolationQueryPage;
