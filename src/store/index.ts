import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import dayjs from 'dayjs';
import {
  User,
  UserLocation,
  ParkingLot,
  Vehicle,
  Booking,
  ParkingSession,
  Order,
  ChargingStation,
  SharedParking,
  Violation,
  MonthlyCard,
  Invoice,
  Notification,
  AdminDashboardData
} from '@/types';

interface AppState {
  user: User | null;
  location: UserLocation | null;
  parkingLots: ParkingLot[];
  vehicles: Vehicle[];
  bookings: Booking[];
  parkingSessions: ParkingSession[];
  orders: Order[];
  chargingStations: ChargingStation[];
  sharedParkings: SharedParking[];
  violations: Violation[];
  monthlyCards: MonthlyCard[];
  invoices: Invoice[];
  notifications: Notification[];
  currentParkingSession: ParkingSession | null;
  currentCharging: ChargingStation | null;
  selectedVehicle: Vehicle | null;
}

interface AppActions {
  setUser: (user: User | null) => void;
  updateUserBalance: (amount: number) => void;
  updateUserCreditScore: (points: number) => void;
  calculateUserLevel: () => void;
  setLocation: (location: UserLocation) => void;
  setParkingLots: (lots: ParkingLot[]) => void;
  setChargingStations: (stations: ChargingStation[]) => void;
  updateParkingLotSpots: (parkingId: string, change: number) => void;
  addVehicle: (vehicle: Vehicle) => void;
  removeVehicle: (vehicleId: string) => void;
  setDefaultVehicle: (vehicleId: string) => void;
  setSelectedVehicle: (vehicle: Vehicle | null) => void;
  createBooking: (parkingLot: ParkingLot, vehicle: Vehicle) => Booking | null;
  cancelBooking: (bookingId: string) => boolean;
  checkBookingExpiry: () => void;
  startParkingSession: (parkingLot: ParkingLot, vehicle: Vehicle) => ParkingSession;
  endParkingSession: (sessionId: string, paymentMethod: string) => Order | null;
  calculateParkingFee: (entryTime: string, exitTime: string, pricePerHour: number) => number;
  createOrder: (order: Omit<Order, 'id'>) => Order;
  updateOrderStatus: (orderId: string, status: Order['status']) => void;
  createInvoice: (orderId: string, amount: number, type: 'personal' | 'company', title: string, email: string, taxNumber?: string) => Invoice;
  startCharging: (stationId: string) => boolean;
  endCharging: () => Order | null;
  updateChargingStatus: () => void;
  addSharedParking: (parking: Omit<SharedParking, 'id' | 'ownerId' | 'status'>) => SharedParking;
  rentSharedParking: (parkingId: string, from: string, to: string) => boolean;
  settleSharedEarnings: (parkingId: string) => boolean;
  queryViolations: (plateNumber: string) => Violation[];
  payViolation: (violationId: string) => boolean;
  purchaseMonthlyCard: (parkingId: string, type: 'monthly' | 'quarterly' | 'yearly', vehicle: Vehicle) => Order;
  checkMonthlyCardExpiry: () => MonthlyCard[];
  addNotification: (notification: Omit<Notification, 'id' | 'read' | 'createdAt'>) => void;
  markNotificationRead: (notificationId: string) => void;
  calculateDistance: (lat1: number, lon1: number, lat2: number, lon2: number) => number;
  recommendParkingLots: (lots: ParkingLot[], vehicle: Vehicle | null) => ParkingLot[];
  simulateRealTimeUpdate: () => void;
  getAdminDashboardData: (filters?: { area?: string; timeRange?: string }) => AdminDashboardData;
  exportMonthlyReport: (month?: string) => string;
}

const initialState: AppState = {
  user: {
    id: 'user_001',
    name: '智慧停车用户',
    phone: '13888888888',
    balance: 128.50,
    creditScore: 92,
    level: 'silver',
    totalSpent: 3680,
    totalParkingTimes: 128,
    registrationDate: '2023-01-15',
    notifications: []
  },
  location: null,
  parkingLots: [],
  vehicles: [
    {
      id: 'v_001',
      plateNumber: '京A88888',
      brand: '特斯拉',
      model: 'Model 3',
      color: '白色',
      isDefault: true
    },
    {
      id: 'v_002',
      plateNumber: '京B66666',
      brand: '奔驰',
      model: 'E300L',
      color: '黑色',
      isDefault: false
    }
  ],
  bookings: [],
  parkingSessions: [],
  orders: [],
  chargingStations: [],
  sharedParkings: [],
  violations: [],
  monthlyCards: [],
  invoices: [],
  notifications: [],
  currentParkingSession: null,
  currentCharging: null,
  selectedVehicle: null
};

