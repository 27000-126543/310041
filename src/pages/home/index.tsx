import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, Input, ScrollView } from '@tarojs/components';
import Taro from '@tarojs/taro';
import classnames from 'classnames';
import styles from './index.module.scss';
import ParkingCard from '@/components/ParkingCard';
import { parkingService } from '@/services/parkingService';
import { sessionService } from '@/services/sessionService';
import { bookingService } from '@/services/bookingService';
import { authService } from '@/services/authService';
import { vehicleService } from '@/services/vehicleService';
import { api } from '@/services/api';
import { ParkingLot, Vehicle, UserLocation } from '@/types';

const IS_H5 = process.env.TARO_ENV === 'h5';

const HomePage: React.FC = () => {
  const [searchText, setSearchText] = useState('');
  const [activeFilter, setActiveFilter] = useState('全部');
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [loading, setLoading] = useState(false);
  const [list, setList] = useState<ParkingLot[]>([]);
  const [parkingLots, setParkingLots] = useState<ParkingLot[]>([]);
  const [lastUpdateTime, setLastUpdateTime] = useState<string>('');
  const [location, setLocation] = useState<UserLocation | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [user, setUser] = useState<any>(null);
  const [mapReady, setMapReady] = useState(false);

  const mapRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);

  const filters = ['全部', '智能推荐', '距离最近', '价格最低', '车位充足', '有充电桩'];
  const defaultVehicle = vehicles.find(v => v.isDefault);

  useEffect(() => {
    const token = Taro.getStorageSync('auth_token');
    if (!token) {
      authService.login('13888888888', '123456').then(res => {
        api.setToken(res.token);
        setUser(res.user);
        loadData();
      }).catch(console.error);
    } else {
      api.setToken(token);
      loadData();
    }
  }, []);

  const loadData = async () => {
    try {
      const profileRes = await authService.getProfile();
      setUser(profileRes);
    } catch (e) {
      console.error(e);
    }
    try {
      const vehicleRes = await vehicleService.list();
      setVehicles(vehicleRes.vehicles || []);
    } catch (e) {
      console.error(e);
    }
    loadNearbyParking();
  };

  const loadAmapSDK = useCallback((): Promise<any> => {
    return new Promise((resolve, reject) => {
      if ((window as any).AMap) {
        resolve((window as any).AMap);
        return;
      }
      const existingScript = document.querySelector('script[src*="amap.com"]');
      if (existingScript) {
        const checkInterval = setInterval(() => {
          if ((window as any).AMap) {
            clearInterval(checkInterval);
            resolve((window as any).AMap);
          }
        }, 200);
        setTimeout(() => {
          clearInterval(checkInterval);
          reject(new Error('高德地图SDK加载超时'));
        }, 10000);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://webapi.amap.com/maps?v=2.0&key=3d188ed2113431cf8dac77be61b842ac';
      script.onload = () => {
        const checkInterval = setInterval(() => {
          if ((window as any).AMap) {
            clearInterval(checkInterval);
            resolve((window as any).AMap);
          }
        }, 200);
        setTimeout(() => {
          clearInterval(checkInterval);
          reject(new Error('高德地图SDK初始化超时'));
        }, 10000);
      };
      script.onerror = () => reject(new Error('高德地图SDK加载失败'));
      document.head.appendChild(script);
    });
  }, []);

  const initH5Map = useCallback(async (lat: number, lng: number) => {
    if (!IS_H5) return;
    try {
      const AMap = await loadAmapSDK();

      const container = document.getElementById('tmap-container');
      if (!container) return;

      if (mapRef.current) {
        mapRef.current.destroy();
      }

      const map = new AMap.Map(container, {
        center: [lng, lat],
        zoom: 14,
        viewMode: '2D',
      });
      mapRef.current = map;

      setMapReady(true);
    } catch (e) {
      console.error('高德地图初始化失败:', e);
    }
  }, [loadAmapSDK]);

  const updateH5Markers = useCallback((lots: ParkingLot[]) => {
    if (!IS_H5 || !mapRef.current) return;
    const AMap = (window as any).AMap;
    if (!AMap) return;

    markersRef.current.forEach(m => m.setMap(null));
    markersRef.current = [];

    const infoWindow = new AMap.InfoWindow({
      offset: new AMap.Pixel(0, -35),
      closeWhenClickMap: true,
    });

    lots.forEach((lot) => {
      const marker = new AMap.Marker({
        position: [lot.longitude, lot.latitude],
        title: lot.name,
        map: mapRef.current,
        icon: new AMap.Icon({
          size: new AMap.Size(25, 35),
          image: 'https://a.amap.com/jsapi_demos/static/demo-center/icons/poi-marker-default.png',
          imageSize: new AMap.Size(25, 35),
        }),
        offset: new AMap.Pixel(-12, -35),
      });

      marker.on('click', () => {
        infoWindow.setContent(`
          <div style="padding:8px 12px;min-width:120px;">
            <div style="font-weight:600;font-size:14px;margin-bottom:4px;">${lot.name}</div>
            <div style="font-size:12px;color:#666;">空位: ${lot.availableSpots} | ¥${lot.price}/时</div>
            <div style="font-size:12px;color:#1677FF;margin-top:4px;">距离: ${lot.distance ? lot.distance.toFixed(1) + 'km' : '未知'}</div>
          </div>
        `);
        infoWindow.open(mapRef.current, [lot.longitude, lot.latitude]);
        setTimeout(() => {
          infoWindow.close();
        }, 3000);
      });

      markersRef.current.push(marker);
    });
  }, []);

  const loadNearbyParking = useCallback(async () => {
    setLoading(true);
    try {
      let lat = 39.9042;
      let lng = 116.4074;

      try {
        if (IS_H5 && navigator.geolocation) {
          const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              enableHighAccuracy: true,
              timeout: 5000,
            });
          });
          lat = pos.coords.latitude;
          lng = pos.coords.longitude;
        } else {
          const locRes = await Taro.getLocation({ type: 'gcj02' });
          lat = locRes.latitude;
          lng = locRes.longitude;
        }
      } catch (geoError) {
        console.warn('GPS定位失败，使用默认位置(北京):', geoError);
      }

      const loc: UserLocation = {
        latitude: lat,
        longitude: lng,
        address: `${lat.toFixed(4)}, ${lng.toFixed(4)}`
      };
      setLocation(loc);

      const res = await parkingService.getNearby(lat, lng);
      const lots = res.parkingLots || [];
      setParkingLots(lots);
      setList(lots);
      setLastUpdateTime(new Date().toLocaleTimeString());

      if (IS_H5) {
        setTimeout(async () => {
          if (!mapRef.current) {
            await initH5Map(lat, lng);
            setTimeout(() => updateH5Markers(lots), 300);
          } else {
            const AMap = (window as any).AMap;
            if (AMap) {
              mapRef.current.setCenter([lng, lat]);
              updateH5Markers(lots);
            }
          }
        }, 100);
      }
    } catch (error) {
      console.error(error);
      Taro.showToast({ title: '加载失败，请重试', icon: 'error' });
    } finally {
      setLoading(false);
    }
  }, [initH5Map, updateH5Markers]);

  const handleSearch = async () => {
    if (!location) {
      Taro.showToast({ title: '请先获取位置', icon: 'none' });
      return;
    }
    setLoading(true);
    try {
      const res = await parkingService.search(searchText, location.latitude, location.longitude);
      setList(res.parkingLots || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const filterList = useCallback(() => {
    let filtered = [...parkingLots];
    if (searchText) {
      filtered = filtered.filter(item =>
        item.name.includes(searchText) || item.address.includes(searchText)
      );
    }
    switch (activeFilter) {
      case '智能推荐':
        filtered = filtered.filter(item => item.isRecommended);
        break;
      case '距离最近':
        filtered.sort((a, b) => a.distance - b.distance);
        break;
      case '价格最低':
        filtered.sort((a, b) => a.price - b.price);
        break;
      case '车位充足':
        filtered.sort((a, b) => b.availableSpots - a.availableSpots);
        break;
      case '有充电桩':
        filtered = filtered.filter(item => item.hasCharger && (item.availableChargers || 0) > 0);
        break;
    }
    setList(filtered);
  }, [activeFilter, searchText, parkingLots]);

  useEffect(() => {
    filterList();
  }, [activeFilter, searchText, parkingLots, filterList]);

  const handleActionClick = (path: string, action?: () => void) => {
    if (action) {
      action();
    } else if (path) {
      Taro.navigateTo({ url: path });
    }
  };

  const handleLicensePlateRecognition = async () => {
    Taro.showActionSheet({
      itemList: ['拍照识别', '从相册选择']
    }).then(async (res) => {
      Taro.showLoading({ title: '识别中...' });
      try {
        const sourceType = res.tapIndex === 0 ? ['camera'] : ['album'];
        const photo = await Taro.chooseImage({ count: 1, sourceType: sourceType as any });
        Taro.hideLoading();
        Taro.showModal({
          title: '识别结果',
          content: `识别到车牌号：京A88888\n\n是否确认入场？`,
          success: async (modalRes) => {
            if (modalRes.confirm && list.length > 0) {
              const nearestParking = list[0];
              const vehicle = vehicles.find(v => v.plateNumber === '京A88888') || {
                id: 'temp',
                plateNumber: '京A88888',
                brand: '未知',
                model: '未知',
                color: '未知',
                isDefault: false
              };
              startParking(nearestParking, vehicle);
            }
          }
        });
      } catch (error) {
        Taro.hideLoading();
        console.error(error);
        Taro.showToast({ title: '识别失败，请重试', icon: 'error' });
      }
    });
  };

  const startParking = async (parking: ParkingLot, vehicle: Vehicle) => {
    try {
      await sessionService.entry(parking.id, vehicle.id);
      Taro.showToast({ title: '入场成功', icon: 'success' });
      setTimeout(() => {
        Taro.navigateTo({ url: '/pages/orders/index' });
      }, 1500);
    } catch (error) {
      Taro.showToast({ title: '入场失败', icon: 'error' });
    }
  };

  const quickActions = [
    { icon: '🅿️', text: '附近车位', path: '', action: () => loadNearbyParking() },
    { icon: '📅', text: '预约停车', path: '/pages/booking-confirm/index' },
    { icon: '📷', text: '车牌识别', path: '', action: () => handleLicensePlateRecognition() },
    { icon: '💳', text: '月卡办理', path: '/pages/monthly-card/index' }
  ];

  const handleLocate = async () => {
    setLoading(true);
    try {
      let lat = 39.9042;
      let lng = 116.4074;
      try {
        if (IS_H5 && navigator.geolocation) {
          const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              enableHighAccuracy: true,
              timeout: 5000,
            });
          });
          lat = pos.coords.latitude;
          lng = pos.coords.longitude;
        } else {
          const locRes = await Taro.getLocation({ type: 'gcj02' });
          lat = locRes.latitude;
          lng = locRes.longitude;
        }
      } catch (e) {
        console.warn('定位失败，使用默认位置');
      }
      const loc: UserLocation = {
        latitude: lat,
        longitude: lng,
        address: `${lat.toFixed(4)}, ${lng.toFixed(4)}`
      };
      setLocation(loc);
      if (mapRef.current && IS_H5) {
        mapRef.current.setCenter(new (window as any).TMap.LatLng(lat, lng));
      }
      Taro.showToast({ title: '定位成功', icon: 'success' });
    } catch (error) {
      console.error(error);
      Taro.showToast({ title: '定位失败', icon: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    await loadNearbyParking();
    setLastUpdateTime(new Date().toLocaleTimeString());
    Taro.showToast({ title: '数据已更新', icon: 'success' });
  };

  useEffect(() => {
    loadNearbyParking();
    const bookingInterval = setInterval(() => {
      bookingService.checkExpiry().catch(console.error);
    }, 60000);
    const realtimeInterval = setInterval(() => {
      loadNearbyParking();
      setLastUpdateTime(new Date().toLocaleTimeString());
    }, 30000);
    return () => {
      clearInterval(bookingInterval);
      clearInterval(realtimeInterval);
    };
  }, [loadNearbyParking]);

  useEffect(() => {
    try {
      Taro.onPullDownRefresh(() => {
        loadNearbyParking();
        Taro.stopPullDownRefresh();
      });
    } catch (e) {}
  }, [loadNearbyParking]);

  const handleMapDragEnd = useCallback(() => {
    if (IS_H5 && mapRef.current) {
      const T = (window as any).TMap;
      if (!T) return;
      const center = mapRef.current.getCenter();
      if (center) {
        parkingService.getNearby(center.lat, center.lng).then(res => {
          const lots = res.parkingLots || [];
          setParkingLots(lots);
          setList(lots);
          updateH5Markers(lots);
        }).catch(console.error);
      }
    }
  }, [updateH5Markers]);

  useEffect(() => {
    if (!IS_H5 || !mapRef.current) return;
    const T = (window as any).TMap;
    if (!T) return;

    const onDragEnd = () => handleMapDragEnd();
    mapRef.current.on('dragend', onDragEnd);
    return () => {
      if (mapRef.current) {
        try { mapRef.current.off('dragend', onDragEnd); } catch (e) {}
      }
    };
  }, [handleMapDragEnd]);

  return (
    <ScrollView className={styles.page} scrollY>
      <View className={styles.mapContainer}>
        <View className={styles.header}>
          <View className={styles.searchBar}>
            <Text className={styles.searchIcon}>🔍</Text>
            <Input
              className={styles.searchInput}
              placeholder="搜索停车场或地址"
              value={searchText}
              onInput={(e) => setSearchText(e.detail.value)}
              onConfirm={handleSearch}
              confirmType="search"
            />
          </View>
          <View className={styles.location}>
            <Text className={styles.locationIcon}>📍</Text>
            <Text className={styles.locationText}>
              当前位置：{location?.address || '定位中...'}
            </Text>
            {user && (
              <Text className={styles.realtimeBadge}>
                <View className={styles.dot} />
                实时
              </Text>
            )}
          </View>
        </View>

        <View className={styles.viewToggle}>
          <View
            className={classnames(styles.toggleItem, viewMode === 'map' && styles.active)}
            onClick={() => setViewMode('map')}
          >
            🗺️ 地图
          </View>
          <View
            className={classnames(styles.toggleItem, viewMode === 'list' && styles.active)}
            onClick={() => setViewMode('list')}
          >
            📋 列表
          </View>
        </View>

        {viewMode === 'map' && (
          IS_H5 ? (
            <View
              id="tmap-container"
              className={styles.tmapContainer}
            />
          ) : (
            location && (
              <View className={styles.wxMapWrapper}>
                <map
                  className={styles.wxMap}
                  longitude={location.longitude}
                  latitude={location.latitude}
                  scale={14}
                  markers={list.map(lot => ({
                    id: lot.id,
                    longitude: lot.longitude,
                    latitude: lot.latitude,
                    title: lot.name,
                    iconPath: '/assets/marker.png',
                    width: 30,
                    height: 30,
                    callout: {
                      content: `${lot.name}\n空位:${lot.availableSpots} ¥${lot.price}/时`,
                      color: '#333',
                      fontSize: 12,
                      borderRadius: 8,
                      bgColor: '#fff',
                      padding: 8,
                      display: 'ALWAYS'
                    }
                  }))}
                  onMarkerTap={(e: any) => {
                    const lot = list.find((l: any) => l.id === e.markerId);
                    if (lot) Taro.navigateTo({ url: `/pages/parking-detail/index?parkingId=${lot.id}` });
                  }}
                  showLocation
                />
              </View>
            )
          )
        )}
      </View>

      <View className={styles.quickActions}>
        {quickActions.map((action, index) => (
          <View
            key={index}
            className={styles.actionItem}
            onClick={() => handleActionClick(action.path, action.action)}
          >
            <Text className={styles.actionIcon}>{action.icon}</Text>
            <Text className={styles.actionText}>{action.text}</Text>
          </View>
        ))}
      </View>

      {lastUpdateTime && (
        <View className={styles.refreshTip}>
          数据更新于 {lastUpdateTime}，下拉刷新
        </View>
      )}

      <View className={styles.filterBar}>
        {filters.map((filter, index) => (
          <View
            key={index}
            className={classnames(styles.filterItem, activeFilter === filter && styles.active)}
            onClick={() => setActiveFilter(filter)}
          >
            {filter}
          </View>
        ))}
      </View>

      <View className={styles.section}>
        <View className={styles.sectionHeader}>
          <Text className={styles.sectionTitle}>
            {activeFilter === '智能推荐' ? '智能推荐' : '附近停车场'}
            <Text className={styles.realtimeBadge}>
              <View className={styles.dot} />
              {list.length}个
            </Text>
          </Text>
          <Text className={styles.sectionMore} onClick={loadNearbyParking}>刷新</Text>
        </View>

        {loading ? (
          <View className={styles.loading}>加载中...</View>
        ) : list.length > 0 ? (
          <View className={styles.recommendList}>
            {list.map((item) => (
              <ParkingCard key={item.id} data={item} />
            ))}
          </View>
        ) : (
          <View className={styles.loading}>暂无符合条件的停车场</View>
        )}
      </View>
    </ScrollView>
  );
};

export default HomePage;
