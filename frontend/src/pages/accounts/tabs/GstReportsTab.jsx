// 8.4 GST Reports
import React, { useState } from 'react';
import {
  Card, Table, Button, Select, DatePicker, Tag, message,
  Typography, Row, Col, Space, Alert, Statistic, Tabs
} from 'antd';
import { FileSearchOutlined } from '@ant-design/icons';
import { reportsApi } from '../../../services/api';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { getRangePresets } from '../../../utils/datePresets';

const { Title, Text } = Typography;
const { Option } = Select;

const HSN_DATA = [
  { hsn: '7113', desc: 'Gold Jewellery Articles', gstRate: '3%', cgst: '1.5%', sgst: '1.5%', igst: '3%' },
  { hsn: '7113', desc: 'Diamond Set Jewellery',   gstRate: '3%', cgst: '1.5%', sgst: '1.5%', igst: '3%' },
  { hsn: '7113', desc: 'Silver Jewellery',         gstRate: '3%', cgst: '1.5%', sgst: '1.5%', igst: '3%' },
  { hsn: '7108', desc: 'Gold Coins / Bars',         gstRate: '3%', cgst: '1.5%', sgst: '1.5%', igst: '3%' },
  { hsn: '9983', desc: 'Making Charges (separate)', gstRate: '5%', cgst: '2.5%', sgst: '2.5%', igst: '5%' },
];

export default function GstReportsTab() {
  const { t } = useTranslation();
  const [loading, setLoading]   = useState(false);
  const [gstData, setGstData]   = useState(null);
  const [dateRange, setDateRange] = useState([dayjs().startOf('month'), dayjs()]);
  const [reportType, setReportType] = useState('GSTR1');

  const loadReport = async () => {
    if (!dateRange || !dateRange[0] || !dateRange[1]) { message.error(t('errSelectDateRange') || 'Select valid date range'); return; }
    setLoading(true);
    try {
      const res = await reportsApi.getGst({
        from: dateRange[0].format('YYYY-MM-DD'),
        to: dateRange[1].format('YYYY-MM-DD'),
      });
      setGstData(res.data);
    } catch { message.error(t('errLoadGst')); } finally { setLoading(false); }
  };

  const hsnCols = [
    { title: t('hsnCode'), dataIndex: 'hsn', key: 'h', render: v => <Text code>{v}</Text> },
    { title: t('description'), dataIndex: 'desc', key: 'd' },
    { title: t('gstRate'), dataIndex: 'gstRate', key: 'gr', render: v => <Tag color="blue">{v}</Tag> },
    { title: t('cgst'), dataIndex: 'cgst', key: 'cg' },
    { title: t('sgst'), dataIndex: 'sgst', key: 'sg' },
    { title: t('igst'), dataIndex: 'igst', key: 'ig' },
  ];

  return (
    <div>
      <Space style={{ marginBottom: 12 }}>
        <FileSearchOutlined style={{ color: '#1565C0', fontSize: 18 }} />
        <Title level={5} style={{ margin: 0 }}>8.3 — GST Reports (GSTR-1, GSTR-3B)</Title>
      </Space>

      <Alert message={t('alertGstReports')} type="info" showIcon style={{ marginBottom: 12 }} />

      {/* Filters */}
      <Card style={{ borderRadius: 8, marginBottom: 14 }}>
        <Row gutter={12} align="middle">
          <Col>
            <Select value={reportType} onChange={setReportType} style={{ width: 200 }}>
              <Option value="GSTR1">{t('gstr1')}</Option>
              <Option value="GSTR3B">{t('gstr3b')}</Option>
              <Option value="HSN">{t('optHsnSummary')}</Option>
              <Option value="B2B">{t('optB2bParty')}</Option>
            </Select>
          </Col>
          <Col>
            <DatePicker.RangePicker presets={getRangePresets(t)} value={dateRange} onChange={setDateRange} format="DD/MM/YYYY" />
          </Col>
          <Col>
            <Button type="primary" loading={loading} onClick={loadReport}>
              Generate {reportType}
            </Button>
          </Col>
          <Col><Button>{t('exportJsonGstn')}</Button></Col>
          <Col><Button>{t('exportExcelCa')}</Button></Col>
        </Row>
      </Card>

      {/* GST Rate Reference */}
      <Card title={t('gstRateStructure')} size="small" style={{ borderRadius: 8, marginBottom: 14 }}>
        <Table dataSource={HSN_DATA} rowKey="desc" scroll={{ x: true }} columns={hsnCols} size="small" pagination={false} />
      </Card>

      {/* Report Output */}
      {gstData && (
        <Card title={t('gstReportData')} style={{ borderRadius: 8 }}>
          <Row gutter={[12,12]}>
            <Col xs={12} sm={8} md={6}>
              <Card size="small" style={{ background: '#e8f5e9' }}>
                <Statistic title={t('outputTaxRs')} value={gstData.totalGst || 0}
                  formatter={v => `₹${Number(v).toLocaleString('en-IN')}`}
                  valueStyle={{ color: '#2e7d32' }} />
              </Card>
            </Col>
            <Col xs={12} sm={8} md={6}>
              <Card size="small" style={{ background: '#e3f2fd' }}>
                <Statistic title={t('taxableAmtRs')} value={gstData.taxableAmount || 0}
                  formatter={v => `₹${Number(v).toLocaleString('en-IN')}`}
                  valueStyle={{ color: '#1565C0' }} />
              </Card>
            </Col>
            <Col xs={12} sm={8} md={6}>
              <Card size="small" style={{ background: '#fff3e0' }}>
                <Statistic title={t('totalInvoices')} value={gstData.totalInvoices || 0}
                  valueStyle={{ color: '#e65100' }} />
              </Card>
            </Col>
          </Row>
        </Card>
      )}

      {!gstData && (
        <Card style={{ borderRadius: 8, textAlign: 'center', padding: 40 }}>
          <Text type="secondary">Select date range and click "Generate {reportType}" to view the GST report</Text>
        </Card>
      )}
    </div>
  );
}
