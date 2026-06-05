export const memberInfo = {
  level: 'silver' as 'basic' | 'silver' | 'gold',
  levelName: '银卡会员',
  points: 2580,
  nextLevelPoints: 5000,
  discount: 0.9,
  freeMinutes: 30,
  creditScore: 92,
  totalParkingTimes: 128,
  totalSpent: 3680,
  balance: 128.50
};

export const memberBenefits = [
  {
    level: 'basic',
    name: '普卡会员',
    discount: 1,
    freeMinutes: 15,
    priorityBooking: false,
    minSpent: 0,
    minTimes: 0
  },
  {
    level: 'silver',
    name: '银卡会员',
    discount: 0.9,
    freeMinutes: 30,
    priorityBooking: true,
    minSpent: 1000,
    minTimes: 50
  },
  {
    level: 'gold',
    name: '金卡会员',
    discount: 0.8,
    freeMinutes: 60,
    priorityBooking: true,
    minSpent: 5000,
    minTimes: 200
  }
];
