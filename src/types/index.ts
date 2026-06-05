export interface UserLocation {
  latitude: number;
  longitude: number;
  address: string;
  city: string;
}

export interface ParkingLot {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  distance: number;
  price: number;
  priceUnit: string;
  totalSpots: number;
  availableSpots: number;
  rating: number;
  tags: string[];
  image: string;
  isRecommended?: boolean;
  monthlyPrice?: number;
  quarterlyPrice?: number;
  hasCharger?: boolean;
  chargerCount?: number;
  availableChargers?: number;
  openTime?: string;
}

export interface Vehicle {
  id: string;
  plateNumber: string;
  brand: string;
  model: string;
  color: string;
  isDefault: boolean;
}

export interface Booking {
  id: string;
  parkingId: string;
  parkingName: string;
  plateNumber: string;
  spotNumber?: string;
  bookTime: string;
  expireTime: string;
  status: 'locked' | 'parked' | 'expired' | 'cancelled';
  penaltyAmount?: number;
}

export interface ParkingSession {
  id: string;
  parkingId: string;
  parkingName: string;
  plateNumber: string;
  entryTime: string;
  exitTime?: string;
  duration?: number;
  amount?: number;
  status: 'ongoing' | 'completed' | 'paid';
  paidAmount?: number;
  paymentMethod?: string;
  invoiceId?: string;
}

export interface Order {
  id: string;
  parkingName: string;
  plateNumber: string;
  entryTime: string;
  exitTime?: string;
  duration?: string;
  amount: number;
  status: 'ongoing' | 'completed' | 'cancelled' | 'paid' | 'refunded';
  type: 'parking' | 'booking' | 'charging' | 'monthly' | 'violation';
  paymentMethod?: string;
  paidAt?: string;
}

export interface MemberLevel {
  level: 'basic' | 'silver' | 'gold';
  name: string;
  discount: number;
  freeMinutes: number;
  priorityBooking: boolean;
}

export interface ServiceItemType {
  id: string;
  name: string;
  icon: string;
  path: string;
  badge?: string;
}

export interface ChargingStation {
  id: string;
  parkingId: string;
  name: string;
  type: 'fast' | 'slow';
  status: 'available' | 'charging' | 'offline' | 'reserved';
  power: number;
  pricePerKwh: number;
  currentPower?: number;
  chargedKwh?: number;
  startTime?: string;
  userId?: string;
}

export interface SharedParking {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerPhone: string;
  address: string;
  spotNumber: string;
  availableFrom: string;
  availableTo: string;
  pricePerDay: number;
  pricePerHour: number;
  status: 'available' | 'rented' | 'expired';
  renterId?: string;
  renterName?: string;
  rentedFrom?: string;
  rentedTo?: string;
  earnings?: number;
}

export interface Violation {
  id: string;
  plateNumber: string;
  violationTime: string;
  violationLocation: string;
  violationType: string;
  fineAmount: number;
  deductionPoints: number;
  status: 'unpaid' | 'paid' | 'disputed';
  paidAt?: string;
}

export interface MonthlyCard {
  id: string;
  parkingId: string;
  parkingName: string;
  type: 'monthly' | 'quarterly' | 'yearly';
  plateNumber: string;
  startDate: string;
  endDate: string;
  price: number;
  status: 'active' | 'expired' | 'renewed';
  usedDays: number;
  remainingDays: number;
  autoRenew: boolean;
}

export interface Invoice {
  id: string;
  orderId: string;
  amount: number;
  type: 'personal' | 'company';
  title: string;
  taxNumber?: string;
  email: string;
  status: 'pending' | 'issued' | 'failed';
  issuedAt?: string;
  invoiceUrl?: string;
}

export interface AdminDashboardData {
  totalParkingLots: number;
  totalSpots: number;
  occupiedSpots: number;
  occupancyRate: number;
  todayRevenue: number;
  monthRevenue: number;
  turnoverRate: number;
  complaintRate: number;
  chargerUsageRate: number;
  todayOrders: number;
  activeMembers: number;
  sharedTransactions: number;
  predictions: {
    peakHours: string[];
    demandForecast: number[];
    priceSuggestion: {
      parkingId: string;
      suggestedPrice: number;
      reason: string;
    }[];
  };
}

export interface User {
  id: string;
  name: string;
  phone: string;
  avatar?: string;
  balance: number;
  creditScore: number;
  level: 'basic' | 'silver' | 'gold';
  totalSpent: number;
  totalParkingTimes: number;
  registrationDate: string;
  notifications: Notification[];
}

export interface Notification {
  id: string;
  type: 'booking' | 'payment' | 'violation' | 'monthly' | 'system';
  title: string;
  content: string;
  read: boolean;
  createdAt: string;
}

export interface MapMarker {
  id: string;
  latitude: number;
  longitude: number;
  iconPath: string;
  width: number;
  height: number;
  callout: {
    content: string;
    color: string;
    fontSize: number;
    borderRadius: number;
    bgColor: string;
    padding: number;
    display: string;
  };
}
