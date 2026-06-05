import Taro from '@tarojs/taro';
import dayjs from 'dayjs';
import { UserLocation, ParkingLot, ChargingStation } from '@/types';

const DEFAULT_LOCATION: UserLocation = {
  latitude: 39.908823,
  longitude: 116.397470,
  address: '北京市中心商业区',
  city: '北京市'
};

const PARKING_LOTS_DATA: Omit<ParkingLot, 'distance' | 'isRecommended'>[] = [
  {
    id: '1',
    name: '万达广场地下停车场',
    address: '市中心商业区万达广场B1层',
    latitude: 39.9095,
    longitude: 116.3985,
    price: 6,
    priceUnit: '元/小时',
    totalSpots: 500,
    availableSpots: 128,
    rating: 4.8,
    tags: ['室内', '有充电桩', '24小时'],
    image: 'https://picsum.photos/id/1031/600/400',
    monthlyPrice: 300,
    quarterlyPrice: 800,
    hasCharger: true,
    chargerCount: 20,
    availableChargers: 8,
    openTime: '24小时'
  },
  {
    id: '2',
    name: '城市中心广场停车场',
    address: '人民大道88号',
    latitude: 39.9105,
    longitude: 116.3955,
    price: 8,
    priceUnit: '元/小时',
    totalSpots: 300,
    availableSpots: 45,
    rating: 4.5,
    tags: ['室内', '有充电桩'],
    image: 'https://picsum.photos/id/1058/600/400',
    monthlyPrice: 400,
    quarterlyPrice: 1100,
    hasCharger: true,
    chargerCount: 10,
    availableChargers: 2,
    openTime: '06:00-24:00'
  },
  {
    id: '3',
    name: '科技园A区停车场',
    address: '高新技术园区科技路1号',
    latitude: 39.9065,
    longitude: 116.4055,
    price: 4,
    priceUnit: '元/小时',
    totalSpots: 800,
    availableSpots: 356,
    rating: 4.6,
    tags: ['露天', '大型车可停'],
    image: 'https://picsum.photos/id/1067/600/400',
    monthlyPrice: 200,
    quarterlyPrice: 550,
    hasCharger: false,
    openTime: '24小时'
  },
  {
    id: '4',
    name: '高铁站东广场停车场',
    address: '高铁站东出口',
    latitude: 39.9155,
    longitude: 116.4105,
    price: 5,
    priceUnit: '元/小时',
    totalSpots: 1000,
    availableSpots: 678,
    rating: 4.3,
    tags: ['室内', '24小时', '有充电桩'],
    image: 'https://picsum.photos/id/1071/600/400',
    monthlyPrice: 250,
    quarterlyPrice: 700,
    hasCharger: true,
    chargerCount: 30,
    availableChargers: 15,
    openTime: '24小时'
  },
  {
    id: '5',
    name: '市民中心地下车库',
    address: '市民广场北侧',
    latitude: 39.9078,
    longitude: 116.3920,
    price: 3,
    priceUnit: '元/小时',
    totalSpots: 400,
    availableSpots: 89,
    rating: 4.7,
    tags: ['室内', '有充电桩', '月卡优惠'],
    image: 'https://picsum.photos/id/1076/600/400',
    monthlyPrice: 150,
    quarterlyPrice: 400,
    hasCharger: true,
    chargerCount: 15,
    availableChargers: 5,
    openTime: '07:00-23:00'
  },
  {
    id: '6',
    name: '奥体中心停车场',
    address: '体育路奥体中心南门',
    latitude: 39.9205,
    longitude: 116.3885,
    price: 5,
    priceUnit: '元/小时',
    totalSpots: 1500,
    availableSpots: 1024,
    rating: 4.4,
    tags: ['露天', '大型车可停'],
    image: 'https://picsum.photos/id/1078/600/400',
    monthlyPrice: 250,
    quarterlyPrice: 700,
    hasCharger: false,
    openTime: '24小时'
  },
  {
    id: '7',
    name: '金融街中心停车场',
    address: '金融街18号',
    latitude: 39.9125,
    longitude: 116.3855,
    price: 10,
    priceUnit: '元/小时',
    totalSpots: 200,
    availableSpots: 12,
    rating: 4.9,
    tags: ['室内', 'VIP专属', '有充电桩'],
    image: 'https://picsum.photos/id/1081/600/400',
    monthlyPrice: 600,
    quarterlyPrice: 1600,
    hasCharger: true,
    chargerCount: 8,
    availableChargers: 1,
    openTime: '06:00-24:00'
  },
  {
    id: '8',
    name: '大学城停车场',
    address: '学府路大学城西门口',
    latitude: 39.9305,
    longitude: 116.4005,
    price: 2,
    priceUnit: '元/小时',
    totalSpots: 600,
    availableSpots: 423,
    rating: 4.2,
    tags: ['露天', '学生优惠'],
    image: 'https://picsum.photos/id/1082/600/400',
    monthlyPrice: 100,
    quarterlyPrice: 280,
    hasCharger: false,
    openTime: '24小时'
  }
];

