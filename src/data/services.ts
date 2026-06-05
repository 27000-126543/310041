import { ServiceItemType, ChargingStation, SharedParking } from '@/types';

export const serviceItems: ServiceItemType[] = [
  {
    id: '1',
    name: '共享车位',
    icon: '🚗',
    path: '/pages/share-publish/index',
    badge: '热门'
  },
  {
    id: '2',
    name: '充电桩',
    icon: '⚡',
    path: '/pages/charger-detail/index'
  },
  {
    id: '3',
    name: '月卡办理',
    icon: '🎫',
    path: '/pages/monthly-card/index'
  },
  {
    id: '4',
    name: '违章查询',
    icon: '📋',
    path: '/pages/violation-query/index',
    badge: '新'
  },
  {
    id: '5',
    name: '电子发票',
    icon: '📄',
    path: '/pages/invoice/index'
  },
  {
    id: '6',
    name: '车辆管理',
    icon: '🚙',
    path: '/pages/vehicle-manage/index'
  },
  {
    id: '7',
    name: '管理员看板',
    icon: '📊',
    path: '/pages/admin-dashboard/index'
  },
  {
    id: '8',
    name: '更多服务',
    icon: '📦',
    path: '/pages/parking-detail/index'
  }
];

export const chargingStations: ChargingStation[] = [
  {
    id: '1',
    name: '快充桩A01',
    type: 'fast',
    status: 'available',
    power: 120,
    price: 1.5
  },
  {
    id: '2',
    name: '快充桩A02',
    type: 'fast',
    status: 'charging',
    power: 120,
    price: 1.5
  },
  {
    id: '3',
    name: '慢充桩B01',
    type: 'slow',
    status: 'available',
    power: 7,
    price: 0.8
  },
  {
    id: '4',
    name: '慢充桩B02',
    type: 'slow',
    status: 'offline',
    power: 7,
    price: 0.8
  }
];

export const sharedParkings: SharedParking[] = [
  {
    id: '1',
    address: '阳光花园3栋地下车位12号',
    owner: '张先生',
    availableTime: '工作日 18:00-08:00',
    price: 15
  },
  {
    id: '2',
    address: '翠湖苑5号楼车位08号',
    owner: '李女士',
    availableTime: '全天 周末',
    price: 20
  },
  {
    id: '3',
    address: '金色家园2号车位',
    owner: '王先生',
    availableTime: '工作日 09:00-18:00',
    price: 12
  }
];
