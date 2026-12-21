// src/pages/reports/tabs/StockReportTab.jsx
import React, { useState, useEffect } from 'react';
import { Card, Table, Button, Row, Col, Statistic, Typography, Select } from 'antd';
import { PrinterOutlined } from '@ant-design/icons';
import { reportsApi } from '../../../services/api';
import { useTranslation } from 'react-i18next';

const { Text } = Typography;
const { Option } = Select;

export default function StockReportTab() {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [loading, setLoad] = useState(false);
  const [status, setStatus] = useState('IN_STOCK');

  const load = async () => {
    setLoad(true);
    try {
      const res = await reportsApi.getStock({ status });
      setData(res.data);
    } catch { setData(null); } finally { setLoad(false); }
  };

  useEffect(() => { load(); }, [status]);

  const handlePrint = () => window.print();

  const byCat = data?.byCategory || {};
  const rows = Object.keys(byCat).map(k => ({ category: k, count: byCat[k] }));

  const cols = [
    { title: t('category'), dataIndex: 'category', key: 'c', render: v => <Text strong>{v}</Text> },
    { title: t('quantity'), dataIndex: 'count',    key: 'q', align: 'right' },
  ];

  return (
    <div>
      <Card className="no-print" style={{ borderRadius: 8, marginBottom: 12 }}>
        <Row gutter={12} align="middle">
          <Col>
            <Select value={status} onChange={setStatus} style={{ width: 150 }}>
              <Option value="IN_STOCK">In Stock (शिल्लक)</Option>
              <Option value="SOLD">Sold (विकलेले)</Option>
              <Option value="REPAIRING">Repairing (दुरुस्ती)</Option>
              <Option value="ALL">All (सर्व)</Option>
            </Select>
          </Col>
          <Col><Button type="primary" onClick={load} loading={loading}>{t('refresh')}</Button></Col>
          <Col><Button icon={<PrinterOutlined />} onClick={handlePrint}>{t('print')}</Button></Col>
        </Row>
      </Card>
      {data && (
        <Row gutter={[12, 12]} style={{ marginBottom: 14 }} className="no-print">
          <Col xs={24} sm={12} md={8}><Card size="small" style={{ background: '#e3f2fd', borderRadius: 8 }}>
            <Statistic title={t('totalItemsInStock', 'Total Items')} value={data.totalItemsInStock} valueStyle={{ color: '#1565c0' }} />
          </Card></Col>
          <Col xs={24} sm={12} md={8}><Card size="small" style={{ background: '#fff3e0', borderRadius: 8 }}>
            <Statistic title={t('totalGoldWeightGrams')} value={data.totalGoldWeightGrams} suffix="g" valueStyle={{ color: '#e65100' }} />
          </Card></Col>
          <Col xs={24} sm={12} md={8}><Card size="small" style={{ background: '#f3e5f5', borderRadius: 8 }}>
            <Statistic title={t('totalSilverWeightGrams')} value={data.totalSilverWeightGrams} suffix="g" valueStyle={{ color: '#6a1b9a' }} />
          </Card></Col>
        </Row>
      )}
      <Card title={t('tab92StockReport', 'Stock Report')} style={{ borderRadius: 8 }}>
        <Table dataSource={rows} columns={cols} rowKey="category" size="small" pagination={false} loading={loading} scroll={{ x: true }} />
      </Card>
    </div>
  );
}
