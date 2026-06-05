import React from 'react';
import { View, Text } from '@tarojs/components';
import Taro from '@tarojs/taro';
import styles from './index.module.scss';
import { ServiceItemType } from '@/types';

interface ServiceItemProps {
  data: ServiceItemType;
  onClick?: () => void;
}

const ServiceItem: React.FC<ServiceItemProps> = ({ data, onClick }) => {
  const handleClick = () => {
    onClick?.();
    Taro.navigateTo({
      url: data.path
    });
  };

  return (
    <View className={styles.item} onClick={handleClick}>
      <View className={styles.iconWrap}>
        <Text className={styles.icon}>{data.icon}</Text>
        {data.badge && (
          <View className={styles.badge}>{data.badge}</View>
        )}
      </View>
      <Text className={styles.name}>{data.name}</Text>
    </View>
  );
};

export default ServiceItem;
