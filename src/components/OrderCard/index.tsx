import React from 'react';
import { View, Text, Button } from '@tarojs/components';
import Taro from '@tarojs/taro';
import classnames from 'classnames';
import styles from './index.module.scss';
import { Order } from '@/types';

interface OrderCardProps {
  data: Order;
}

const OrderCard: React.FC<OrderCardProps> = ({ data }) => {
  const getStatusText = () => {
    switch (data.status) {
      case 'ongoing':
        return '进行中';
      case 'completed':
        return '已完成';
      case 'cancelled':
        return '已取消';
      default:
        return '';
    }
  };

  const getTypeText = () => {
    switch (data.type) {
      case 'parking':
        return '停车';
      case 'booking':
        return '预约';
      case 'charging':
        return '充电';
      default:
        return '';
    }
  };

  const handlePay = () => {
    Taro.navigateTo({
      url: '/pages/payment/index'
    });
  };

  return (
    <View className={styles.card}>
      <View className={styles.header}>
        <View className={styles.typeTag}>{getTypeText()}</View>
        <Text className={classnames(
          styles.status,
          data.status === 'ongoing' && styles.statusOngoing,
          data.status === 'completed' && styles.statusCompleted
        )}>
          {getStatusText()}
        </Text>
      </View>
      <View className={styles.content}>
        <Text className={styles.parkingName}>{data.parkingName}</Text>
        <Text className={styles.plateNumber}>车牌：{data.plateNumber}</Text>
        <View className={styles.timeRow}>
          <Text className={styles.timeLabel}>入场：</Text>
          <Text className={styles.timeValue}>{data.entryTime}</Text>
        </View>
        {data.exitTime && (
          <View className={styles.timeRow}>
            <Text className={styles.timeLabel}>出场：</Text>
            <Text className={styles.timeValue}>{data.exitTime}</Text>
          </View>
        )}
        {data.duration && (
          <View className={styles.duration}>
            <Text className={styles.durationLabel}>时长：</Text>
            <Text className={styles.durationValue}>{data.duration}</Text>
          </View>
        )}
      </View>
      <View className={styles.footer}>
        <Text className={styles.amount}>
          ¥<Text className={styles.amountValue}>{data.amount.toFixed(2)}</Text>
        </Text>
        {data.status === 'ongoing' && data.amount > 0 && (
          <Button className={styles.payBtn} onClick={handlePay}>
            去支付
          </Button>
        )}
      </View>
    </View>
  );
};

export default OrderCard;
