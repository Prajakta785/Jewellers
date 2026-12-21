// src/pages/reports/tabs/CustomerOutstandingTab.jsx
import React, { useState, useEffect } from 'react';
import { Card, Table, Button, Row, Col, Statistic, Typography } from 'antd';
import { PrinterOutlined } from '@ant-design/icons';
import { reportsApi } from '../../../services/api';
import { useTranslation } from 'react-i18next';

const { Text } = Typography;
const fmt = v => `₹${Number(v || 0).toLocaleString('en-IN')}`;

export default function CustomerOutstandingTab() {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [loading, setLoad] = useState(false);

  const load = async () => {
    setLoad(true);
    try {
      const res = await reportsApi.getCustomerOutstanding();
      setData(res.data);
    } catch { setData(null); } finally { setLoad(false); }
  };

  useEffect(() => { load(); }, []);

  const handlePrint = () => window.print();

  const cols = [
    { title: t('customerName'), dataIndex: 'customerName', key: 'c', render: v => <Text strong>{v}</Text> },
    { title: t('mobileNo'),     dataIndex: 'customerMobile', key: 'm' },
    { title: t('invoiceCount'), dataIndex: 'invoiceCount', key: 'ic', align: 'center' },
    { title: t('totalOutstanding'), dataIndex: 'totalOutstanding', key: 'to', align: 'right', render: v => <Text type="danger" strong>{fmt(v)}</Text> },
  ];

  const rows = data?.rows || [];

  return (
    <div>
      <Card className="no-print" style={{ borderRadius: 8, marginBottom: 12 }}>
        <Row gutter={12} align="middle">
          <Col><Button type="primary" onClick={load} loading={loading}>{t('refresh')}</Button></Col>
          <Col><Button icon={<PrinterOutlined />} onClick={handlePrint}>{t('print')}</Button></Col>
        </Row>
      </Card>
      {data && (
        <Row gutter={[12, 12]} style={{ marginBottom: 14 }} className="no-print">
          <Col xs={24} sm={12} md={8}><Card size="small" style={{ background: '#fff3e0', borderRadius: 8 }}>
            <Statistic title={t('customersWithDues', 'Customers with Dues')} value={data.customersWithDues} valueStyle={{ color: '#e65100' }} />
          </Card></Col>
          <Col xs={24} sm={12} md={8}><Card size="small" style={{ background: '#ffebee', borderRadius: 8 }}>
            <Statistic title={t('totalOutstanding', 'Total Outstanding')} value={data.totalOutstanding} formatter={fmt} valueStyle={{ color: '#c62828' }} />
          </Card></Col>
        </Row>
      )}
      <Card title={t('tab94CustomerOutstanding', 'Customer Outstanding')} style={{ borderRadius: 8 }}>
        <Table scroll={{ x: true }} dataSource={rows} columns={cols} rowKey="customerMobile" size="small" pagination={false} loading={loading} />
      </Card>
    </div>
  );
}
