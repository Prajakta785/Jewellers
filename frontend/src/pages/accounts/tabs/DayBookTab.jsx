// 8.3 Day Book
import React, { useState, useEffect, useRef } from 'react';
import {
  Card, Table, DatePicker, Button, Row, Col, Statistic, Tag,
  message, Typography, Space, Select
} from 'antd';
import { CalendarOutlined, PrinterOutlined } from '@ant-design/icons';
import { accountsApi } from '../../../services/api';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { useLocalizedField } from '../../../hooks/useLocalizedField';
import { getRangePresets } from '../../../utils/datePresets';
import { useReactToPrint } from 'react-to-print';

const { Title, Text } = Typography;
const { Option } = Select;

const TYPE_COLOR = { Sales:'green', Purchase:'orange', Expense:'red', 'Payment Recd':'blue',
  'Karigar Pay':'purple', 'Girvi Jama':'cyan', CASH:'green', BANK:'blue', INCOME:'green' };

export default function DayBookTab() {
  const { t } = useTranslation();
  const lf = useLocalizedField();
  const [entries, setEntries]   = useState([]);
  const [summary, setSummary]   = useState(null);
  const [loading, setLoading]   = useState(false);
  const printRef = useRef();
  const [dateRange, setDateRange] = useState([dayjs(), dayjs()]);
  const [typeFilter, setTypeFilter] = useState('ALL');

  const load = async (r = dateRange) => {
    setLoading(true);
    try {
      const fromStr = r && r[0] ? r[0].format('YYYY-MM-DD') : dayjs().format('YYYY-MM-DD');
      const toStr   = r && r[1] ? r[1].format('YYYY-MM-DD') : dayjs().format('YYYY-MM-DD');
      const [entriesRes, sumRes] = await Promise.all([
        accountsApi.getAll({ from: fromStr, to: toStr }),
        accountsApi.getCashSummary({ date: toStr }), // Use end date for cash summary
      ]);
      setEntries(Array.isArray(entriesRes.data) ? entriesRes.data : []);
      setSummary(sumRes.data);
    } catch { setEntries([]); } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const filtered = typeFilter === 'ALL' ? entries
    : entries.filter(e => e.entryType === typeFilter);

  const totalDebit  = filtered.reduce((s, e) => e.drCr === 'DEBIT'  ? s + Number(e.amount || 0) : s, 0);
  const totalCredit = filtered.reduce((s, e) => e.drCr === 'CREDIT' ? s + Number(e.amount || 0) : s, 0);

  const cols = [
    { title: t('time'), dataIndex: 'createdAt', key: 't', width: 70,
      render: v => v ? dayjs(v).format('HH:mm') : '—' },
    { title: t('type'), dataIndex: 'entryType', key: 'type', width: 110,
      render: v => <Tag color={TYPE_COLOR[v] || 'default'}>{v}</Tag> },
    { title: t('voucher'), dataIndex: 'voucherNumber', key: 'v', width: 110, render: v => <Text code>{v}</Text> },
    { title: t('accountParty'), dataIndex: 'subHead', key: 'h', render: (_, r) => lf(r, 'subHead') || r.subHead || r.accountHead },
    { title: t('narration'), dataIndex: 'narration', key: 'n', ellipsis: true, render: (_, r) => lf(r, 'narration') || r.narration },
    { title: t('debitRs'), dataIndex: 'amount', key: 'dr', align: 'right',
      render: (v, r) => r.drCr === 'DEBIT' ? <Text style={{ color: '#1565C0', fontWeight: 600 }}>₹{Number(v || 0).toLocaleString('en-IN')}</Text> : '—' },
    { title: t('creditRs'), dataIndex: 'amount', key: 'cr', align: 'right',
      render: (v, r) => r.drCr === 'CREDIT' ? <Text style={{ color: '#c62828', fontWeight: 600 }}>₹{Number(v || 0).toLocaleString('en-IN')}</Text> : '—' },
  ];

  const handlePrint = useReactToPrint({
    content: () => printRef.current,
    documentTitle: `DayBook_${dayjs().format('DDMMYYYY')}`,
  });

  return (
    <div>
      <Space style={{ marginBottom: 12 }}>
        <CalendarOutlined style={{ color: '#1565C0', fontSize: 18 }} />
        <Title level={5} style={{ margin: 0 }}>8.3 — Day Book</Title>
      </Space>

      {/* Controls */}
      <Card style={{ borderRadius: 8, marginBottom: 12 }}>
        <Row gutter={12} align="middle">
          <Col>
            <DatePicker.RangePicker presets={getRangePresets(t)} value={dateRange} format="DD/MM/YYYY" onChange={r => { setDateRange(r); load(r); }} />
          </Col>
          <Col>
            <Select value={typeFilter} onChange={setTypeFilter} style={{ width: 160 }}>
              <Option value="ALL">{t('optAllTypes')}</Option>
              <Option value="CASH">{t('cash')}</Option>
              <Option value="BANK">{t('bank')}</Option>
              <Option value="EXPENSE">{t('expense')}</Option>
              <Option value="INCOME">{t('income')}</Option>
              <Option value="JOURNAL">{t('optJournal')}</Option>
            </Select>
          </Col>
          <Col><Button onClick={() => load()}>{t('refresh')}</Button></Col>
          <Col><Button icon={<PrinterOutlined />} onClick={handlePrint}>{t('printDaySummary')}</Button></Col>
        </Row>
      </Card>

      <div ref={printRef} style={{ padding: '20px', background: '#fff' }}>

      {/* Summary Cards */}
      <Row gutter={[12, 12]} style={{ marginBottom: 14 }}>
        <Col xs={24} sm={6}>
          <Card size="small" style={{ borderRadius: 8, background: '#e8f5e9', border: '1px solid #a5d6a7' }}>
            <Statistic title={t('cashInRs')} value={summary?.cashIn || 0}
              valueStyle={{ color: '#2e7d32', fontSize: 20 }}
              formatter={v => `₹${Number(v).toLocaleString('en-IN')}`} />
          </Card>
        </Col>
        <Col xs={24} sm={6}>
          <Card size="small" style={{ borderRadius: 8, background: '#ffebee', border: '1px solid #ef9a9a' }}>
            <Statistic title={t('cashOutRs')} value={summary?.cashOut || 0}
              valueStyle={{ color: '#c62828', fontSize: 20 }}
              formatter={v => `₹${Number(v).toLocaleString('en-IN')}`} />
          </Card>
        </Col>
        <Col xs={24} sm={6}>
          <Card size="small" style={{ borderRadius: 8, background: '#e3f2fd', border: '1px solid #90caf9' }}>
            <Statistic title={t('totalDebitRs')} value={totalDebit}
              valueStyle={{ color: '#1565C0', fontSize: 20 }}
              formatter={v => `₹${Number(v).toLocaleString('en-IN')}`} />
          </Card>
        </Col>
        <Col xs={24} sm={6}>
          <Card size="small" style={{ borderRadius: 8, background: '#fff8e1', border: '1px solid #ffe082' }}>
            <Statistic title={t('cashBalanceRs')} value={summary?.balance || 0}
              valueStyle={{ color: '#B8860B', fontWeight: 700, fontSize: 20 }}
              formatter={v => `₹${Number(v).toLocaleString('en-IN')}`} />
          </Card>
        </Col>
      </Row>

      {/* Transactions Table */}
      <Card title={`Day Book — ${dateRange?.[0] ? dateRange[0].format('DD MMM YYYY') : ''} to ${dateRange?.[1] ? dateRange[1].format('DD MMM YYYY') : ''} (${filtered.length} entries)`}
        style={{ borderRadius: 8 }}>
        <Table dataSource={filtered} columns={cols} rowKey="id" scroll={{ x: true }} loading={loading} size="small"
          pagination={false}
          summary={() => (
            <Table.Summary.Row style={{ background: '#e3f2fd', fontWeight: 700 }}>
              <Table.Summary.Cell colSpan={5}>{t('total')}</Table.Summary.Cell>
              <Table.Summary.Cell align="right">
                <Text style={{ color: '#1565C0' }}>₹{totalDebit.toLocaleString('en-IN')}</Text>
              </Table.Summary.Cell>
              <Table.Summary.Cell align="right">
                <Text style={{ color: '#c62828' }}>₹{totalCredit.toLocaleString('en-IN')}</Text>
              </Table.Summary.Cell>
            </Table.Summary.Row>
          )} />
      </Card>
      </div>
    </div>
  );
}
