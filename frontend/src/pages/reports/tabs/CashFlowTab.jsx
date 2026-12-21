// src/pages/reports/tabs/CashFlowTab.jsx
import React, { useState } from 'react';
import { Card, Table, DatePicker, Button, Row, Col, Statistic, Typography } from 'antd';
import { PrinterOutlined } from '@ant-design/icons';
import { reportsApi } from '../../../services/api';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { getRangePresets } from '../../../utils/datePresets';

const { RangePicker } = DatePicker;
const { Text } = Typography;
const fmt = v => `₹${Number(v || 0).toLocaleString('en-IN')}`;

export default function CashFlowTab() {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [loading, setLoad] = useState(false);
  const [range, setRange] = useState([dayjs().startOf('month'), dayjs()]);

  const load = async (r = range) => {
    if (!r || !r[0] || !r[1]) return;
    setLoad(true);
    try {
      const res = await reportsApi.getCashFlow({
        from: r[0].format('YYYY-MM-DD'),
        to: r[1].add(1, 'day').format('YYYY-MM-DD'),
      });
      setData(res.data);
    } catch { setData(null); } finally { setLoad(false); }
  };

  React.useEffect(() => { load(range); }, []);

  const handlePrint = () => window.print();

  const cols = [
    { title: t('activity'), dataIndex: 'activity', key: 'a' },
    { title: t('description'), dataIndex: 'desc', key: 'd', render: v => <Text strong>{v}</Text> },
    { title: t('inflowRs'),  dataIndex: 'inflow', key: 'i', align: 'right', render: v => v > 0 ? <Text type="success">+{fmt(v)}</Text> : '—' },
    { title: t('outflowRs'), dataIndex: 'outflow', key: 'o', align: 'right', render: v => v > 0 ? <Text type="danger">-{fmt(v)}</Text> : '—' },
  ];

  return (
    <div>
      <Card className="no-print" style={{ borderRadius: 8, marginBottom: 12 }}>
        <Row gutter={12} align="middle">
          <Col><RangePicker presets={getRangePresets(t)} value={range} onChange={(val) => { setRange(val); load(val); }} format="DD/MM/YYYY" /></Col>
          <Col><Button type="primary" onClick={() => load(range)} loading={loading}>{t('generateReport')}</Button></Col>
          <Col><Button icon={<PrinterOutlined />} onClick={handlePrint}>{t('print')}</Button></Col>
        </Row>
      </Card>
      {data && (
        <Row gutter={[12, 12]} style={{ marginBottom: 14 }} className="no-print">
          <Col xs={24} sm={12} md={8}><Card size="small" style={{ background: '#e8f5e9', borderRadius: 8 }}>
            <Statistic title={t('totalInflowRs')} value={data.totalInflow} formatter={fmt} valueStyle={{ color: '#2e7d32' }} />
          </Card></Col>
          <Col xs={24} sm={12} md={8}><Card size="small" style={{ background: '#ffebee', borderRadius: 8 }}>
            <Statistic title={t('totalOutflowRs')} value={data.totalOutflow} formatter={fmt} valueStyle={{ color: '#c62828' }} />
          </Card></Col>
          <Col xs={24} sm={12} md={8}><Card size="small" style={{ background: '#e3f2fd', borderRadius: 8 }}>
            <Statistic title={t('netCashFlowRs')} value={data.netCashFlow} formatter={fmt} valueStyle={{ color: '#1565c0' }} />
          </Card></Col>
        </Row>
      )}
      <Card title={t('tab98CashFlow', 'Cash Flow')} style={{ borderRadius: 8 }}>
        <Table dataSource={data?.lines || []} columns={cols} rowKey="desc" scroll={{ x: true }} size="small" pagination={false} loading={loading} />
      </Card>
    </div>
  );
}
