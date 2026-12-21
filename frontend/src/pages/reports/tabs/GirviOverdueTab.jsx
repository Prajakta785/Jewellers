// src/pages/reports/tabs/GirviOverdueTab.jsx
import React, { useState, useEffect } from 'react';
import { Card, Table, Button, Row, Col, Statistic, Typography } from 'antd';
import { PrinterOutlined } from '@ant-design/icons';
import { reportsApi } from '../../../services/api';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';

const { Text } = Typography;
const fmt = v => `₹${Number(v || 0).toLocaleString('en-IN')}`;

export default function GirviOverdueTab() {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [loading, setLoad] = useState(false);

  const load = async () => {
    setLoad(true);
    try {
      const res = await reportsApi.getGirviOverdue();
      setData(res.data);
    } catch { setData(null); } finally { setLoad(false); }
  };

  useEffect(() => { load(); }, []);

  const handlePrint = () => window.print();

  const cols = [
    { title: t('loanNumber'),  dataIndex: 'loanNumber',  key: 'ln', render: v => <Text code>{v}</Text> },
    { title: t('customer'),    dataIndex: 'customerName',key: 'c', render: v => <Text strong>{v}</Text> },
    { title: t('mobileNo'),    dataIndex: 'customerMobile', key: 'm' },
    { title: t('loanDate'),    dataIndex: 'loanDate',    key: 'ld', render: v => v ? dayjs(v).format('DD/MM/YY') : '—' },
    { title: t('dueDate'),     dataIndex: 'dueDate',     key: 'dd', render: v => v ? dayjs(v).format('DD/MM/YY') : '—' },
    { title: t('daysOverdue'), dataIndex: 'daysOverdue', key: 'do', align: 'center', render: v => v > 0 ? <Text type="danger">{v}</Text> : v },
    { title: t('loanAmount'),  dataIndex: 'loanAmount',  key: 'la', align: 'right', render: fmt },
    { title: t('outstanding'), dataIndex: 'outstanding', key: 'o',  align: 'right', render: fmt },
    { title: t('estimatedInterest'), dataIndex: 'estimatedInterest', key: 'ei', align: 'right', render: v => <Text type="warning">{fmt(v)}</Text> },
    { title: t('totalDue'),    dataIndex: 'totalDue',    key: 'td', align: 'right', render: v => <Text type="danger" strong>{fmt(v)}</Text> },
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
          <Col xs={24} sm={12} md={6}><Card size="small" style={{ background: '#e3f2fd', borderRadius: 8 }}>
            <Statistic title={t('totalActiveLoans', 'Active Loans')} value={data.totalActive} valueStyle={{ color: '#1565c0' }} />
          </Card></Col>
          <Col xs={24} sm={12} md={6}><Card size="small" style={{ background: '#ffebee', borderRadius: 8 }}>
            <Statistic title={t('overdueLoans', 'Overdue Loans')} value={data.overdueCount} valueStyle={{ color: '#c62828' }} />
          </Card></Col>
          <Col xs={24} sm={12} md={6}><Card size="small" style={{ background: '#e8f5e9', borderRadius: 8 }}>
            <Statistic title={t('totalPortfolio', 'Total Portfolio')} value={data.totalPortfolio} formatter={fmt} valueStyle={{ color: '#2e7d32' }} />
          </Card></Col>
          <Col xs={24} sm={12} md={6}><Card size="small" style={{ background: '#fff3e0', borderRadius: 8 }}>
            <Statistic title={t('totalOverdueAmount', 'Total Overdue Amount')} value={data.totalOverdueAmount} formatter={fmt} valueStyle={{ color: '#e65100' }} />
          </Card></Col>
        </Row>
      )}
      <Card title={t('tab96GirviOverdue', 'Girvi Overdue')} style={{ borderRadius: 8 }}>
        <Table dataSource={rows} columns={cols} rowKey="loanNumber" scroll={{ x: true }} size="small" pagination={false} loading={loading} />
      </Card>
    </div>
  );
}
