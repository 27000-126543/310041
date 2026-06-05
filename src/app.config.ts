export default defineAppConfig({
  pages: [
    'pages/home/index',
    'pages/services/index',
    'pages/orders/index',
    'pages/member/index',
    'pages/mine/index',
    'pages/parking-detail/index',
    'pages/booking-confirm/index',
    'pages/payment/index',
    'pages/share-publish/index',
    'pages/charger-detail/index',
    'pages/monthly-card/index',
    'pages/vehicle-manage/index',
    'pages/invoice/index',
    'pages/violation-query/index',
    'pages/admin-dashboard/index'
  ],
  window: {
    backgroundTextStyle: 'light',
    navigationBarBackgroundColor: '#FFFFFF',
    navigationBarTitleText: '智慧停车',
    navigationBarTextStyle: 'black',
    backgroundColor: '#F5F7FA'
  },
  tabBar: {
    color: '#86909C',
    selectedColor: '#1677FF',
    backgroundColor: '#FFFFFF',
    borderStyle: 'white',
    list: [
      {
        pagePath: 'pages/home/index',
        text: '首页'
      },
      {
        pagePath: 'pages/services/index',
        text: '服务'
      },
      {
        pagePath: 'pages/orders/index',
        text: '订单'
      },
      {
        pagePath: 'pages/member/index',
        text: '会员'
      },
      {
        pagePath: 'pages/mine/index',
        text: '我的'
      }
    ]
  }
})