const CHARGING_STATIONS_DATA: Omit<ChargingStation, 'status'>[] = [
  { id: 'c1', parkingId: '1', name: '快充桩A01', type: 'fast', power: 120, pricePerKwh: 1.5 },
  { id: 'c2', parkingId: '1', name: '快充桩A02', type: 'fast', power: 120, pricePerKwh: 1.5 },
  { id: 'c3', parkingId: '1', name: '慢充桩B01', type: 'slow', power: 7, pricePerKwh: 0.8 },
  { id: 'c4', parkingId: '1', name: '慢充桩B02', type: 'slow', power: 7, pricePerKwh: 0.8 },
  { id: 'c5', parkingId: '2', name: '快充桩C01', type: 'fast', power: 120, pricePerKwh: 1.6 },
  { id: 'c6', parkingId: '2', name: '快充桩C02', type: 'fast', power: 120, pricePerKwh: 1.6 },
  { id: 'c7', parkingId: '4', name: '快充桩D01', type: 'fast', power: 180, pricePerKwh: 1.4 },
  { id: 'c8', parkingId: '4', name: '慢充桩D02', type: 'slow', power: 7, pricePerKwh: 0.7 },
  { id: 'c9', parkingId: '5', name: '快充桩E01', type: 'fast', power: 120, pricePerKwh: 1.5 },
  { id: 'c10', parkingId: '7', name: '快充桩F01', type: 'fast', power: 120, pricePerKwh: 1.8 }
];

export const mapService = {
  async getCurrentLocation(): Promise<UserLocation> {
    try {
      const res = await Taro.getLocation({
        type: 'gcj02',
        isHighAccuracy: true
      });
      
      const address = await this.reverseGeocode(res.latitude, res.longitude);
      
      return {
        latitude: res.latitude,
        longitude: res.longitude,
        address,
        city: '北京市'
      };
    } catch (error) {
      console.error('[MapService] 获取位置失败，使用默认位置', error);
      return DEFAULT_LOCATION;
    }
  },

  async reverseGeocode(latitude: number, longitude: number): Promise<string> {
    await new Promise(resolve => setTimeout(resolve, 500));
    
    const addresses = [
      '市中心商业区',
      '人民广场附近',
      '科技园南区',
      '金融街中心'
    ];
    return addresses[Math.floor(Math.random() * addresses.length)];
  },

  calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distance = R * c;
    return Math.round(distance * 10) / 10;
  },

  async getNearbyParkingLots(location: UserLocation, radius: number = 5): Promise<ParkingLot[]> {
    await new Promise(resolve => setTimeout(resolve, 800));
    
    const lotsWithDistance = PARKING_LOTS_DATA.map(lot => {
      const distance = this.calculateDistance(
        location.latitude,
        location.longitude,
        lot.latitude,
        lot.longitude
      );
      return { ...lot, distance };
    });
    
    return lotsWithDistance
      .filter(lot => lot.distance <= radius)
      .sort((a, b) => a.distance - b.distance);
  },

  async getChargingStations(parkingId?: string): Promise<ChargingStation[]> {
    await new Promise(resolve => setTimeout(resolve, 500));
    
    let stations = CHARGING_STATIONS_DATA;
    if (parkingId) {
      stations = stations.filter(s => s.parkingId === parkingId);
    }
    
    const statuses: ChargingStation['status'][] = ['available', 'available', 'charging', 'available', 'offline'];
    
    return stations.map((station, index) => ({
      ...station,
      status: statuses[index % statuses.length]
    }));
  },

  async searchParkingLots(keyword: string, location: UserLocation): Promise<ParkingLot[]> {
    await new Promise(resolve => setTimeout(resolve, 600));
    
    const allLots = await this.getNearbyParkingLots(location, 10);
    
    if (!keyword.trim()) return allLots;
    
    const lowerKeyword = keyword.toLowerCase();
    return allLots.filter(lot =>
      lot.name.toLowerCase().includes(lowerKeyword) ||
      lot.address.toLowerCase().includes(lowerKeyword) ||
      lot.tags.some(tag => tag.toLowerCase().includes(lowerKeyword))
    );
  },

  async recognizeLicensePlate(imagePath?: string): Promise<string> {
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    const plates = ['京A88888', '京B66666', '京C12345', '京D99999'];
    return plates[Math.floor(Math.random() * plates.length)];
  },

  async getParkingLotDetail(parkingId: string): Promise<ParkingLot | null> {
    await new Promise(resolve => setTimeout(resolve, 400));
    
    const lot = PARKING_LOTS_DATA.find(p => p.id === parkingId);
    if (!lot) return null;
    
    return {
      ...lot,
      distance: 0,
      availableSpots: Math.max(0, lot.availableSpots + Math.floor(Math.random() * 20) - 10)
    };
  },

  async getPredictions(): Promise<{
    peakHours: string[];
    demandForecast: number[];
    priceSuggestions: { parkingId: string; suggestedPrice: number; reason: string }[];
  }> {
    await new Promise(resolve => setTimeout(resolve, 600));
    
    const hour = dayjs().hour();
    let peakHours: string[];
    
    if (hour < 12) {
      peakHours = ['07:00-09:00', '12:00-14:00', '17:00-19:00'];
    } else {
      peakHours = ['17:00-19:00', '20:00-22:00'];
    }
    
    return {
      peakHours,
      demandForecast: [30, 45, 60, 80, 95, 85, 70, 55, 40, 25, 35, 50],
      priceSuggestions: [
        { parkingId: '1', suggestedPrice: 8, reason: '临近高峰时段，车位需求紧张，建议涨价' },
        { parkingId: '2', suggestedPrice: 10, reason: '核心商圈，周末流量大' },
        { parkingId: '7', suggestedPrice: 12, reason: 'VIP专属区域，服务升级' }
      ]
    };
  }
};
