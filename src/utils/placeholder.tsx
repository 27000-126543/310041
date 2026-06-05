import React from 'react';
import { View, Text } from '@tarojs/components';
import styles from './placeholder.module.scss';

interface PlaceholderPageProps {
  title: string;
  description?: string;
}

export const PlaceholderPage: React.FC<PlaceholderPageProps> = ({ title, description }) => {
  return (
    <View className={styles.container}>
      <View className={styles.icon}>🚧</View>
      <Text className={styles.title}>{title}</Text>
      <Text className={styles.description}>{description || '功能正在开发中...'}</Text>
    </View>
  );
};
