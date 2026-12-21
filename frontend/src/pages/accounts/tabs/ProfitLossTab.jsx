// 8.6 Profit & Loss — Real API
import React, { useState } from 'react';
import {
  Card, Table, Button, Select, DatePicker, Tag,
  Typography, Row, Col, Space, Alert, Statistic, Empty, Spin
} from 'antd';
import { RiseOutlined, ReloadOutlined } from '@ant-design/icons';
import { accountsApi } from '../../../services/api';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;

export default function ProfitLossTab() {
  const { t } = useTranslation();
  const [dateRange, setDateRange] = useState([dayjs().startOf('month'), dayjs()]);
  const [data, setData]           = useState(null);
  const [loading, setLoading]     = useState(false);

  const generate = async () => {
    if (!dateRange || !dateRange[0] || !dateRange[1]) {
      return;
    }
    setLoading(true);
    try {
      const from = dateRange[0].format('YYYY-MM-DD');
      const to   = dateRange[1].format('YYYY-MM-DD');

      const [expRes, allRes] = await Promise.all([
        accountsApi.getExpenseSummary({ from, to }),
        accountsApi.getAll({ from, to }),
      ]);

      const allEntries = Array.isArray(allRes.data) ? allRes.data : [];
      const expSummary = expRes.data || {};

      // Income: CREDIT entries grouped by accountHead
      const incomeMap = {};
      allEntries.forEach(e => {
        // Only consider actual income accounts (Sales, Repair Income, etc)
        const head = (e.accountHead || '').toLowerCase();
        const isIncome = head.includes('sale') || head.includes('income') || head.includes('discount received');
        
        if (e.drCr === 'CREDIT' && isIncome) {
          const k = e.accountHead || 'Other Income';
          incomeMap[k] = (incomeMap[k] || 0) + Number(e.amount || 0);
        }
      });

      const incomeRows = Object.entries(incomeMap).map(([head, amount]) => ({ head, thisPeriod: amount }));
      const totalIncome = incomeRows.reduce((s, r) => s + r.thisPeriod, 0);

      // Expenses from summary
      const expRows = Object.entries(expSummary.byCategory || {}).map(([head, amount]) => ({
        head, thisPeriod: Number(amount)
      }));
      const totalExpenses = Number(expSummary.total || 0);
      const netProfit = totalIncome - totalExpenses;
      const netProfitPct = totalIncome > 0 ? ((netProfit / totalIncome) * 100).toFixed(1) : '0.0';

      setData({ incomeRows, totalIncome, expRows, totalExpenses, netProfit, netProfitPct });
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const cols = [
    { title: t('particulars'), dataIndex: 'head', key: 'h',
      render: (v, r) => r.bold ? <Text strong>{v}</Text> : v },
    { title: t('amountRs'), dataIndex: 'thisPeriod', key: 'tp', align: 'right',
      render: (v, r) => v !== undefined
        ? <Text strong={r.bold} style={{ color: r.highlight ? '#2e7d32' : undefined }}>
            ₹{Number(v).toLocaleString('en-IN')}
          </Text>
        : '' },
  ];

  const makeRows = (rows, totalLabel, total, highlight) => [
    ...rows,
    { head: totalLabel, thisPeriod: total, bold: true, highlight },
  ];

  return (
    <div>
      <Space style={{ marginBottom: 12 }}>
        <RiseOutlined style={{ color: '#1565C0', fontSize: 18 }} />
        <Title level={5} style={{ margin: 0 }}>8.6 — Profit & Loss Statement</Title>
      </Space>

      <Alert message={t('alertPL')} type="info" showIcon style={{ marginBottom: 12 }} />

      <Card style={{ borderRadius: 8, marginBottom: 14 }}>
        <Row gutter={12} align="middle" wrap>
          <Col><RangePicker value={dateRange} onChange={setDateRange} format="DD/MM/YYYY" /></Col>
          <Col>
            <Select defaultValue="Monthly" style={{ width: 130 }}>
              {['Monthly', 'Quarterly', 'Half-yearly', 'Annual'].map(p =>
                <Option key={p} value={p}>{p}</Option>)}
            </Select>
          </Col>
          <Col>
            <Button type="primary" icon={<ReloadOutlined />}
              onClick={generate} loading={loading}>{t('generatePL')}</Button>
          </Col>
          <Col><Button>{t('exportPdf')}</Button></Col>
          <Col><Button>{t('exportExcel')}</Button></Col>
          <Col><Button>{t('shareWithCa')}</Button></Col>
        </Row>
      </Card>

      {loading && <div style={{ textAlign: 'center', padding: 40 }}><Spin size="large" /></div>}

      {!loading && !data && (
        <Card style={{ borderRadius: 8, textAlign: 'center', padding: 40 }}>
          <Empty description={t('emptyPLDateRange')} />
        </Card>
      )}

      {!loading && data && (
        <>
          <Row gutter={[12, 12]} style={{ marginBottom: 14 }}>
            <Col xs={12} sm={6}>
              <Card size="small" style={{ borderRadius: 8, background: '#e8f5e9' }}>
                <Statistic title={t('totalIncomeRs')} value={data.totalIncome}
                  formatter={v => `₹${Number(v).toLocaleString('en-IN')}`}
                  valueStyle={{ color: '#2e7d32', fontSize: 18 }} />
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card size="small" style={{ borderRadius: 8, background: '#fff3e0' }}>
                <Statistic title={t('totalExpensesRs')} value={data.totalExpenses}
                  formatter={v => `₹${Number(v).toLocaleString('en-IN')}`}
                  valueStyle={{ color: '#e65100', fontSize: 18 }} />
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card size="small" style={{ borderRadius: 8, background: data.netProfit >= 0 ? '#e8f5e9' : '#ffebee', border: '2px solid ' + (data.netProfit >= 0 ? '#4caf50' : '#ef9a9a') }}>
                <Statistic title={`Net Profit ₹ (${data.netProfitPct}%)`} value={data.netProfit}
                  formatter={v => `₹${Number(v).toLocaleString('en-IN')}`}
                  valueStyle={{ color: data.netProfit >= 0 ? '#2e7d32' : '#c62828', fontSize: 18, fontWeight: 700 }} />
              </Card>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Card title={t('incomeCard')} size="small" style={{ borderRadius: 8 }}>
                <Table scroll={{ x: true }} dataSource={makeRows(data.incomeRows, 'Total Income', data.totalIncome, true)}
                  columns={cols} rowKey="head" size="small" pagination={false}
                  locale={{ emptyText: 'कोणतेही income entries नाहीत' }}
                  rowClassName={r => r.bold ? 'ant-table-row-selected' : ''} />
              </Card>
            </Col>
            <Col xs={24} sm={12}>
              <Card title={t('expensesCard')} size="small" style={{ borderRadius: 8 }}>
                <Table scroll={{ x: true }} dataSource={makeRows(data.expRows, 'Total Expenses', data.totalExpenses, false)}
                  columns={cols} rowKey="head" size="small" pagination={false}
                  locale={{ emptyText: 'कोणतेही expense entries नाहीत' }}
                  rowClassName={r => r.bold ? 'ant-table-row-selected' : ''} />
              </Card>
            </Col>
          </Row>
        </>
      )}
    </div>
  );
}
