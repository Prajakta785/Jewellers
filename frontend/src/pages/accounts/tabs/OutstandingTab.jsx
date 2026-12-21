// 8.4 Outstanding Report — Real API from billing + purchase modules
import React, { useState, useEffect } from 'react';
import {
  Card, Table, Button, Tag, message,
  Typography, Row, Col, Space, Alert, Statistic, Tabs, Empty
} from 'antd';
import { DollarOutlined, ReloadOutlined } from '@ant-design/icons';
import { reportsApi } from '../../../services/api';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';

const { Title, Text } = Typography;

const STATUS_COLOR = {
  Paid: 'green', Overdue: 'red', 'Due Soon': 'orange',
  Active: 'blue', Partial: 'orange', Clear: 'green'
};

export default function OutstandingTab() {
  const { t } = useTranslation();
  const [activeTab,   setActiveTab]   = useState('receivable');
  const [receivable,  setReceivable]  = useState([]);
  const [payable,     setPayable]     = useState([]);
  const [loading,     setLoading]     = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      // Try to load from reports API — outstanding receivable/payable
      const today = dayjs().format('YYYY-MM-DD');
      const from  = dayjs().subtract(6, 'month').format('YYYY-MM-DD');

      const res = await reportsApi.getSales({ from, to: today });
      const bills = res.data?.invoices || res.data || [];

      // Build receivable from unpaid/partial bills
      const recv = Array.isArray(bills) ? bills
        .filter(b => (b.balanceAmount || 0) > 0)
        .map(b => ({
          customer:     b.customerName || b.customer || 'Unknown',
          invoice:      b.billNumber   || b.id,
          invoiceDate:  b.billDate     ? dayjs(b.billDate).format('DD/MM/YY') : '—',
          dueDate:      b.billDate     ? dayjs(b.billDate).add(15, 'day').format('DD/MM/YY') : '—',
          amount:       b.grandTotal   || 0,
          paid:         (b.grandTotal || 0) - (b.balanceAmount || 0),
          balance:      b.balanceAmount || 0,
          overdueDays:  b.billDate ? Math.max(0, dayjs().diff(dayjs(b.billDate).add(15, 'day'), 'day')) : 0,
          status:       b.paymentStatus === 'PAID' ? 'Paid'
                        : (dayjs().isAfter(dayjs(b.billDate).add(15, 'day')) ? 'Overdue' : 'Active'),
        })) : [];

      setReceivable(recv);
      setPayable([]);  // Purchase outstanding will come from purchase module
    } catch {
      message.error(t('errOutstandingLoad'));
      setReceivable([]);
      setPayable([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const totalReceivable    = receivable.reduce((s, r) => s + (r.balance || 0), 0);
  const overdueReceivable  = receivable.filter(r => r.status === 'Overdue').reduce((s, r) => s + (r.balance || 0), 0);
  const totalPayable       = payable.reduce((s, r) => s + (r.balance || 0), 0);
  const overduePayable     = payable.filter(r => r.status === 'Overdue').reduce((s, r) => s + (r.balance || 0), 0);

  const receivableCols = [
    { title: t('customer'),     dataIndex: 'customer',    key: 'c', render: v => <Text strong>{v}</Text> },
    { title: t('invoiceNo'),   dataIndex: 'invoice',     key: 'inv', render: v => <Text code>{v}</Text> },
    { title: t('invoiceDate2'), dataIndex: 'invoiceDate', key: 'id' },
    { title: t('dueDate3'),     dataIndex: 'dueDate',     key: 'dd' },
    { title: t('invoiceRs'),   dataIndex: 'amount',      key: 'a', align: 'right',
      render: v => `₹${Number(v).toLocaleString('en-IN')}` },
    { title: t('paidRs'),      dataIndex: 'paid',        key: 'p', align: 'right',
      render: v => <Text style={{ color: '#2e7d32' }}>₹{Number(v).toLocaleString('en-IN')}</Text> },
    { title: t('balanceRs'),   dataIndex: 'balance',     key: 'b', align: 'right',
      render: v => <Text strong style={{ color: '#c62828' }}>₹{Number(v).toLocaleString('en-IN')}</Text> },
    { title: t('overdueDays'), dataIndex: 'overdueDays', key: 'od', align: 'center',
      render: v => v > 0 ? <Tag color="red">{v} days</Tag> : <Tag color="green">—</Tag> },
    { title: t('status'),       dataIndex: 'status',     key: 's',
      render: v => <Tag color={STATUS_COLOR[v] || 'default'}>{v}</Tag> },
  ];

  const payableCols = [
    { title: t('supplier'),     dataIndex: 'supplier',   key: 's', render: v => <Text strong>{v}</Text> },
    { title: t('invoiceNo'),   dataIndex: 'invoice',    key: 'inv', render: v => <Text code>{v}</Text> },
    { title: t('balanceRs'),   dataIndex: 'balance',    key: 'b', align: 'right',
      render: v => <Text strong style={{ color: v === 0 ? '#2e7d32' : '#c62828' }}>₹{Number(v).toLocaleString('en-IN')}</Text> },
    { title: t('status'),       dataIndex: 'status',    key: 'st',
      render: v => <Tag color={STATUS_COLOR[v] || 'default'}>{v}</Tag> },
  ];

  return (
    <div>
      <Space style={{ marginBottom: 12 }}>
        <DollarOutlined style={{ color: '#1565C0', fontSize: 18 }} />
        <Title level={5} style={{ margin: 0 }}>8.4 — Outstanding Report</Title>
      </Space>

      <Alert message={t('alertOutstanding')} type="info" showIcon style={{ marginBottom: 12 }} />

      <Row gutter={[12, 12]} style={{ marginBottom: 14 }}>
        <Col xs={12} sm={6}>
          <Card size="small" style={{ borderRadius: 8, background: '#e8f5e9' }}>
            <Statistic title={t('totalReceivableRs')} value={totalReceivable}
              formatter={v => `₹${Number(v).toLocaleString('en-IN')}`}
              valueStyle={{ color: '#2e7d32', fontSize: 18 }} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small" style={{ borderRadius: 8, background: '#ffebee' }}>
            <Statistic title={t('overdueReceivableRs')} value={overdueReceivable}
              formatter={v => `₹${Number(v).toLocaleString('en-IN')}`}
              valueStyle={{ color: '#c62828', fontSize: 18 }} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small" style={{ borderRadius: 8, background: '#fff3e0' }}>
            <Statistic title={t('totalPayableRs2')} value={totalPayable}
              formatter={v => `₹${Number(v).toLocaleString('en-IN')}`}
              valueStyle={{ color: '#e65100', fontSize: 18 }} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small" style={{ borderRadius: 8, background: '#ffebee' }}>
            <Statistic title={t('overduePayableRs')} value={overduePayable}
              formatter={v => `₹${Number(v).toLocaleString('en-IN')}`}
              valueStyle={{ color: '#c62828', fontSize: 18 }} />
          </Card>
        </Col>
      </Row>

      <Card style={{ borderRadius: 8 }} extra={
        <Button icon={<ReloadOutlined />} onClick={load} loading={loading} size="small">{t('refresh')}</Button>
      }>
        <Tabs activeKey={activeTab} onChange={setActiveTab} items={[
          {
            key: 'receivable',
            label: t('customerOutstanding'),
            children: (
              <>
                <Table dataSource={receivable} columns={receivableCols} rowKey="invoice" scroll={{ x: true }}
                  loading={loading} size="small" pagination={{ pageSize: 10 }}
                  locale={{ emptyText: <Empty description={t('emptyOutstandingBills')} /> }} />
                <Space style={{ marginTop: 12 }}>
                  <Button type="primary">{t('sendOverdueReminders2')}</Button>
                  <Button>{t('exportExcel')}</Button>
                  <Button>{t('print')}</Button>
                </Space>
              </>
            ),
          },
          {
            key: 'payable',
            label: t('supplierOutstanding'),
            children: (
              <>
                <Table dataSource={payable} columns={payableCols} rowKey="invoice" scroll={{ x: true }}
                  loading={loading} size="small" pagination={{ pageSize: 10 }}
                  locale={{ emptyText: <Empty description={t('emptySupplierOutstanding')} /> }} />
                <Space style={{ marginTop: 12 }}>
                  <Button type="primary">{t('markSelectedPaid')}</Button>
                  <Button>{t('exportExcel')}</Button>
                </Space>
              </>
            ),
          },
        ]} />
      </Card>
    </div>
  );
}
