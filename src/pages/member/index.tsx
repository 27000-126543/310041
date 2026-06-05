import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { View, Text, ScrollView } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import classnames from 'classnames';
import styles from './index.module.scss';
import { authService } from '@/services/authService';
import { orderService } from '@/services/orderService';
import { bookingService } from '@/services/bookingService';
import { monthlyService } from '@/services/monthlyService';
import { memberBenefits } from '@/data/member';

const MemberPage: React.FC = () => {
  const [user, setUser] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);

  const loadData = useCallback(async () => {
    try {
      const [profileRes, ordersRes] = await Promise.all([
        authService.getProfile(),
        orderService.list()
      ]);
      setUser(profileRes.user);
      setOrders(ordersRes.orders || []);
    } catch (error) {
      console.error(error);
    }
  }, []);

  useDidShow(() => {
    loadData();
    bookingService.checkExpiry().catch(() => {});
    monthlyService.checkExpiry().catch(() => {});
  });

  const levelNames: Record<string, string> = {
    basic: '普卡会员',
    silver: '银卡会员',
    gold: '金卡会员'
  };

  const levelIcons = {
    basic: '🥉',
    silver: '🥈',
    gold: '🥇'
  };

  const getLevelConfig = useCallback((level: string) => {
    return memberBenefits.find(b => b.level === level) || memberBenefits[0];
  }, []);

  const memberData = useMemo(() => {
    if (!user) return null;

    const currentLevel = user.level;
    const currentConfig = getLevelConfig(currentLevel);
    const nextLevel = currentLevel === 'gold' ? null :
      currentLevel === 'silver' ? getLevelConfig('gold') : getLevelConfig('silver');

    const totalPoints = user.totalSpent + user.totalParkingTimes * 10;
    const nextLevelPoints = nextLevel ?
      Math.min(nextLevel.minSpent, nextLevel.minTimes * 10) : totalPoints;
    const progress = nextLevel ?
      Math.min(100, (totalPoints / nextLevelPoints) * 100) : 100;
    const pointsNeeded = nextLevel ? Math.max(0, nextLevelPoints - totalPoints) : 0;

    const currentBenefits = [
      { icon: '💰', name: '停车折扣', value: `${Math.round((1 - currentConfig.discount) * 100)}%off` },
      { icon: '⏰', name: '免费时长', value: `${currentConfig.freeMinutes}分钟` },
      { icon: '🎯', name: '信用分', value: `${user.creditScore}分` },
      { icon: '🎫', name: '优先预约', value: currentConfig.priorityBooking ? '已开通' : '未开通' }
    ];

    const recentOrders = orders.filter(o => o.type === 'parking' || o.type === 'charging').slice(0, 5);

    return {
      level: currentLevel,
      levelName: levelNames[currentLevel],
      totalPoints,
      nextLevelPoints,
      progress,
      pointsNeeded,
      currentBenefits,
      discount: currentConfig.discount,
      freeMinutes: currentConfig.freeMinutes,
      priorityBooking: currentConfig.priorityBooking,
      recentOrders
    };
  }, [user, getLevelConfig, orders]);

  const handleUpgrade = useCallback(() => {
    if (!memberData || !memberData.pointsNeeded) return;
    Taro.showToast({
      title: `再消费¥${memberData.pointsNeeded.toFixed(0)}或停车${Math.ceil(memberData.pointsNeeded / 10)}次即可升级`,
      icon: 'none',
      duration: 3000
    });
  }, [memberData]);

  if (!user || !memberData) {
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
      <View className={styles.memberHeader}>
        <View className={styles.levelCard}>
          <View className={styles.levelRow}>
            <View className={styles.levelBadge}>
              <Text className={styles.levelIcon}>{levelIcons[memberData.level]}</Text>
              <Text className={styles.levelName}>{memberData.levelName}</Text>
            </View>
            <Text className={styles.levelTip}>
              {memberData.pointsNeeded > 0
                ? `距下一等级还需 ${memberData.pointsNeeded.toFixed(0)} 成长值`
                : '已达最高等级'}
            </Text>
          </View>
          <View className={styles.progressWrap}>
            <View className={styles.progressBar}>
              <View
                className={classnames(styles.progressFill, styles[memberData.level])}
                style={{ width: `${memberData.progress}%` }}
              />
            </View>
            <View className={styles.progressText}>
              <Text>成长值 {memberData.totalPoints.toFixed(0)}</Text>
              <Text>{memberData.nextLevelPoints.toFixed(0)}</Text>
            </View>
          </View>
          {memberData.pointsNeeded > 0 && (
            <View className={styles.upgradeBtn} onClick={handleUpgrade}>
              <Text>查看升级攻略</Text>
            </View>
          )}
        </View>

        <View className={styles.statsRow}>
          <View className={styles.statItem}>
            <Text className={styles.statValue}>{user.totalParkingTimes}</Text>
            <Text className={styles.statLabel}>停车次数</Text>
          </View>
          <View className={styles.statItem}>
            <Text className={styles.statValue}>¥{user.totalSpent.toFixed(2)}</Text>
            <Text className={styles.statLabel}>累计消费</Text>
          </View>
          <View className={styles.statItem}>
            <Text className={styles.statValue}>{user.creditScore}</Text>
            <Text className={styles.statLabel}>信用分</Text>
          </View>
        </View>
      </View>

      <View className={styles.benefitsSection}>
        <Text className={styles.sectionTitle}>我的权益</Text>
        <View className={styles.benefitsGrid}>
          {memberData.currentBenefits.map((item, index) => (
            <View key={index} className={styles.benefitItem}>
              <Text className={styles.benefitIcon}>{item.icon}</Text>
              <Text className={styles.benefitName}>{item.name}</Text>
              <Text className={styles.benefitValue}>{item.value}</Text>
            </View>
          ))}
        </View>
      </View>

      <View className={styles.privilegeSection}>
        <Text className={styles.sectionTitle}>专属特权</Text>
        <View className={styles.privilegeList}>
          <View className={styles.privilegeItem}>
            <View className={styles.privilegeIcon}>🎁</View>
            <View className={styles.privilegeInfo}>
              <Text className={styles.privilegeName}>生日礼包</Text>
              <Text className={styles.privilegeDesc}>生日当月赠送50元停车优惠券</Text>
            </View>
            <Text className={styles.privilegeStatus}>
              {memberData.level === 'basic' ? '升级解锁' : '已拥有'}
            </Text>
          </View>
          <View className={styles.privilegeItem}>
            <View className={styles.privilegeIcon}>🎯</View>
            <View className={styles.privilegeInfo}>
              <Text className={styles.privilegeName}>优先预约</Text>
              <Text className={styles.privilegeDesc}>高峰时段优先锁定车位</Text>
            </View>
            <Text className={styles.privilegeStatus}>
              {memberData.priorityBooking ? '已拥有' : '升级解锁'}
            </Text>
          </View>
          <View className={styles.privilegeItem}>
            <View className={styles.privilegeIcon}>💎</View>
            <View className={styles.privilegeInfo}>
              <Text className={styles.privilegeName}>专属客服</Text>
              <Text className={styles.privilegeDesc}>7x24小时一对一专属服务</Text>
            </View>
            <Text className={styles.privilegeStatus}>
              {memberData.level === 'gold' ? '已拥有' : '升级解锁'}
            </Text>
          </View>
        </View>
      </View>

      <View className={styles.levelsSection}>
        <Text className={styles.sectionTitle}>会员等级</Text>
        {memberBenefits.map((level, index) => (
          <View
            key={index}
            className={classnames(styles.levelCardItem, level.level === memberData.level && styles.current)}
          >
            <View className={styles.levelCardHeader}>
              <View className={styles.levelCardName}>
                <Text>{levelIcons[level.level]}</Text>
                <Text>{level.name}</Text>
                {level.level === memberData.level && (
                  <View className={styles.currentBadge}>当前</View>
                )}
              </View>
            </View>
            <Text className={styles.levelRequirement}>
              累计消费 ¥{level.minSpent} 或停车 {level.minTimes} 次即可升级
            </Text>
            <View className={styles.levelBenefits}>
              <Text className={styles.levelBenefit}>折扣 {Math.round((1 - level.discount) * 100)}%off</Text>
              <Text className={styles.levelBenefit}>免费{level.freeMinutes}分钟</Text>
              <Text className={styles.levelBenefit}>{level.priorityBooking ? '优先预约' : ''}</Text>
            </View>
          </View>
        ))}
      </View>

      <View className={styles.progressSection}>
        <Text className={styles.sectionTitle}>升级进度</Text>
        <View className={styles.progressCard}>
          <View className={styles.progressItem}>
            <Text className={styles.progressLabel}>消费金额进度</Text>
            <View className={styles.progressBarSmall}>
              <View
                className={classnames(styles.progressFill, styles[memberData.level])}
                style={{ width: `${Math.min(100, (user.totalSpent / 5000) * 100)}%` }}
              />
            </View>
            <Text className={styles.progressTextSmall}>
              ¥{user.totalSpent.toFixed(2)} / ¥5000
            </Text>
          </View>
          <View className={styles.progressItem}>
            <Text className={styles.progressLabel}>停车次数进度</Text>
            <View className={styles.progressBarSmall}>
              <View
                className={classnames(styles.progressFill, styles[memberData.level])}
                style={{ width: `${Math.min(100, (user.totalParkingTimes / 200) * 100)}%` }}
              />
            </View>
            <Text className={styles.progressTextSmall}>
              {user.totalParkingTimes} / 200 次
            </Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
};

export default MemberPage;
