import { Order } from '@/types';

export const orders: Order[] = [
  {
    id: '1',
    parkingName: '万达广场地下停车场',
    plateNumber: '京A88888',
    entryTime: '2024-01-15 14:30',
    exitTime: '2024-01-15 16:45',
    duration: '2小时15分',
    amount: 15,
    status: 'completed',
    type: 'parking'
  },
  {
    id: '2',
    parkingName: '科技园A区停车场',
    plateNumber: '京A88888',
    entryTime: '2024-01-15 09:00',
    amount: 0,
    status: 'ongoing',
    type: 'parking'
  },
  {
    id: '3',
    parkingName: '城市中心广场停车场',
    plateNumber: '京B66666',
    entryTime: '2024-01-14 10:00',
    exitTime: '2024-01-14 12:30',
    duration: '2小时30分',
    amount: 20,
    status: 'completed',
    type: 'parking'
  },
  {
    id: '4',
    parkingName: '市民中心地下车库',
    plateNumber: '京A88888',
    entryTime: '2024-01-13 15:20',
    exitTime: '2024-01-13 17:00',
    duration: '1小时40分',
    amount: 6,
    status: 'completed',
    type: 'booking'
  },
  {
    id: '5',
    parkingName: '高铁站快充站',
    plateNumber: '京A88888',
    entryTime: '2024-01-12 11:00',
    exitTime: '2024-01-12 12:00',
    duration: '充电1小时',
    amount: 45,
    status: 'completed',
    type: 'charging'
  }
];
