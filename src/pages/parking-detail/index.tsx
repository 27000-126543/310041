import React, { useState, useEffect } from 'react';
import { View, Text, Image, Button, ScrollView } from '@tarojs/components';
import Taro, { useRouter } from '@tarojs/taro';
import styles from './index.module.scss';
import { parkingService } from '@/services/parkingService';
import { vehicleService } from '@/services/vehicleService';
import { ParkingLot, Prediction } from '@/types';

const ParkingDetailPage: React.FC = () => {
  const router = useRouter();
  const { parkingId } = router.params;

  const [parking, setParking] = useState<ParkingLot | null>(null);
  const [loading, setLoading] = useState(true);
  const [isFavorite, setIsFavorite] = useState(false);
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);

  const defaultVehicle = vehicles.find(v => v.isDefault);

  useEffect(() => {
    loadParkingDetail();
    loadVehicles();

    const interval = setInterval(() => {
      if (parkingId) {
        loadParkingDetail();
      }
    }, 30000);

    return () => clearInterval(interval);
  }, [parkingId]);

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

  const handleBack = () => {
    Taro.navigateBack();
  };

  const handleFavorite = () => {
    setIsFavorite(!isFavorite);
    Taro.showToast({
      title: isFavorite ? '已取消收藏' : '收藏成功',
      icon: 'success'
    });
  };

  const handleShare = () => {
    Taro.showShareMenu({ withShareTicket: true });
    Taro.showToast({ title: '分享功能', icon: 'none' });
  };

  const handleNavigate = () => {
    if (!parking) return;

    Taro.openLocation({
      latitude: parking.latitude,
      longitude: parking.longitude,
      name: parking.name,
      address: parking.address
    });
  };

  const handleCall = () => {
    if (parking?.phone) {
      Taro.makePhoneCall({ phoneNumber: parking.phone });
    } else {
      Taro.showToast({ title: '暂无联系电话', icon: 'none' });
    }
  };

  const handleBook = () => {
    if (!parking) return;

    if (parking.availableSpots <= 0) {
      Taro.showToast({ title: '暂无可用车位', icon: 'none' });
      return;
    }

    if (!defaultVehicle) {
      Taro.showModal({
        title: '提示',
        content: '请先添加并设置默认车辆',
        showCancel: false
      });
      return;
    }

    Taro.navigateTo({
      url: `/pages/booking-confirm/index?parkingId=${parking.id}`
    });
  };

  const handleMonthlyCard = () => {
    if (!parking) return;
    Taro.navigateTo({
      url: `/pages/monthly-card/index?parkingId=${parking.id}`
    });
  };

  const handleCharger = () => {
    if (!parking) return;
    Taro.navigateTo({
      url: `/pages/charger-detail/index?parkingId=${parking.id}`
    });
  };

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

  const availabilityRate = Math.round((parking.availableSpots / parking.totalSpots) * 100);
  const isLow = parking.availableSpots < 30;
  const isVeryLow = parking.availableSpots < 10;

  const peakPrediction = predictions.find(p => p.type === 'peak_hour');
  const pricingPrediction = predictions.find(p => p.type === 'dynamic_pricing');

  return (
    <ScrollView className={styles.container} scrollY>
      <View className={styles.imageSection}>
        <View className={styles.coverImage}>🅿️</View>
        <View className={styles.backBtn} onClick={handleBack}>←</View>
        <View className={styles.shareBtn} onClick={handleShare}>↗</View>
        <View className={styles.favoriteBtn} onClick={handleFavorite}>
          {isFavorite ? '❤️' : '🤍'}
        </View>
      </View>

      <View className={styles.basicInfo}>
        <Text className={styles.name}>{parking.name}</Text>
        <View className={styles.tags}>
          {parking.tags.map((tag, index) => (
            <View key={index} className={styles.tag}>{tag}</View>
          ))}
          {parking.hasCharger && (
            <View className={styles.tag}>⚡ 有充电桩</View>
          )}
        </View>
        <View className={styles.address}>
          <Text className={styles.addressIcon}>📍</Text>
          <Text>{parking.address}</Text>
        </View>
        <View className={styles.quickActions}>
          <View className={styles.quickAction} onClick={handleNavigate}>
            <Text className={styles.actionIcon}>🧭</Text>
            <Text className={styles.actionText}>导航</Text>
          </View>
          <View className={styles.quickAction} onClick={handleCall}>
            <Text className={styles.actionIcon}>📞</Text>
            <Text className={styles.actionText}>电话</Text>
          </View>
          <View className={styles.quickAction} onClick={handleCharger}>
            <Text className={styles.actionIcon}>⚡</Text>
            <Text className={styles.actionText}>充电</Text>
          </View>
          <View className={styles.quickAction} onClick={handleMonthlyCard}>
            <Text className={styles.actionIcon}>💳</Text>
            <Text className={styles.actionText}>月卡</Text>
          </View>
        </View>
      </View>

      <View className={styles.realtimeSection}>
        <Text className={styles.sectionTitle}>实时车位</Text>
        <View className={styles.availabilityCard}>
          <View className={styles.availabilityHeader}>
            <Text className={styles.availabilityLabel}>当前可用车位</Text>
            <Text className={styles.realtimeBadge}>
              <View className={styles.dot} />
              实时更新
            </Text>
          </View>
          <View className={styles.availabilityNumbers}>
            <Text className={styles.availableNum}>{parking.availableSpots}</Text>
            <Text className={styles.totalNum}>/ {parking.totalSpots}</Text>
          </View>
          <View className={styles.availabilityBar}>
            <View
              className={`${styles.availabilityFill} ${isVeryLow ? styles.veryLow : isLow ? styles.low : ''}`}
              style={{ width: `${availabilityRate}%` }}
            />
          </View>
          <Text className={styles.availabilityTip}>
            {isVeryLow ? '⚠️ 车位紧张，请尽快前往' :
             isLow ? '⚡ 车位较少，建议提前预约' :
             '✅ 车位充足，可直接前往'}
          </Text>
        </View>

        <View className={styles.spotTypes}>
          <View className={styles.spotType}>
            <View className={styles.spotTypeInfo}>
              <Text className={styles.spotTypeName}>标准车位</Text>
              <Text className={styles.spotTypeCount}>剩余 {parking.availableSpots} 个</Text>
            </View>
            <Text className={styles.spotTypePrice}>¥{parking.price}/时</Text>
          </View>
          {parking.hasCharger && (
            <View className={styles.spotType}>
              <View className={styles.spotTypeInfo}>
                <Text className={styles.spotTypeName}>充电车位</Text>
                <Text className={styles.spotTypeCount}>剩余 {parking.availableChargers || 0} 个</Text>
              </View>
              <Text className={styles.spotTypePrice}>¥{parking.price + 2}/时</Text>
            </View>
          )}
          <View className={styles.spotType}>
            <View className={styles.spotTypeInfo}>
              <Text className={styles.spotTypeName}>大型车位</Text>
              <Text className={styles.spotTypeCount}>剩余 {Math.floor(parking.availableSpots * 0.2)} 个</Text>
            </View>
            <Text className={styles.spotTypePrice}>¥{parking.price * 1.5}/时</Text>
          </View>
          <View className={styles.spotType}>
            <View className={styles.spotTypeInfo}>
              <Text className={styles.spotTypeName}>VIP车位</Text>
              <Text className={styles.spotTypeCount}>剩余 {Math.floor(parking.availableSpots * 0.1)} 个</Text>
            </View>
            <Text className={styles.spotTypePrice}>¥{parking.price * 2}/时</Text>
          </View>
        </View>
      </View>

      {peakPrediction && (
        <View className={styles.predictionSection}>
          <Text className={styles.predictionTitle}>🔮 智能预测</Text>
          <Text className={styles.predictionContent}>{peakPrediction.message}</Text>
          <View className={styles.predictionTips}>
            {peakPrediction.suggestions.map((suggestion, index) => (
              <View key={index} className={styles.predictionTip}>
                <Text className={styles.tipIcon}>💡</Text>
                <Text>{suggestion}</Text>
              </View>
            ))}
          </View>
          {pricingPrediction && (
            <View className={styles.predictionTip} style={{ marginTop: '16rpx' }}>
              <Text className={styles.tipIcon}>💰</Text>
              <Text>{pricingPrediction.message}</Text>
            </View>
          )}
        </View>
      )}

      <View className={styles.priceSection}>
        <Text className={styles.sectionTitle}>收费标准</Text>
        <View className={styles.priceInfo}>
          <View className={styles.priceItem}>
            <Text className={styles.priceLabel}>首小时</Text>
            <Text className={styles.priceValue}>¥{parking.price}</Text>
          </View>
          <View className={styles.priceItem}>
            <Text className={styles.priceLabel}>超时后</Text>
            <Text className={styles.priceValue}>¥{Math.ceil(parking.price * 0.8)}/小时</Text>
          </View>
          <View className={styles.priceItem}>
            <Text className={styles.priceLabel}>单日封顶</Text>
            <Text className={styles.priceValue}>¥{parking.price * 12}</Text>
          </View>
          <View className={styles.priceItem}>
            <Text className={styles.priceLabel}>免费时长</Text>
            <Text className={styles.priceValue}>15分钟</Text>
          </View>
          <View className={styles.priceItem}>
            <Text className={styles.priceLabel}>24小时营业</Text>
            <Text className={styles.priceValue}>{parking.openHours || '全天开放'}</Text>
          </View>
        </View>
        <Text className={styles.priceNote}>
          * 不足15分钟免费，超过15分钟按实际停车时长计费
          * 会员可享受额外免费时长和折扣优惠
          * 月卡用户不计次、不计时，随意进出
        </Text>
      </View>

      {parking.hasCharger && (
        <View className={styles.chargerSection}>
          <Text className={styles.sectionTitle}>充电桩信息</Text>
          <View className={styles.chargerInfo}>
            <View className={styles.chargerType}>
              <View className={styles.chargerTypeInfo}>
                <Text className={styles.chargerTypeName}>快充桩（直流）</Text>
                <Text className={styles.chargerTypeStatus}>
                  空闲 {parking.availableChargers ? Math.floor(parking.availableChargers * 0.6) : 0} 个
                </Text>
              </View>
              <Text className={styles.chargerTypePrice}>¥1.8/度</Text>
            </View>
            <View className={styles.chargerType}>
              <View className={styles.chargerTypeInfo}>
                <Text className={styles.chargerTypeName}>慢充桩（交流）</Text>
                <Text className={`${styles.chargerTypeStatus} ${styles.busy}`}>
                  空闲 {parking.availableChargers ? Math.floor(parking.availableChargers * 0.4) : 0} 个
                </Text>
              </View>
              <Text className={styles.chargerTypePrice}>¥1.2/度</Text>
            </View>
          </View>
        </View>
      )}

      <View className={styles.monthlySection}>
        <Text className={styles.sectionTitle}>月卡套餐</Text>
        <View className={styles.monthlyCard} onClick={handleMonthlyCard}>
          <View className={styles.monthlyCardInfo}>
            <Text className={styles.monthlyCardTitle}>专属月卡 · 随时停</Text>
            <Text className={styles.monthlyCardDesc}>
              ¥{parking.price * 30 * 0.7}/月起，不限次数
            </Text>
          </View>
          <View className={styles.monthlyCardBtn}>立即办理</View>
        </View>
      </View>

      <View className={styles.reviewSection}>
        <View className={styles.reviewHeader}>
          <Text className={styles.sectionTitle}>用户评价</Text>
          <Text className={styles.reviewCount}>共 {parking.reviewCount || 128} 条</Text>
        </View>
        <View className={styles.reviewScore}>
          <Text className={styles.scoreNum}>{parking.rating || 4.8}</Text>
          <Text className={styles.scoreText}>分</Text>
          <Text className={styles.reviewCount}>★★★★★</Text>
        </View>
        <View className={styles.reviewList}>
          {[
            { name: '张先生', time: '2小时前', rating: 5, content: '车位很充足，价格公道，出场自动抬杠很方便。', tags: ['车位充足', '价格实惠', '进出方便'] },
            { name: '李女士', time: '1天前', rating: 4, content: '导航很准，就是高峰期出口有点堵，建议错峰出行。', tags: ['位置准确', '高峰期拥堵'] },
            { name: '王先生', time: '3天前', rating: 5, content: '充电桩很多，快充半小时就能充满，很方便。', tags: ['充电桩多', '充电快'] }
          ].map((review, index) => (
            <View key={index} className={styles.reviewItem}>
              <View className={styles.reviewUser}>
                <View className={styles.reviewAvatar}>{review.name[0]}</View>
                <View>
                  <Text className={styles.reviewUserName}>{review.name}</Text>
                  <Text className={styles.reviewTime}>{review.time}</Text>
                </View>
                <Text className={styles.reviewRating}>
                  {'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}
                </Text>
              </View>
              <Text className={styles.reviewContent}>{review.content}</Text>
              <View className={styles.reviewTags}>
                {review.tags.map((tag, tagIndex) => (
                  <View key={tagIndex} className={styles.reviewTag}>{tag}</View>
                ))}
              </View>
            </View>
          ))}
        </View>
      </View>

      <View className={styles.bottomBar}>
        <View className={styles.priceDisplay}>
          <Text className={styles.priceLabel}>价格</Text>
          <Text className={styles.priceValue}>¥{parking.price}<Text style={{ fontSize: '24rpx', fontWeight: 'normal' }}>/时</Text></Text>
        </View>
        <Button className={styles.navBtn} onClick={handleNavigate}>导航</Button>
        <Button
          className={`${styles.bookBtn} ${parking.availableSpots <= 0 ? styles.disabled : ''}`}
          onClick={handleBook}
          disabled={parking.availableSpots <= 0}
        >
          {parking.availableSpots <= 0 ? '暂无车位' : '立即预约'}
        </Button>
      </View>
    </ScrollView>
  );
};

export default ParkingDetailPage;
