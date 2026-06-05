import React, { useState, useEffect } from 'react';
import { View, Text, Button, ScrollView } from '@tarojs/components';
import Taro, { useRouter } from '@tarojs/taro';
import styles from './index.module.scss';
import { invoiceService } from '@/services/invoiceService';
import { Invoice } from '@/types';
import dayjs from 'dayjs';

const InvoicePage: React.FC = () => {
  const router = useRouter();
  const { invoiceId } = router.params;

  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadInvoiceDetail();
  }, [invoiceId]);

  const loadInvoiceDetail = async () => {
    if (!invoiceId) return;

    setLoading(true);
    try {
      const res = await invoiceService.list();
      const found = (res.invoices || []).find((i: any) => i.id === invoiceId);
      setInvoice(found || null);
    } catch (error) {
      console.error(error);
      Taro.showToast({ title: '发票不存在', icon: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const getInvoiceTypeName = (type: string) => {
    const names: Record<string, string> = {
      parking: '停车服务费',
      charging: '充电服务费',
      monthly_card: '月卡服务费',
      shared_parking: '共享车位服务费'
    };
    return names[type] || '服务费';
  };

  const handleDownload = () => {
    Taro.showModal({
      title: '下载发票',
      content: '电子发票PDF将发送到您的邮箱：' + (invoice?.email || '未设置'),
      success: (res) => {
        if (res.confirm) {
          Taro.showLoading({ title: '发送中...' });
          setTimeout(() => {
            Taro.hideLoading();
            Taro.showToast({ title: '已发送到邮箱', icon: 'success' });
          }, 1500);
        }
      }
    });
  };

  const handleSendEmail = () => {
    Taro.showModal({
      title: '重新发送',
      content: '确定要重新发送电子发票到 ' + (invoice?.email || '您的邮箱') + ' 吗？',
      success: (res) => {
        if (res.confirm) {
          Taro.showLoading({ title: '发送中...' });
          setTimeout(() => {
            Taro.hideLoading();
            Taro.showToast({ title: '发送成功', icon: 'success' });
          }, 1000);
        }
      }
    });
  };

  if (loading) {
    return (
      <View className={styles.container}>
        <View className={styles.loading}>加载中...</View>
      </View>
    );
  }

  if (!invoice) {
    return (
      <View className={styles.container}>
        <View className={styles.loading}>发票不存在</View>
      </View>
    );
  }

  const timeline = [
    {
      title: '发票已开具',
      time: invoice.createdAt,
      desc: '电子发票已成功开具'
    },
    {
      title: '发票已生成',
      time: invoice.createdAt,
      desc: '发票PDF文件已生成'
    },
    {
      title: '订单已支付',
      time: invoice.createdAt,
      desc: '订单支付成功，开始开具发票'
    }
  ];

  const taxRate = 0.06;
  const taxAmount = invoice.amount * taxRate / (1 + taxRate);
  const preTaxAmount = invoice.amount - taxAmount;

  return (
    <ScrollView className={styles.container} scrollY>
      <View className={styles.header}>
        <Text className={styles.title}>电子发票</Text>
        <Text className={styles.status}>
          {invoice.status === 'issued' ? '已开具' : invoice.status === 'sending' ? '发送中' : '已发送'}
        </Text>
      </View>

      <View className={styles.invoiceCard}>
        <View className={styles.invoiceHeader}>
          <Text className={styles.invoiceType}>
            {getInvoiceTypeName(invoice.type)}
          </Text>
          <Text className={styles.invoiceStatus}>
            {invoice.status === 'issued' ? '✓ 已开具' : invoice.status === 'sending' ? '⏳ 发送中' : '📧 已发送'}
          </Text>
        </View>

        <View className={styles.invoiceInfo}>
          <View className={styles.infoRow}>
            <Text className={styles.label}>发票号码</Text>
            <Text className={styles.value}>{invoice.invoiceNumber}</Text>
          </View>
          <View className={styles.infoRow}>
            <Text className={styles.label}>发票代码</Text>
            <Text className={styles.value}>{invoice.invoiceCode}</Text>
          </View>
          <View className={styles.infoRow}>
            <Text className={styles.label}>开票日期</Text>
            <Text className={styles.value}>
              {dayjs(invoice.createdAt).format('YYYY年MM月DD日')}
            </Text>
          </View>
          <View className={styles.divider} />
          <View className={styles.infoRow}>
            <Text className={styles.label}>购买方</Text>
            <Text className={styles.value}>{invoice.title}</Text>
          </View>
          <View className={styles.infoRow}>
            <Text className={styles.label}>电子邮箱</Text>
            <Text className={styles.value}>{invoice.email}</Text>
          </View>
          <View className={styles.infoRow}>
            <Text className={styles.label}>纳税人识别号</Text>
            <Text className={styles.value}>91110000XXXXXXXXXX</Text>
          </View>
          <View className={styles.divider} />
          <View className={styles.infoRow}>
            <Text className={styles.label}>销售方</Text>
            <Text className={styles.value}>智慧停车科技有限公司</Text>
          </View>
          <View className={styles.infoRow}>
            <Text className={styles.label}>纳税人识别号</Text>
            <Text className={styles.value}>91110105MA01234567</Text>
          </View>
        </View>

        <View className={styles.amountSection}>
          <View className={styles.amountRow}>
            <Text className={styles.label}>价税合计</Text>
            <Text className={styles.value}>
              <Text className={styles.currency}>¥</Text>
              {invoice.amount.toFixed(2)}
            </Text>
          </View>
          <View className={styles.taxSection}>
            <View className={styles.taxRow}>
              <Text>不含税金额</Text>
              <Text>¥{preTaxAmount.toFixed(2)}</Text>
            </View>
            <View className={styles.taxRow}>
              <Text>税额 ({(taxRate * 100).toFixed(0)}%)</Text>
              <Text>¥{taxAmount.toFixed(2)}</Text>
            </View>
          </View>
        </View>
      </View>

      <View className={styles.qrSection}>
        <View className={styles.qrCode}>📄</View>
        <Text className={styles.qrTip}>
          扫描二维码可查看电子发票原件{"\n"}
          或点击下方按钮下载PDF文件
        </Text>
      </View>

      <View className={styles.detailSection}>
        <Text className={styles.sectionTitle}>发票明细</Text>
        <View className={styles.detailList}>
          <View className={styles.detailItem}>
            <Text className={styles.label}>商品名称</Text>
            <Text className={styles.value}>{getInvoiceTypeName(invoice.type)}</Text>
          </View>
          <View className={styles.detailItem}>
            <Text className={styles.label}>规格型号</Text>
            <Text className={styles.value}>次</Text>
          </View>
          <View className={styles.detailItem}>
            <Text className={styles.label}>数量</Text>
            <Text className={styles.value}>1</Text>
          </View>
          <View className={styles.detailItem}>
            <Text className={styles.label}>单价</Text>
            <Text className={styles.value}>¥{preTaxAmount.toFixed(2)}</Text>
          </View>
          <View className={styles.detailItem}>
            <Text className={styles.label}>金额</Text>
            <Text className={styles.value}>¥{preTaxAmount.toFixed(2)}</Text>
          </View>
          <View className={styles.detailItem}>
            <Text className={styles.label}>税率</Text>
            <Text className={styles.value}>{(taxRate * 100).toFixed(0)}%</Text>
          </View>
          <View className={styles.detailItem}>
            <Text className={styles.label}>税额</Text>
            <Text className={styles.value}>¥{taxAmount.toFixed(2)}</Text>
          </View>
        </View>
      </View>

      <View className={styles.detailSection}>
        <Text className={styles.sectionTitle}>开具进度</Text>
        <View className={styles.timeline}>
          {timeline.map((item, index) => (
            <View key={index} className={styles.timelineItem}>
              <Text className={styles.timelineTitle}>{item.title}</Text>
              <Text className={styles.timelineTime}>
                {dayjs(item.time).format('YYYY-MM-DD HH:mm:ss')}
              </Text>
              {item.desc && (
                <Text className={styles.timelineDesc}>{item.desc}</Text>
              )}
            </View>
          ))}
        </View>
      </View>

      <View className={styles.buttonGroup}>
        <Button className={`${styles.btn} ${styles.secondary}`} onClick={handleSendEmail}>
          重新发送
        </Button>
        <Button className={`${styles.btn} ${styles.primary}`} onClick={handleDownload}>
          下载PDF
        </Button>
      </View>
    </ScrollView>
  );
};

export default InvoicePage;
