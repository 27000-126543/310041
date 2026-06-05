import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, ScrollView, Input, Button } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import classnames from 'classnames';
import styles from './index.module.scss';
import { vehicleService } from '@/services/vehicleService';
import { Vehicle } from '@/types';

const VehicleManagePage: React.FC = () => {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [formData, setFormData] = useState({
    plateNumber: '',
    brand: '',
    model: '',
    color: ''
  });

  useDidShow(() => {
    loadVehicles();
  });

  const loadVehicles = async () => {
    try {
      const res = await vehicleService.list();
      setVehicles(res.vehicles);
    } catch (error) {
      console.error(error);
    }
  };

  const handleInputChange = useCallback((field: keyof typeof formData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  }, []);

  const validatePlateNumber = useCallback((plate: string): boolean => {
    const plateRegex = /^[京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼使领][A-Z][A-Z0-9]{4,5}[A-Z0-9挂学警港澳]$/;
    return plateRegex.test(plate.toUpperCase());
  }, []);

  const handleAddVehicle = useCallback(async () => {
    const { plateNumber, brand, model, color } = formData;

    if (!plateNumber.trim()) {
      Taro.showToast({ title: '请输入车牌号', icon: 'none' });
      return;
    }

    if (!validatePlateNumber(plateNumber)) {
      Taro.showToast({ title: '请输入正确的车牌号', icon: 'none' });
      return;
    }

    if (!brand.trim()) {
      Taro.showToast({ title: '请输入品牌', icon: 'none' });
      return;
    }

    if (!model.trim()) {
      Taro.showToast({ title: '请输入型号', icon: 'none' });
      return;
    }

    if (!color.trim()) {
      Taro.showToast({ title: '请输入颜色', icon: 'none' });
      return;
    }

    const existing = vehicles.find(v => v.plateNumber === plateNumber.toUpperCase());
    if (existing) {
      Taro.showToast({ title: '该车辆已存在', icon: 'none' });
      return;
    }

    try {
      await vehicleService.add({
        plateNumber: plateNumber.toUpperCase(),
        brand: brand.trim(),
        model: model.trim(),
        color: color.trim()
      });
      Taro.showToast({ title: '添加成功', icon: 'success' });
      setShowAddModal(false);
      setFormData({ plateNumber: '', brand: '', model: '', color: '' });
      loadVehicles();
    } catch (error) {
      Taro.showToast({ title: '添加失败', icon: 'error' });
    }
  }, [formData, vehicles, validatePlateNumber]);

  const handleRemoveVehicle = useCallback((vehicleId: string) => {
    Taro.showModal({
      title: '确认删除',
      content: '确定要删除该车辆吗？',
      success: async (res) => {
        if (res.confirm) {
          try {
            await vehicleService.remove(vehicleId);
            Taro.showToast({ title: '删除成功', icon: 'success' });
            loadVehicles();
          } catch (error) {
            Taro.showToast({ title: '删除失败', icon: 'error' });
          }
        }
      }
    });
  }, []);

  const handleSetDefault = useCallback(async (vehicleId: string) => {
    try {
      await vehicleService.setDefault(vehicleId);
      Taro.showToast({ title: '已设为默认', icon: 'success' });
      loadVehicles();
    } catch (error) {
      Taro.showToast({ title: '设置失败', icon: 'error' });
    }
  }, []);

  const getCarIcon = (brand: string): string => {
    const icons: Record<string, string> = {
      '特斯拉': '🚗',
      '奔驰': '🚙',
      '宝马': '🚘',
      '奥迪': '🏎️',
      '丰田': '🚕',
      '本田': '🚖',
      '大众': '🚗'
    };
    return icons[brand] || '🚗';
  };

  return (
    <ScrollView className={styles.page} scrollY>
      <View className={styles.header}>
        <Text className={styles.headerTitle}>我的车辆</Text>
        <Text className={styles.headerDesc}>管理您的车辆，快捷出入停车场</Text>
      </View>

      <View className={styles.vehicleList}>
        {vehicles.length === 0 ? (
          <View className={styles.emptyState}>
            <Text className={styles.emptyIcon}>🚗</Text>
            <Text className={styles.emptyText}>暂无车辆，点击下方按钮添加</Text>
          </View>
        ) : (
          vehicles.map(vehicle => (
            <View
              key={vehicle.id}
              className={classnames(styles.vehicleCard, vehicle.isDefault && styles.default)}
            >
              <View className={styles.vehicleHeader}>
                <View style={{ display: 'flex', alignItems: 'center' }}>
                  <Text className={styles.carIcon}>{getCarIcon(vehicle.brand)}</Text>
                  <Text className={styles.plateNumber}>{vehicle.plateNumber}</Text>
                </View>
                {vehicle.isDefault && (
                  <Text className={styles.defaultBadge}>默认</Text>
                )}
              </View>

              <View className={styles.vehicleInfo}>
                <View className={styles.infoItem}>
                  <Text className={styles.infoLabel}>品牌</Text>
                  <Text className={styles.infoValue}>{vehicle.brand}</Text>
                </View>
                <View className={styles.infoItem}>
                  <Text className={styles.infoLabel}>型号</Text>
                  <Text className={styles.infoValue}>{vehicle.model}</Text>
                </View>
                <View className={styles.infoItem}>
                  <Text className={styles.infoLabel}>颜色</Text>
                  <Text className={styles.infoValue}>{vehicle.color}</Text>
                </View>
              </View>

              <View className={styles.vehicleActions}>
                {!vehicle.isDefault && (
                  <Text
                    className={classnames(styles.actionBtn, styles.primary)}
                    onClick={() => handleSetDefault(vehicle.id)}
                  >
                    设为默认
                  </Text>
                )}
                <Text
                  className={classnames(styles.actionBtn, styles.danger)}
                  onClick={() => handleRemoveVehicle(vehicle.id)}
                >
                  删除
                </Text>
              </View>
            </View>
          ))
        )}
      </View>

      <View className={styles.addBtn} onClick={() => setShowAddModal(true)}>
        <Text>+ 添加车辆</Text>
      </View>

      {showAddModal && (
        <View className={styles.modalOverlay} onClick={(e) => e.stopPropagation()}>
          <View className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <Text className={styles.modalTitle}>添加车辆</Text>

            <View className={styles.formGroup}>
              <Text className={styles.formLabel}>车牌号</Text>
              <Input
                className={classnames(styles.formInput, styles.plateInput)}
                placeholder="请输入车牌号"
                placeholderClass="input-placeholder"
                value={formData.plateNumber}
                onInput={(e) => handleInputChange('plateNumber', e.detail.value)}
                maxlength={8}
              />
            </View>

            <View className={styles.formGroup}>
              <Text className={styles.formLabel}>品牌</Text>
              <Input
                className={styles.formInput}
                placeholder="如：特斯拉、奔驰"
                placeholderClass="input-placeholder"
                value={formData.brand}
                onInput={(e) => handleInputChange('brand', e.detail.value)}
              />
            </View>

            <View className={styles.formGroup}>
              <Text className={styles.formLabel}>型号</Text>
              <Input
                className={styles.formInput}
                placeholder="如：Model 3、E300L"
                placeholderClass="input-placeholder"
                value={formData.model}
                onInput={(e) => handleInputChange('model', e.detail.value)}
              />
            </View>

            <View className={styles.formGroup}>
              <Text className={styles.formLabel}>颜色</Text>
              <Input
                className={styles.formInput}
                placeholder="如：白色、黑色"
                placeholderClass="input-placeholder"
                value={formData.color}
                onInput={(e) => handleInputChange('color', e.detail.value)}
              />
            </View>

            <View className={styles.modalActions}>
              <Text
                className={classnames(styles.modalBtn, styles.cancel)}
                onClick={() => setShowAddModal(false)}
              >
                取消
              </Text>
              <Text
                className={classnames(styles.modalBtn, styles.confirm)}
                onClick={handleAddVehicle}
              >
                确认添加
              </Text>
            </View>
          </View>
        </View>
      )}
    </ScrollView>
  );
};

export default VehicleManagePage;
