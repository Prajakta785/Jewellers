// src/pages/reports/tabs/KarigarPendingTab.jsx
import React, { useState, useEffect } from 'react';
import { Card, Table, Button, Row, Col, Statistic, Tag, Typography } from 'antd';
import { PrinterOutlined } from '@ant-design/icons';
import { reportsApi } from '../../../services/api';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';

const { Text } = Typography;

export default function KarigarPendingTab() {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [loading, setLoad] = useState(false);

  const load = async () => {
    setLoad(true);
    try {
      const res = await reportsApi.getKarigarPending();
      setData(res.data);
    } catch { setData(null); } finally { setLoad(false); }
  };

  useEffect(() => { load(); }, []);

  const handlePrint = () => window.print();

  const cols = [
    { title: t('issueNo'),     dataIndex: 'issueNo',     key: 'in', render: v => <Text code>{v}</Text> },
    { title: t('karigarName'), dataIndex: 'karigarName', key: 'kn', render: v => <Text strong>{v}</Text> },
    { title: t('itemName'),    dataIndex: 'itemName',    key: 'i' },
    { title: t('issueDate'),   dataIndex: 'issueDate',   key: 'd', render: v => v ? dayjs(v).format('DD/MM/YY') : '—' },
    { title: t('expectedReturn'), dataIndex: 'expectedReturn', key: 'e', render: v => v ? dayjs(v).format('DD/MM/YY') : '—' },
    { title: t('goldIssuedGrams'), dataIndex: 'goldIssuedGrams', key: 'gw', align: 'right' },
    { title: t('status'),      dataIndex: 'status',      key: 's', render: (v, r) => (
      <Tag color={r.overdue ? 'red' : 'orange'}>{r.overdue ? t('overdue') : v}</Tag>
    )}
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
          <Col xs={24} sm={12} md={8}><Card size="small" style={{ background: '#e3f2fd', borderRadius: 8 }}>
            <Statistic title={t('totalPendingJobs', 'Pending Jobs')} value={data.totalPending} valueStyle={{ color: '#1565c0' }} />
          </Card></Col>
          <Col xs={24} sm={12} md={8}><Card size="small" style={{ background: '#ffebee', borderRadius: 8 }}>
            <Statistic title={t('overdueCount', 'Overdue Jobs')} value={data.overdueCount} valueStyle={{ color: '#c62828' }} />
          </Card></Col>
          <Col xs={24} sm={12} md={8}><Card size="small" style={{ background: '#fff3e0', borderRadius: 8 }}>
            <Statistic title={t('totalGoldOutGrams', 'Gold Out (g)')} value={data.totalGoldOutGrams} valueStyle={{ color: '#e65100' }} />
          </Card></Col>
        </Row>
      )}
      <Card title={t('tab95KarigarPending', 'Karigar Pending')} style={{ borderRadius: 8 }}>
        <Table dataSource={rows} columns={cols} rowKey="issueNo" scroll={{ x: true }} size="small" pagination={false} loading={loading} />
      </Card>
    </div>
  );
}