export const useAppStore = create<AppState & AppActions>()(
  persist(
    (set, get) => ({
      ...initialState,

      setUser: (user) => set({ user }),

      updateUserBalance: (amount) => {
        const { user } = get();
        if (!user) return;
        const newBalance = Math.max(0, user.balance + amount);
        set({ user: { ...user, balance: newBalance } });
      },

      updateUserCreditScore: (points) => {
        const { user } = get();
        if (!user) return;
        const newScore = Math.max(0, Math.min(100, user.creditScore + points));
        set({ user: { ...user, creditScore: newScore } });
      },

      calculateUserLevel: () => {
        const { user } = get();
        if (!user) return;
        let level: User['level'] = 'basic';
        if (user.totalSpent >= 5000 || user.totalParkingTimes >= 200) {
          level = 'gold';
        } else if (user.totalSpent >= 1000 || user.totalParkingTimes >= 50) {
          level = 'silver';
        }
        if (user.level !== level) {
          set({ user: { ...user, level } });
          get().addNotification({
            type: 'system',
            title: '会员等级提升',
            content: `恭喜您，会员等级已提升为${level === 'gold' ? '金卡' : '银卡'}会员！`
          });
        }
      },

      setLocation: (location) => set({ location }),

      setParkingLots: (lots) => set({ parkingLots: lots }),

      setChargingStations: (stations) => set({ chargingStations: stations }),

      updateParkingLotSpots: (parkingId, change) => {
        const { parkingLots } = get();
        const updated = parkingLots.map(lot => {
          if (lot.id === parkingId) {
            const newAvailable = Math.max(0, lot.availableSpots + change);
            return { ...lot, availableSpots: newAvailable };
          }
          return lot;
        });
        set({ parkingLots: updated });
      },

      addVehicle: (vehicle) => {
        const { vehicles } = get();
        set({ vehicles: [...vehicles, vehicle] });
      },

      removeVehicle: (vehicleId) => {
        const { vehicles } = get();
        set({ vehicles: vehicles.filter(v => v.id !== vehicleId) });
      },

      setDefaultVehicle: (vehicleId) => {
        const { vehicles } = get();
        const updated = vehicles.map(v => ({
          ...v,
          isDefault: v.id === vehicleId
        }));
        set({ vehicles: updated });
      },

      setSelectedVehicle: (vehicle) => set({ selectedVehicle: vehicle }),

      createBooking: (parkingLot, vehicle) => {
        const { bookings, user } = get();
        if (!user) return null;
        
        const existingBooking = bookings.find(
          b => b.plateNumber === vehicle.plateNumber && b.status === 'locked'
        );
        if (existingBooking) {
          return null;
        }

        const now = dayjs();
        const expireTime = now.add(15, 'minute');
        
        const booking: Booking = {
          id: `book_${Date.now()}`,
          parkingId: parkingLot.id,
          parkingName: parkingLot.name,
          plateNumber: vehicle.plateNumber,
          spotNumber: `A${Math.floor(Math.random() * 100).toString().padStart(3, '0')}`,
          bookTime: now.format('YYYY-MM-DD HH:mm:ss'),
          expireTime: expireTime.format('YYYY-MM-DD HH:mm:ss'),
          status: 'locked'
        };

        set({ bookings: [...bookings, booking] });
        get().updateParkingLotSpots(parkingLot.id, -1);
        
        get().addNotification({
          type: 'booking',
          title: '车位预约成功',
          content: `${parkingLot.name} 车位${booking.spotNumber}已锁定，请在15分钟内入场，超时将扣除5元违约金。`
        });

        return booking;
      },

      cancelBooking: (bookingId) => {
        const { bookings } = get();
        const booking = bookings.find(b => b.id === bookingId);
        if (!booking || booking.status !== 'locked') return false;

        const updated = bookings.map(b => {
          if (b.id === bookingId) {
            return { ...b, status: 'cancelled' as const };
          }
          return b;
        });
        set({ bookings: updated });
        get().updateParkingLotSpots(booking.parkingId, 1);
        return true;
      },

      checkBookingExpiry: () => {
        const { bookings, user } = get();
        if (!user) return;

        const now = dayjs();
        let penaltyApplied = false;

        const updated = bookings.map(b => {
          if (b.status === 'locked' && dayjs(b.expireTime).isBefore(now)) {
            penaltyApplied = true;
            return { ...b, status: 'expired' as const, penaltyAmount: 5 };
          }
          return b;
        });

        if (penaltyApplied) {
          set({ bookings: updated });
          get().updateUserBalance(-5);
          get().addNotification({
            type: 'booking',
            title: '预约超时',
            content: '您的车位预约已超时，已扣除5元违约金。'
          });
        }
      },

      startParkingSession: (parkingLot, vehicle) => {
        const { parkingSessions, bookings } = get();
        const now = dayjs();
        
        const activeBooking = bookings.find(
          b => b.plateNumber === vehicle.plateNumber && 
               b.parkingId === parkingLot.id && 
               b.status === 'locked'
        );

        if (activeBooking) {
          const updatedBookings = bookings.map(b => {
            if (b.id === activeBooking.id) {
              return { ...b, status: 'parked' as const };
            }
            return b;
          });
          set({ bookings: updatedBookings });
        }

        const session: ParkingSession = {
          id: `session_${Date.now()}`,
          parkingId: parkingLot.id,
          parkingName: parkingLot.name,
          plateNumber: vehicle.plateNumber,
          entryTime: now.format('YYYY-MM-DD HH:mm:ss'),
          status: 'ongoing'
        };

        set({ 
          parkingSessions: [...parkingSessions, session],
          currentParkingSession: session
        });

        get().addNotification({
          type: 'payment',
          title: '入场成功',
          content: `已识别车牌${vehicle.plateNumber}，开始计时。`
        });

        return session;
      },

      endParkingSession: (sessionId, paymentMethod) => {
        const { parkingSessions, parkingLots, user } = get();
        const session = parkingSessions.find(s => s.id === sessionId);
        if (!session || session.status !== 'ongoing') return null;

        const parkingLot = parkingLots.find(p => p.id === session.parkingId);
        if (!parkingLot) return null;

        const now = dayjs();
        const exitTime = now.format('YYYY-MM-DD HH:mm:ss');
        
        const durationMinutes = now.diff(dayjs(session.entryTime), 'minute');
        const durationHours = Math.ceil(durationMinutes / 60);
        
        let amount = durationHours * parkingLot.price;
        
        if (user) {
          const discount = user.level === 'gold' ? 0.8 : user.level === 'silver' ? 0.9 : 1;
          const freeMinutes = user.level === 'gold' ? 60 : user.level === 'silver' ? 30 : 15;
          if (durationMinutes <= freeMinutes) {
            amount = 0;
          } else {
            amount = Math.ceil((durationMinutes - freeMinutes) / 60) * parkingLot.price * discount;
          }
        }

        const updatedSessions = parkingSessions.map(s => {
          if (s.id === sessionId) {
            return {
              ...s,
              exitTime,
              duration: durationMinutes,
              amount: Math.max(0, Number(amount.toFixed(2))),
              status: 'completed' as const,
              paymentMethod
            };
          }
          return s;
        });

        set({ 
          parkingSessions: updatedSessions,
          currentParkingSession: null
        });

        get().updateParkingLotSpots(session.parkingId, 1);

        if (amount > 0) {
          const order = get().createOrder({
            parkingName: session.parkingName,
            plateNumber: session.plateNumber,
            entryTime: session.entryTime,
            exitTime,
            duration: `${Math.floor(durationMinutes / 60)}小时${durationMinutes % 60}分`,
            amount: Math.max(0, Number(amount.toFixed(2))),
            status: 'paid',
            type: 'parking',
            paymentMethod,
            paidAt: exitTime
          });

          if (paymentMethod === 'balance') {
            get().updateUserBalance(-amount);
          }

          if (user) {
            set({
              user: {
                ...user,
                totalSpent: user.totalSpent + amount,
                totalParkingTimes: user.totalParkingTimes + 1
              }
            });
            get().calculateUserLevel();
          }

          get().addNotification({
            type: 'payment',
            title: '缴费成功',
            content: `停车${Math.floor(durationMinutes / 60)}小时${durationMinutes % 60}分，费用¥${amount.toFixed(2)}。`
          });

          return order;
        }

        return null;
      },

      calculateParkingFee: (entryTime, exitTime, pricePerHour) => {
        const durationMinutes = dayjs(exitTime).diff(dayjs(entryTime), 'minute');
        const durationHours = Math.ceil(durationMinutes / 60);
        return durationHours * pricePerHour;
      },

      createOrder: (order) => {
        const { orders } = get();
        const newOrder: Order = {
          ...order,
          id: `order_${Date.now()}`
        };
        set({ orders: [...orders, newOrder] });
        return newOrder;
      },

      updateOrderStatus: (orderId, status) => {
        const { orders } = get();
        const updated = orders.map(o => {
          if (o.id === orderId) {
            return { ...o, status };
          }
          return o;
        });
        set({ orders: updated });
      },

      createInvoice: (orderId, amount, type, title, email, taxNumber) => {
        const { invoices } = get();
        const invoice: Invoice = {
          id: `inv_${Date.now()}`,
          orderId,
          amount,
          type,
          title,
          taxNumber,
          email,
          status: 'pending'
        };
        
        setTimeout(() => {
          const { invoices } = get();
          const updated = invoices.map(i => {
            if (i.id === invoice.id) {
              return {
                ...i,
                status: 'issued' as const,
                issuedAt: dayjs().format('YYYY-MM-DD HH:mm:ss'),
                invoiceUrl: `https://invoice.example.com/${invoice.id}`
              };
            }
            return i;
          });
          set({ invoices: updated });
          
          get().addNotification({
            type: 'system',
            title: '发票已开具',
            content: `电子发票已发送至${email}，请注意查收。`
          });
        }, 2000);

        set({ invoices: [...invoices, invoice] });
        return invoice;
      },

      startCharging: (stationId) => {
        const { chargingStations, user } = get();
        if (!user) return false;

        const station = chargingStations.find(s => s.id === stationId);
        if (!station || station.status !== 'available') return false;

        const updated = chargingStations.map(s => {
          if (s.id === stationId) {
            return {
              ...s,
              status: 'charging' as const,
              startTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
              userId: user.id,
              currentPower: s.power,
              chargedKwh: 0
            };
          }
          return s;
        });

        set({ 
          chargingStations: updated,
          currentCharging: updated.find(s => s.id === stationId) || null
        });

        get().addNotification({
          type: 'system',
          title: '充电已开始',
          content: `${station.name} 已开始充电，请拔枪后结束充电。`
        });

        return true;
      },

      endCharging: () => {
        const { currentCharging, chargingStations, user } = get();
        if (!currentCharging || !user) return null;

        const now = dayjs();
        const startTime = dayjs(currentCharging.startTime);
        const durationHours = now.diff(startTime, 'hour', true);
        const chargedKwh = Number((durationHours * currentCharging.power * 0.8).toFixed(2));
        const amount = Number((chargedKwh * currentCharging.pricePerKwh).toFixed(2));

        const updated = chargingStations.map(s => {
          if (s.id === currentCharging.id) {
            return {
              ...s,
              status: 'available' as const,
              startTime: undefined,
              userId: undefined,
              currentPower: undefined,
              chargedKwh
            };
          }
          return s;
        });

        set({ 
          chargingStations: updated,
          currentCharging: null
        });

        const order = get().createOrder({
          parkingName: currentCharging.name,
          plateNumber: user.phone,
          entryTime: currentCharging.startTime || now.format('YYYY-MM-DD HH:mm:ss'),
          exitTime: now.format('YYYY-MM-DD HH:mm:ss'),
          duration: `${chargedKwh}kWh`,
          amount,
          status: 'paid',
          type: 'charging',
          paymentMethod: 'balance',
          paidAt: now.format('YYYY-MM-DD HH:mm:ss')
        });

        get().updateUserBalance(-amount);

        get().addNotification({
          type: 'payment',
          title: '充电完成',
          content: `充电${chargedKwh}度，费用¥${amount.toFixed(2)}，已从余额扣除。`
        });

        return order;
      },

      updateChargingStatus: () => {
        const { currentCharging, chargingStations } = get();
        if (!currentCharging || !currentCharging.startTime) return;

        const now = dayjs();
        const startTime = dayjs(currentCharging.startTime);
        const durationHours = now.diff(startTime, 'hour', true);
        const chargedKwh = Number((durationHours * currentCharging.power * 0.8).toFixed(2));

        const updated = chargingStations.map(s => {
          if (s.id === currentCharging.id) {
            return { ...s, chargedKwh };
          }
          return s;
        });

        set({ 
          chargingStations: updated,
          currentCharging: { ...currentCharging, chargedKwh }
        });
      },

      addSharedParking: (parking) => {
        const { sharedParkings, user } = get();
        if (!user) return parking as SharedParking;

        const newParking: SharedParking = {
          ...parking,
          id: `share_${Date.now()}`,
          ownerId: user.id,
          ownerName: user.name,
          ownerPhone: user.phone,
          status: 'available'
        };

        set({ sharedParkings: [...sharedParkings, newParking] });

        get().addNotification({
          type: 'system',
          title: '车位发布成功',
          content: `您的车位已成功发布，可在"我的共享"中查看。`
        });

        return newParking;
      },

      rentSharedParking: (parkingId, from, to) => {
        const { sharedParkings, user } = get();
        if (!user) return false;

        const parking = sharedParkings.find(p => p.id === parkingId);
        if (!parking || parking.status !== 'available') return false;

        const durationDays = dayjs(to).diff(dayjs(from), 'day') + 1;
        const amount = durationDays * parking.pricePerDay;

        if (user.balance < amount) return false;

        const updated = sharedParkings.map(p => {
          if (p.id === parkingId) {
            return {
              ...p,
              status: 'rented' as const,
              renterId: user.id,
              renterName: user.name,
              rentedFrom: from,
              rentedTo: to,
              earnings: amount
            };
          }
          return p;
        });

        set({ sharedParkings: updated });
        get().updateUserBalance(-amount);

        get().addNotification({
          type: 'system',
          title: '车位租用成功',
          content: `已成功租用${parking.address}的车位，租期${durationDays}天，费用¥${amount}。`
        });

        return true;
      },

      settleSharedEarnings: (parkingId) => {
        const { sharedParkings, user } = get();
        if (!user) return false;

        const parking = sharedParkings.find(p => p.id === parkingId);
        if (!parking || parking.status !== 'rented' || !parking.earnings) return false;

        const platformFee = Number((parking.earnings * 0.1).toFixed(2));
        const ownerEarnings = Number((parking.earnings - platformFee).toFixed(2));

        const updated = sharedParkings.map(p => {
          if (p.id === parkingId) {
            return { ...p, status: 'expired' as const };
          }
          return p;
        });

        set({ sharedParkings: updated });
        get().updateUserBalance(ownerEarnings);

        get().addNotification({
          type: 'payment',
          title: '共享收益到账',
          content: `车位出租收益¥${ownerEarnings}（扣除平台服务费¥${platformFee}）已到账。`
        });

        return true;
      },

      queryViolations: (plateNumber) => {
        const mockViolations: Violation[] = [
          {
            id: `vio_${Date.now()}_1`,
            plateNumber,
            violationTime: '2024-01-10 14:30:00',
            violationLocation: '建国门外大街',
            violationType: '违停',
            fineAmount: 200,
            deductionPoints: 0,
            status: 'unpaid'
          },
          {
            id: `vio_${Date.now()}_2`,
            plateNumber,
            violationTime: '2024-01-08 09:15:00',
            violationLocation: '三环路主路',
            violationType: '超速10%以下',
            fineAmount: 100,
            deductionPoints: 3,
            status: 'unpaid'
          }
        ];
        
        set({ violations: mockViolations });
        return mockViolations;
      },

      payViolation: (violationId) => {
        const { violations, user } = get();
        if (!user) return false;

        const violation = violations.find(v => v.id === violationId);
        if (!violation || violation.status !== 'unpaid') return false;
        if (user.balance < violation.fineAmount) return false;

        const updated = violations.map(v => {
          if (v.id === violationId) {
            return {
              ...v,
              status: 'paid' as const,
              paidAt: dayjs().format('YYYY-MM-DD HH:mm:ss')
            };
          }
          return v;
        });

        set({ violations: updated });
        get().updateUserBalance(-violation.fineAmount);
        get().updateUserCreditScore(-5);

        get().createOrder({
          parkingName: violation.violationType,
          plateNumber: violation.plateNumber,
          entryTime: violation.violationTime,
          exitTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
          amount: violation.fineAmount,
          status: 'paid',
          type: 'violation',
          paymentMethod: 'balance',
          paidAt: dayjs().format('YYYY-MM-DD HH:mm:ss')
        });

        get().addNotification({
          type: 'violation',
          title: '违章代缴成功',
          content: `已成功代缴¥${violation.fineAmount}违章罚款，信用分扣除5分。`
        });

        return true;
      },

      purchaseMonthlyCard: (parkingId, type, vehicle) => {
        const { monthlyCards, parkingLots, user } = get();
        const parkingLot = parkingLots.find(p => p.id === parkingId);
        if (!parkingLot || !user) {
          return get().createOrder({
            parkingName: '月卡购买',
            plateNumber: vehicle.plateNumber,
            entryTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
            amount: 0,
            status: 'cancelled',
            type: 'monthly'
          });
        }

        const prices = {
          monthly: parkingLot.monthlyPrice || 300,
          quarterly: (parkingLot.monthlyPrice || 300) * 2.8,
          yearly: (parkingLot.monthlyPrice || 300) * 11
        };

        const durations = {
          monthly: 30,
          quarterly: 90,
          yearly: 365
        };

        const price = prices[type];
        const duration = durations[type];

        if (user.balance < price) {
          return get().createOrder({
            parkingName: parkingLot.name,
            plateNumber: vehicle.plateNumber,
            entryTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
            amount: price,
            status: 'cancelled',
            type: 'monthly'
          });
        }

        const existingCard = monthlyCards.find(
          c => c.parkingId === parkingId && 
               c.plateNumber === vehicle.plateNumber && 
               c.status === 'active'
        );

        let startDate = dayjs();
        if (existingCard) {
          startDate = dayjs(existingCard.endDate).add(1, 'day');
        }
        const endDate = startDate.add(duration - 1, 'day');

        const card: MonthlyCard = {
          id: `card_${Date.now()}`,
          parkingId,
          parkingName: parkingLot.name,
          type,
          plateNumber: vehicle.plateNumber,
          startDate: startDate.format('YYYY-MM-DD'),
          endDate: endDate.format('YYYY-MM-DD'),
          price,
          status: 'active',
          usedDays: 0,
          remainingDays: duration,
          autoRenew: false
        };

        if (existingCard) {
          const updatedCards = monthlyCards.map(c => {
            if (c.id === existingCard.id) {
              return { ...c, status: 'renewed' as const };
            }
            return c;
          });
          set({ monthlyCards: [...updatedCards, card] });
        } else {
          set({ monthlyCards: [...monthlyCards, card] });
        }

        get().updateUserBalance(-price);

        const order = get().createOrder({
          parkingName: parkingLot.name,
          plateNumber: vehicle.plateNumber,
          entryTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
          exitTime: endDate.format('YYYY-MM-DD HH:mm:ss'),
          amount: price,
          status: 'paid',
          type: 'monthly',
          paymentMethod: 'balance',
          paidAt: dayjs().format('YYYY-MM-DD HH:mm:ss')
        });

        get().addNotification({
          type: 'monthly',
          title: '月卡购买成功',
          content: `${parkingLot.name} ${type === 'monthly' ? '月卡' : type === 'quarterly' ? '季卡' : '年卡'}已激活，有效期至${endDate.format('YYYY-MM-DD')}。`
        });

        return order;
      },

      checkMonthlyCardExpiry: () => {
        const { monthlyCards } = get();
        const now = dayjs();
        const expiringCards: MonthlyCard[] = [];

        const updated = monthlyCards.map(card => {
          if (card.status === 'active') {
            const endDate = dayjs(card.endDate);
            const remainingDays = endDate.diff(now, 'day') + 1;
            const usedDays = now.diff(dayjs(card.startDate), 'day') + 1;
            
            if (remainingDays <= 3 && remainingDays > 0) {
              expiringCards.push({ ...card, remainingDays, usedDays });
            }
            
            if (remainingDays <= 0) {
              return { ...card, status: 'expired' as const, remainingDays: 0, usedDays: card.remainingDays };
            }
            
            return { ...card, remainingDays, usedDays };
          }
          return card;
        });

        set({ monthlyCards: updated });

        expiringCards.forEach(card => {
          get().addNotification({
            type: 'monthly',
            title: '月卡即将到期',
            content: `您在${card.parkingName}的月卡将在${card.remainingDays}天后到期，请及时续费。`
          });
        });

        return expiringCards;
      },

      addNotification: (notification) => {
        const { notifications, user } = get();
        const newNotification: Notification = {
          ...notification,
          id: `notif_${Date.now()}`,
          read: false,
          createdAt: dayjs().format('YYYY-MM-DD HH:mm:ss')
        };
        
        set({ notifications: [newNotification, ...notifications] });
        
        if (user) {
          set({
            user: {
              ...user,
              notifications: [newNotification, ...user.notifications]
            }
          });
        }
      },

      markNotificationRead: (notificationId) => {
        const { notifications, user } = get();
        const updated = notifications.map(n => {
          if (n.id === notificationId) {
            return { ...n, read: true };
          }
          return n;
        });
        set({ notifications: updated });
        
        if (user) {
          set({
            user: {
              ...user,
              notifications: user.notifications.map(n => 
                n.id === notificationId ? { ...n, read: true } : n
              )
            }
          });
        }
      },

      calculateDistance: (lat1, lon1, lat2, lon2) => {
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

      recommendParkingLots: (lots, vehicle) => {
        if (!vehicle) return lots;
        
        const { user } = get();
        const now = dayjs();
        const hour = now.hour();
        const isPeak = (hour >= 7 && hour <= 9) || (hour >= 17 && hour <= 19);
        
        const scored = lots.map(lot => {
          let score = 0;
          
          score += (500 - lot.availableSpots) * 0.01;
          score += (50 - lot.distance * 10);
          score += (20 - lot.price);
          score += lot.rating * 5;
          
          if (isPeak && lot.tags.includes('24小时')) {
            score += 10;
          }
          
          if (user) {
            if (user.level === 'silver' || user.level === 'gold') {
              score += 5;
            }
          }
          
          if (lot.tags.includes('有充电桩')) {
            score += 5;
          }
          
          return { ...lot, score };
        });
        
        const sorted = scored.sort((a, b) => b.score - a.score);
        return sorted.map((lot, index) => ({
          ...lot,
          isRecommended: index < 2
        }));
      },

      simulateRealTimeUpdate: () => {
        const { parkingLots, chargingStations } = get();
        
        const updatedLots = parkingLots.map(lot => {
          const change = Math.floor(Math.random() * 5) - 2;
          const newAvailable = Math.max(0, Math.min(lot.totalSpots, lot.availableSpots + change));
          return { ...lot, availableSpots: newAvailable };
        });
        
        const updatedStations = chargingStations.map(station => {
          if (station.status === 'available' && Math.random() < 0.1) {
            return { ...station, status: 'charging' as const };
          } else if (station.status === 'charging' && Math.random() < 0.05) {
            return { ...station, status: 'available' as const };
          }
          return station;
        });
        
        set({
          parkingLots: updatedLots,
          chargingStations: updatedStations
        });
      },

      getAdminDashboardData: (filters) => {
        const { parkingLots, chargingStations, orders, sharedParkings, monthlyCards, bookings } = get();
        
        const filteredLots = filters?.area 
          ? parkingLots.filter(lot => lot.address.includes(filters.area!))
          : parkingLots;

        const totalParkingLots = filteredLots.length;
        const totalSpots = filteredLots.reduce((sum, lot) => sum + lot.totalSpots, 0);
        const occupiedSpots = filteredLots.reduce((sum, lot) => sum + (lot.totalSpots - lot.availableSpots), 0);
        const occupancyRate = totalSpots > 0 ? Math.round((occupiedSpots / totalSpots) * 100) : 0;

        const today = dayjs().format('YYYY-MM-DD');
        const todayOrders = orders.filter(o => 
          o.paidAt && dayjs(o.paidAt).format('YYYY-MM-DD') === today
        );
        const todayRevenue = todayOrders.reduce((sum, o) => sum + o.amount, 0);

        const monthStart = dayjs().startOf('month');
        const monthOrders = orders.filter(o => 
          o.paidAt && dayjs(o.paidAt).isAfter(monthStart)
        );
        const monthRevenue = monthOrders.reduce((sum, o) => sum + o.amount, 0);

        const turnoverRate = totalSpots > 0 ? Math.round((todayOrders.length / totalSpots) * 100) : 0;
        const complaintRate = 2 + Math.random() * 3;

        const totalChargers = chargingStations.length;
        const activeChargers = chargingStations.filter(s => s.status === 'charging').length;
        const chargerUsageRate = totalChargers > 0 ? Math.round((activeChargers / totalChargers) * 100) : 0;

        const activeMembers = monthlyCards.filter(m => m.status === 'active').length + 50;
        const sharedTransactions = sharedParkings.filter(s => s.status === 'rented').length;

        const peakHours = ['08:00-09:30', '12:00-13:30', '17:30-19:30'];
        const demandForecast = Array.from({ length: 24 }, (_, i) => {
          const baseDemand = 40 + Math.sin((i - 8) * Math.PI / 12) * 30;
          return Math.max(10, Math.min(95, Math.round(baseDemand + Math.random() * 10)));
        });

        const priceSuggestion = filteredLots.slice(0, 3).map(lot => {
          const currentDemand = (lot.totalSpots - lot.availableSpots) / lot.totalSpots;
          let suggestedPrice = lot.price;
          let reason = '价格合理，无需调整';
          
          if (currentDemand > 0.85) {
            suggestedPrice = Number((lot.price * 1.2).toFixed(1));
            reason = '高峰时段，需求旺盛，建议提价20%增加收益';
          } else if (currentDemand < 0.3) {
            suggestedPrice = Number((lot.price * 0.8).toFixed(1));
            reason = '空闲率高，建议降价20%吸引更多车主';
          }
          
          return {
            parkingId: lot.id,
            suggestedPrice,
            reason
          };
        });

        return {
          totalParkingLots,
          totalSpots,
          occupiedSpots,
          occupancyRate,
          todayRevenue,
          monthRevenue,
          turnoverRate,
          complaintRate,
          chargerUsageRate,
          todayOrders: todayOrders.length,
          activeMembers,
          sharedTransactions,
          predictions: {
            peakHours,
            demandForecast,
            priceSuggestion
          }
        };
      },

      exportMonthlyReport: (month) => {
        const { parkingLots, orders, sharedParkings, chargingStations, monthlyCards } = get();
        
        const targetMonth = month || dayjs().format('YYYY-MM');
        const [year, monthNum] = targetMonth.split('-');
        
        const startDate = dayjs(`${year}-${monthNum}-01`);
        const endDate = startDate.endOf('month');
        
        const monthOrders = orders.filter(o => 
          o.paidAt && dayjs(o.paidAt).isBetween(startDate, endDate, null, '[]')
        );

        let report = '=== 智慧停车月度运营报告 ===\n';
        report += `报告月份: ${targetMonth}\n`;
        report += `生成时间: ${dayjs().format('YYYY-MM-DD HH:mm:ss')}\n\n`;
        
        report += '--- 一、停车场营收统计 ---\n';
        parkingLots.forEach(lot => {
          const lotOrders = monthOrders.filter(o => o.parkingName === lot.name);
          const revenue = lotOrders.reduce((sum, o) => sum + o.amount, 0);
          const orderCount = lotOrders.length;
          report += `${lot.name}:\n`;
          report += `  订单数: ${orderCount} 笔\n`;
          report += `  营收: ¥${revenue.toFixed(2)}\n`;
          report += `  总车位: ${lot.totalSpots} 个\n`;
          report += `  平均价格: ¥${lot.price}/小时\n\n`;
        });
        
        const totalRevenue = monthOrders.reduce((sum, o) => sum + o.amount, 0);
        const totalOrders = monthOrders.length;
        report += `\n停车场总计营收: ¥${totalRevenue.toFixed(2)}\n`;
        report += `总订单数: ${totalOrders} 笔\n\n`;
        
        report += '--- 二、会员活跃度分析 ---\n';
        const activeCards = monthlyCards.filter(m => 
          dayjs(m.endDate).isAfter(startDate) && m.status !== 'expired'
        );
        const monthlyType = activeCards.filter(c => c.type === 'monthly').length;
        const quarterlyType = activeCards.filter(c => c.type === 'quarterly').length;
        const yearlyType = activeCards.filter(c => c.type === 'yearly').length;
        
        report += `活跃会员总数: ${activeCards.length} 人\n`;
        report += `月卡用户: ${monthlyType} 人\n`;
        report += `季卡用户: ${quarterlyType} 人\n`;
        report += `年卡用户: ${yearlyType} 人\n`;
        report += `会员续费率: ${Math.round((monthlyType / Math.max(1, activeCards.length)) * 100)}%\n\n`;
        
        report += '--- 三、共享车位交易量 ---\n';
        const sharedInMonth = sharedParkings.filter(s => 
          s.rentedAt && dayjs(s.rentedAt).isBetween(startDate, endDate, null, '[]')
        );
        const sharedRevenue = sharedInMonth.reduce((sum, s) => sum + (s.earnings || 0), 0);
        report += `发布车位: ${sharedParkings.filter(s => s.status === 'available').length} 个\n`;
        report += `本月成交: ${sharedInMonth.length} 笔\n`;
        report += `交易总额: ¥${sharedRevenue.toFixed(2)}\n`;
        report += `平台佣金(10%): ¥${(sharedRevenue * 0.1).toFixed(2)}\n\n`;
        
        report += '--- 四、充电桩使用率 ---\n';
        const chargingOrders = monthOrders.filter(o => o.type === 'charging');
        const chargingRevenue = chargingOrders.reduce((sum, o) => sum + o.amount, 0);
        const totalChargerHours = chargingStations.length * 30 * 24;
        const usedHours = chargingOrders.length * 2;
        const chargerUsage = Math.round((usedHours / totalChargerHours) * 100);
        
        report += `充电桩总数: ${chargingStations.length} 个\n`;
        report += `快充桩: ${chargingStations.filter(s => s.type === 'fast').length} 个\n`;
        report += `慢充桩: ${chargingStations.filter(s => s.type === 'slow').length} 个\n`;
        report += `本月充电次数: ${chargingOrders.length} 次\n`;
        report += `充电营收: ¥${chargingRevenue.toFixed(2)}\n`;
        report += `使用率: ${chargerUsage}%\n\n`;
        
        report += '--- 五、运营指标汇总 ---\n';
        report += `总营收: ¥${(totalRevenue + sharedRevenue + chargingRevenue).toFixed(2)}\n`;
        report += `日均订单: ${Math.round(totalOrders / 30)} 笔\n`;
        report += `客单价: ¥${(totalRevenue / Math.max(1, totalOrders)).toFixed(2)}\n`;
        
        return report;
      }
    }),
    {
      name: 'smart-parking-storage'
    }
  )
);
