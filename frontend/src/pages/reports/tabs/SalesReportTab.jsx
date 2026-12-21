// src/pages/reports/tabs/SalesReportTab.jsx
import React, { useState } from 'react';
import { Card, Table, DatePicker, Button, Row, Col, Statistic, Tag, Select, Typography } from 'antd';
import { PrinterOutlined } from '@ant-design/icons';
import { reportsApi } from '../../../services/api';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { getRangePresets } from '../../../utils/datePresets';

const { RangePicker } = DatePicker;
const { Text } = Typography;
const { Option } = Select;
const fmt = v => `₹${Number(v || 0).toLocaleString('en-IN')}`;

export default function SalesReportTab() {
  const { t } = useTranslation();
  const [data, setData]     = useState(null);
  const [loading, setLoad]  = useState(false);
  const [range, setRange]   = useState([dayjs().startOf('month'), dayjs()]);
  const [reportType, setReportType] = useState('SALES');

  const load = async (r = range, type = reportType) => {
    if (!r || !r[0] || !r[1]) return;
    setLoad(true);
    try {
      let res;
      const params = {
        from: r[0].format('YYYY-MM-DD'),
        to: r[1].add(1, 'day').format('YYYY-MM-DD'),
      };
      
      if (type === 'SALES') {
        res = await reportsApi.getSales(params);
        setData(res.data);
      } else if (type === 'ESTIMATE') {
        res = await reportsApi.getEstimates(params);
        setData(res.data);
      } else if (type === 'ORDER') {
        res = await reportsApi.getOrders(params);
        setData(res.data);
      } else if (type === 'RETURN') {
        res = await reportsApi.getReturns(params);
        setData(res.data);
      }
    } catch { setData(null); } finally { setLoad(false); }
  };

  React.useEffect(() => { load(range, reportType); }, [reportType]);

  const handlePrint = () => window.print();

  let cols = [];
  let tableData = [];

  if (reportType === 'SALES' || reportType === 'ESTIMATE') {
    cols = [
      { title: t('date'),        dataIndex: 'invoiceDate',    key: 'd', width: 90, render: v => v ? dayjs(v).format('DD/MM/YY') : '—' },
      { title: t('invoiceNo'),   dataIndex: 'invoiceNumber',  key: 'i', render: v => <Text code>{v}</Text> },
      { title: t('customer'),    dataIndex: 'customerName',   key: 'c' },
      { title: t('category'),    dataIndex: 'metalType',      key: 'cat', render: v => <Tag color="gold">{v || '—'}</Tag> },
      { title: t('amountRs'),    dataIndex: 'netPayable',     key: 'a', align: 'right', render: fmt },
      { title: t('grandTotal'),  dataIndex: 'grandTotal',     key: 'gt', align: 'right', render: v => <Text strong>{fmt(v)}</Text> },
    ];
    tableData = reportType === 'SALES' ? (Array.isArray(data?.invoices) ? data.invoices : []) : (Array.isArray(data) ? data : []);
  } else if (reportType === 'ORDER') {
    cols = [
      { title: t('date'),        dataIndex: 'orderDate',      key: 'd', width: 90, render: v => v ? dayjs(v).format('DD/MM/YY') : '—' },
      { title: 'Order No',       dataIndex: 'orderNumber',    key: 'i', render: v => <Text code>{v}</Text> },
      { title: t('customer'),    dataIndex: 'customerName',   key: 'c' },
      { title: t('status'),      dataIndex: 'status',         key: 'st', render: v => <Tag color="blue">{v}</Tag> },
      { title: 'Total Approx',   dataIndex: 'totalApproxValue',key: 'a', align: 'right', render: fmt },
      { title: 'Advance',        dataIndex: 'advanceAmount',  key: 'gt', align: 'right', render: v => <Text strong>{fmt(v)}</Text> },
    ];
    tableData = Array.isArray(data) ? data : [];
  } else if (reportType === 'RETURN') {
    cols = [
      { title: t('date'),        dataIndex: 'returnDate',     key: 'd', width: 90, render: v => v ? dayjs(v).format('DD/MM/YY') : '—' },
      { title: 'Return No',      dataIndex: 'returnNumber',   key: 'i', render: v => <Text code>{v}</Text> },
      { title: 'Invoice Ref',    dataIndex: 'originalInvoiceNumber', key: 'ref', render: v => <Text code>{v || '-'}</Text> },
      { title: t('customer'),    dataIndex: 'customerName',   key: 'c' },
      { title: 'Refund',         dataIndex: 'refundAmount',   key: 'a', align: 'right', render: v => <Text strong>{fmt(v)}</Text> },
    ];
    tableData = Array.isArray(data) ? data : [];
  }

  const totalAmount = tableData.reduce((s, r) => s + Number(r.grandTotal || r.totalApproxValue || r.refundAmount || 0), 0);

  return (
    <div>
      <Card className="no-print" style={{ borderRadius: 8, marginBottom: 12 }}>
        <Row gutter={12} align="middle" wrap>
          <Col>
            <Select value={reportType} onChange={setReportType} style={{ width: 150 }}>
              <Option value="SALES">Sales Invoice</Option>
              <Option value="ESTIMATE">Estimate</Option>
              <Option value="ORDER">Order Booking</Option>
              <Option value="RETURN">Sales Return</Option>
            </Select>
          </Col>
          <Col><RangePicker presets={getRangePresets(t)} value={range} onChange={(val) => { setRange(val); load(val, reportType); }} format="DD/MM/YYYY" /></Col>
          <Col><Button type="primary" loading={loading} onClick={() => load(range, reportType)}>{t('generateReport')}</Button></Col>
          <Col><Button icon={<PrinterOutlined />} onClick={handlePrint}>{t('print')}</Button></Col>
        </Row>
      </Card>
      {data && (
        <Row gutter={[12, 12]} style={{ marginBottom: 14 }} className="no-print">
          <Col xs={24} sm={12} md={8}><Card size="small" style={{ background: '#e8f5e9', borderRadius: 8 }}>
            <Statistic title="Total Records" value={tableData.length} valueStyle={{ color: '#2e7d32' }} />
          </Card></Col>
          <Col xs={24} sm={12} md={8}><Card size="small" style={{ background: '#e8f5e9', borderRadius: 8 }}>
            <Statistic title="Total Amount" value={totalAmount} formatter={fmt} valueStyle={{ color: '#2e7d32' }} />
          </Card></Col>
        </Row>
      )}
      <Card title={`Report: ${reportType}`} style={{ borderRadius: 8 }}>
        <Table dataSource={tableData} columns={cols} rowKey="id" size="small" pagination={false} scroll={{ x: true }} loading={loading} />
      </Card>
    </div>
  );
}
