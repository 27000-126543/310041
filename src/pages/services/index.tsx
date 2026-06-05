import React from 'react';
import { View, Text, ScrollView } from '@tarojs/components';
import Taro from '@tarojs/taro';
import classnames from 'classnames';
import styles from './index.module.scss';
import ServiceItem from '@/components/ServiceItem';
import { serviceItems, sharedParkings, chargingStations } from '@/data/services';

const ServicesPage: React.FC = () => {
  const getStatusClass = (status: string) => {
    switch (status) {
      case 'available':
        return '空闲';
      case 'charging':
        return '充电中';
      case 'offline':
        return '离线';
      default:
        return '';
    }
  };

  const handleSharedClick = () => {
    Taro.navigateTo({
      url: '/pages/share-publish/index'
    });
  };

  const handleChargerClick = () => {
    Taro.navigateTo({
      url: '/pages/charger-detail/index'
    });
  };

  return (
    <ScrollView className={styles.page} scrollY>
      <View className={styles.banner}>
        <Text className={styles.bannerTitle}>服务中心</Text>
        <Text className={styles.bannerDesc}>智慧出行，便捷停车</Text>
      </View>

      <View className={styles.section}>
        <Text className={styles.sectionTitle}>热门服务</Text>
        <View className={styles.serviceGrid}>
          {serviceItems.map((item) => (
            <ServiceItem key={item.id} data={item} />
          ))}
        </View>
      </View>

      <View className={styles.section}>
        <View className={styles.card}>
          <View className={styles.cardHeader}>
            <Text className={styles.cardTitle}>共享车位</Text>
            <Text className={styles.cardMore} onClick={handleSharedClick}>查看全部</Text>
          </View>
          {sharedParkings.map((item) => (
            <View key={item.id} className={styles.sharedItem} onClick={handleSharedClick}>
              <View className={styles.sharedInfo}>
                <Text className={styles.sharedAddress}>{item.address}</Text>
                <Text className={styles.sharedTime}>{item.availableTime}</Text>
              </View>
              <Text className={styles.sharedPrice}>¥{item.price}/天</Text>
            </View>
          ))}
        </View>
      </View>

      <View className={styles.section}>
        <View className={styles.card}>
          <View className={styles.cardHeader}>
            <Text className={styles.cardTitle}>附近充电桩</Text>
            <Text className={styles.cardMore} onClick={handleChargerClick}>查看全部</Text>
          </View>
          {chargingStations.map((item) => (
            <View key={item.id} className={styles.chargerItem}>
              <View className={styles.chargerIcon}>
                <Text>⚡</Text>
              </View>
              <View className={styles.chargerInfo}>
                <Text className={styles.chargerName}>{item.name}</Text>
                <Text className={styles.chargerDetail}>
                  {item.type === 'fast' ? '快充' : '慢充'} · {item.power}kW · ¥{item.price}/度
                </Text>
              </View>
              <Text className={classnames(styles.chargerStatus, styles[item.status])}>
                {getStatusClass(item.status)}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
};

export default ServicesPage;
