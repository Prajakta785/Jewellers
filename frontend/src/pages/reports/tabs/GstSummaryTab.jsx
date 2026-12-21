// src/pages/reports/tabs/GstSummaryTab.jsx
import React, { useState } from 'react';
import { Card, Table, DatePicker, Button, Row, Col, Statistic, Typography } from 'antd';
import { PrinterOutlined, DownloadOutlined } from '@ant-design/icons';
import { reportsApi } from '../../../services/api';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';

const { RangePicker } = DatePicker;
const { Text } = Typography;
const fmt = v => `₹${Number(v || 0).toLocaleString('en-IN')}`;

export default function GstSummaryTab() {
  const { t } = useTranslation();
  const [gstData,  setGstData]  = useState(null);
  const [hsnRows,  setHsnRows]  = useState([]);
  const [loading,  setLoad]     = useState(false);
  const [range, setRange]       = useState([dayjs().startOf('month'), dayjs()]);

  const load = async (r = range) => {
    if (!r || !r[0] || !r[1]) return;
    setLoad(true);
    try {
      const params = { from: r[0].format('YYYY-MM-DD'), to: r[1].add(1, 'day').format('YYYY-MM-DD') };
      const [gstRes, hsnRes] = await Promise.all([
        reportsApi.getGst(params),
        reportsApi.getGstHsn(params),
      ]);
      setGstData(gstRes.data);
      setHsnRows(Array.isArray(hsnRes.data) ? hsnRes.data : []);
    } catch { setGstData(null); setHsnRows([]); }
    finally { setLoad(false); }
  };

  React.useEffect(() => { load(range); }, []);

  const handlePrint = () => window.print();

  const totalCgst    = hsnRows.reduce((s, r) => s + Number(r.cgst  || 0), 0);
  const totalSgst    = hsnRows.reduce((s, r) => s + Number(r.sgst  || 0), 0);
  const totalTaxable = hsnRows.reduce((s, r) => s + Number(r.taxable || 0), 0);
  const outputGst    = gstData?.totalGst ? Number(gstData.totalGst) : totalCgst + totalSgst;
  const itcAvailable = 0;
  const netPayable   = outputGst - itcAvailable;

  const cols = [
    { title: t('hsnCode'),    dataIndex: 'hsn',     key: 'h', render: v => <Text code>{v}</Text> },
    { title: t('description'),dataIndex: 'desc',    key: 'd' },
    { title: t('taxableRs'),  dataIndex: 'taxable', key: 't', align: 'right', render: fmt },
    { title: t('cgstRs'),     dataIndex: 'cgst',    key: 'cg', align: 'right', render: fmt },
    { title: t('sgstRs'),     dataIndex: 'sgst',    key: 'sg', align: 'right', render: fmt },
    { title: t('igstRs'),     dataIndex: 'igst',    key: 'ig', align: 'right', render: v => v ? fmt(v) : '—' },
    { title: t('totalTaxRs'), key: 'tot', align: 'right',
      render: (_, r) => <Text strong>{fmt(Number(r.cgst||0) + Number(r.sgst||0) + Number(r.igst||0))}</Text> },
  ];

  return (
    <div>
      <Card className="no-print" style={{ borderRadius: 8, marginBottom: 12 }}>
        <Row gutter={12} align="middle">
          <Col><RangePicker value={range} onChange={(val) => { setRange(val); load(val); }} format="DD/MM/YYYY" /></Col>
          <Col><Button type="primary" loading={loading} onClick={() => load(range)}>{t('generateGstReport2', 'Generate GST')}</Button></Col>
          <Col><Button icon={<PrinterOutlined />} onClick={handlePrint}>{t('print')}</Button></Col>
        </Row>
      </Card>
      <Row gutter={[12,12]} style={{ marginBottom: 14 }} className="no-print">
        <Col xs={24} sm={12} md={8}><Card size="small" style={{ background: '#e8f5e9', borderRadius: 8 }}>
          <Statistic title={t('outputGstRs')} value={outputGst} formatter={fmt} valueStyle={{ color: '#2e7d32' }} />
        </Card></Col>
        <Col xs={24} sm={12} md={8}><Card size="small" style={{ background: '#e3f2fd', borderRadius: 8 }}>
          <Statistic title={t('itcAvailableRs')} value={itcAvailable} formatter={fmt} valueStyle={{ color: '#1565C0' }} />
        </Card></Col>
        <Col xs={24} sm={12} md={8}><Card size="small" style={{ background: '#fff3e0', borderRadius: 8 }}>
          <Statistic title={t('netGstPayableRs')} value={netPayable} formatter={fmt} valueStyle={{ color: '#e65100' }} />
        </Card></Col>
      </Row>
      <Card title={t('hsnGstSummary')} style={{ borderRadius: 8 }}>
        <Table dataSource={hsnRows} columns={cols} rowKey="desc" scroll={{ x: true }} size="small" pagination={false} loading={loading}
          summary={() => (
            <Table.Summary.Row style={{ fontWeight: 700, background: '#e8f5e9' }}>
              <Table.Summary.Cell colSpan={2}>{t('total')}</Table.Summary.Cell>
              <Table.Summary.Cell align="right">{fmt(totalTaxable)}</Table.Summary.Cell>
              <Table.Summary.Cell align="right">{fmt(totalCgst)}</Table.Summary.Cell>
              <Table.Summary.Cell align="right">{fmt(totalSgst)}</Table.Summary.Cell>
              <Table.Summary.Cell align="right">—</Table.Summary.Cell>
              <Table.Summary.Cell align="right">{fmt(totalCgst + totalSgst)}</Table.Summary.Cell>
            </Table.Summary.Row>
          )} />
      </Card>
    </div>
  );
}
