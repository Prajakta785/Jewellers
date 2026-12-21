// src/pages/reports/tabs/AuditTrailTab.jsx
import React, { useState } from 'react';
import { Card, Table, DatePicker, Button, Row, Col, Typography, Tag } from 'antd';
import { PrinterOutlined } from '@ant-design/icons';
import { reportsApi } from '../../../services/api';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';

const { RangePicker } = DatePicker;
const { Text } = Typography;

export default function AuditTrailTab() {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [loading, setLoad] = useState(false);
  const [range, setRange] = useState([dayjs().startOf('month'), dayjs()]);

  const load = async () => {
    setLoad(true);
    try {
      const res = await reportsApi.getAuditLog({
        from: range[0].format('YYYY-MM-DD'),
        to:   range[1].format('YYYY-MM-DD'),
      });
      setData(res.data);
    } catch { setData(null); } finally { setLoad(false); }
  };

  const handlePrint = () => window.print();

  const cols = [
    { title: t('dateTime'), dataIndex: 'dateTime', key: 'dt', render: v => v ? dayjs(v).format('DD/MM/YY HH:mm') : '—' },
    { title: t('module'),   dataIndex: 'module',   key: 'm' },
    { title: t('activity'), dataIndex: 'activity', key: 'a', render: v => <Tag color={v==='Create'?'green':'orange'}>{v}</Tag> },
    { title: t('record'),   dataIndex: 'record',   key: 'r', render: v => <Text code>{v}</Text> },
    { title: t('newValue'), dataIndex: 'newValue', key: 'nv' },
  ];

  return (
    <div>
      <Card className="no-print" style={{ borderRadius: 8, marginBottom: 12 }}>
        <Row gutter={12} align="middle">
          <Col><RangePicker value={range} onChange={setRange} format="DD/MM/YYYY" /></Col>
          <Col><Button type="primary" onClick={load} loading={loading}>{t('generateReport')}</Button></Col>
          <Col><Button icon={<PrinterOutlined />} onClick={handlePrint}>{t('print')}</Button></Col>
        </Row>
      </Card>
      <Card title={t('tab99AuditTrail', 'Audit Trail')} style={{ borderRadius: 8 }}>
        <Table scroll={{ x: true }} dataSource={data?.entries || []} columns={cols} rowKey={(r,i)=>i} size="small" pagination={{ pageSize: 20 }} loading={loading} />
      </Card>
    </div>
  );
}
