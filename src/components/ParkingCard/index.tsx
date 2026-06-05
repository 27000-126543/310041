import React from 'react';
import { View, Text, Image, Button } from '@tarojs/components';
import Taro from '@tarojs/taro';
import classnames from 'classnames';
import styles from './index.module.scss';
import { ParkingLot } from '@/types';

interface ParkingCardProps {
  data: ParkingLot;
  onClick?: () => void;
}

const ParkingCard: React.FC<ParkingCardProps> = ({ data, onClick }) => {
  const handleBook = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (data.availableSpots <= 0) {
      Taro.showToast({ title: '暂无可用车位', icon: 'none' });
      return;
    }
    Taro.navigateTo({
      url: `/pages/booking-confirm/index?parkingId=${data.id}`
    });
  };

  const handleClick = () => {
    onClick?.();
    Taro.navigateTo({
      url: `/pages/parking-detail/index?parkingId=${data.id}`
    });
  };

  const availabilityRate = Math.round((data.availableSpots / data.totalSpots) * 100);
  const isLow = data.availableSpots < 50;

  return (
    <View className={styles.card} onClick={handleClick}>
      <View className={styles.imageWrap}>
        <Image
          className={styles.image}
          src={data.image}
          mode="aspectFill"
        />
        {data.isRecommended && (
          <View className={styles.recommendTag}>智能推荐</View>
        )}
      </View>
      <View className={styles.content}>
        <View className={styles.header}>
          <Text className={styles.name}>{data.name}</Text>
          <View className={styles.distance}>
            <Text className={styles.distanceText}>{data.distance}km</Text>
          </View>
        </View>
        <Text className={styles.address}>{data.address}</Text>
        <View className={styles.tags}>
          {data.tags.map((tag, index) => (
            <View key={index} className={styles.tag}>{tag}</View>
          ))}
        </View>
        <View className={styles.footer}>
          <View className={styles.left}>
            <View className={styles.availability}>
              <Text className={classnames(styles.availableNum, isLow && styles.low)}>
                {data.availableSpots}
              </Text>
              <Text className={styles.totalNum}>/{data.totalSpots}空位</Text>
            </View>
            <View className={styles.availabilityBar}>
              <View
                className={classnames(styles.availabilityFill, isLow && styles.low)}
                style={{ width: `${availabilityRate}%` }}
              />
            </View>
          </View>
          <View className={styles.right}>
            <Text className={styles.price}>
              ¥{data.price}
              <Text className={styles.priceUnit}>{data.priceUnit}</Text>
            </Text>
            <Button className={styles.bookBtn} onClick={handleBook}>
              预约
            </Button>
          </View>
        </View>
      </View>
    </View>
  );
};

export default ParkingCard;
