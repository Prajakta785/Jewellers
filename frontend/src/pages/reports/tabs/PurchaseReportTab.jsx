// src/pages/reports/tabs/PurchaseReportTab.jsx
import React, { useState } from 'react';
import { Card, Table, DatePicker, Button, Row, Col, Statistic, Tag, Typography } from 'antd';
import { PrinterOutlined } from '@ant-design/icons';
import { reportsApi } from '../../../services/api';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { getRangePresets } from '../../../utils/datePresets';

const { RangePicker } = DatePicker;
const { Text } = Typography;
const fmt = v => `₹${Number(v || 0).toLocaleString('en-IN')}`;

export default function PurchaseReportTab() {
  const { t } = useTranslation();
  const [data, setData]     = useState(null);
  const [loading, setLoad]  = useState(false);
  const [range, setRange]   = useState([dayjs().startOf('month'), dayjs()]);

  const load = async (r = range) => {
    if (!r || !r[0] || !r[1]) return;
    setLoad(true);
    try {
      const res = await reportsApi.getPurchases({
        from: r[0].format('YYYY-MM-DD'),
        to: r[1].add(1, 'day').format('YYYY-MM-DD'),
      });
      setData(res.data);
    } catch { setData(null); } finally { setLoad(false); }
  };

  React.useEffect(() => { load(range); }, []);

  const handlePrint = () => window.print();

  const cols = [
    { title: t('date'),        dataIndex: 'purchaseDate',   key: 'd', width: 90, render: v => v ? dayjs(v).format('DD/MM/YY') : '—' },
    { title: t('purchaseNo'),  dataIndex: 'purchaseNumber', key: 'i', render: v => <Text code>{v}</Text> },
    { title: t('supplier'),    dataIndex: 'supplierName',   key: 'c' },
    { title: t('grossWtGCol'), dataIndex: 'totalGrossWeight', key: 'gw', align: 'right' },
    { title: t('netWtG2'),     dataIndex: 'totalNetWeight', key: 'nw', align: 'right' },
    { title: t('amountRs'),    dataIndex: 'netAmount',      key: 'a', align: 'right', render: fmt },
    { title: t('gstRs'),       dataIndex: 'gstAmount',      key: 'g', align: 'right', render: fmt },
    { title: t('grandTotal'),  dataIndex: 'grandTotal',     key: 'gt', align: 'right', render: v => <Text strong>{fmt(v)}</Text> },
    { title: t('mode'),        dataIndex: 'paymentMode',    key: 'm', render: v => <Tag>{v || '—'}</Tag> },
  ];

  const purchases = data?.purchases || [];

  return (
    <div>
      <Card className="no-print" style={{ borderRadius: 8, marginBottom: 12 }}>
        <Row gutter={12} align="middle" wrap>
          <Col><RangePicker presets={getRangePresets(t)} value={range} onChange={(val) => { setRange(val); load(val); }} format="DD/MM/YYYY" /></Col>
          <Col><Button type="primary" loading={loading} onClick={() => load(range)}>{t('generateReport')}</Button></Col>
          <Col><Button icon={<PrinterOutlined />} onClick={handlePrint}>{t('print')}</Button></Col>
        </Row>
      </Card>
      {data && (
        <Row gutter={[12, 12]} style={{ marginBottom: 14 }} className="no-print">
          <Col xs={24} sm={12} md={6}><Card size="small" style={{ background: '#e8f5e9', borderRadius: 8 }}>
            <Statistic title={t('totalPurchases')} value={purchases.length} valueStyle={{ color: '#2e7d32' }} />
          </Card></Col>
          <Col xs={24} sm={12} md={6}><Card size="small" style={{ background: '#e8f5e9', borderRadius: 8 }}>
            <Statistic title={t('totalPurchaseAmount')} value={data.totalPurchaseAmount} formatter={fmt} valueStyle={{ color: '#2e7d32' }} />
          </Card></Col>
          <Col xs={24} sm={12} md={6}><Card size="small" style={{ background: '#e8f5e9', borderRadius: 8 }}>
            <Statistic title={t('totalGoldWeightGrams')} value={data.totalGoldWeightGrams} valueStyle={{ color: '#2e7d32' }} />
          </Card></Col>
        </Row>
      )}
      <Card title={t('tab93PurchaseReport', 'Purchase Report')} style={{ borderRadius: 8 }}>
        <Table dataSource={purchases} columns={cols} rowKey="id" size="small" pagination={false} scroll={{ x: true }} />
      </Card>
    </div>
  );
}
