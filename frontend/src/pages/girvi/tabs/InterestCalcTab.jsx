// src/pages/girvi/tabs/InterestCalcTab.jsx
import React, { useState, useEffect, useCallback } from 'react';
import {
  Card, Form, Select, DatePicker, Button, Table, Tag, message,
  Row, Col, Space, InputNumber, Statistic, Alert, Tooltip,
} from 'antd';
import {
  CalculatorOutlined, BellOutlined, FileExcelOutlined, ReloadOutlined,
} from '@ant-design/icons';
import { girviApi, crmApi } from '../../../services/api';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { useCustomerName, useLocalizedField } from '../../../hooks/useLocalizedField';

const { Option } = Select;
const gold = '#7B2D8B';

const SectionTitle = ({ children }) => (
  <div style={{
    fontSize: 10, fontWeight: 600, color: '#888', textTransform: 'uppercase',
    letterSpacing: '0.05em', borderBottom: '0.5px solid #eee',
    paddingBottom: 4, margin: '14px 0 8px',
  }}>{children}</div>
);

export default function InterestCalcTab() {
  const [form] = Form.useForm();
  const { t } = useTranslation();
  const getCustomerName = useCustomerName();
  const lf = useLocalizedField();
  const [customerLookup, setCustomerLookup] = useState({});
  const [loans, setLoans] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState('ACTIVE');
  const [calcDate, setCalcDate] = useState(dayjs());
  const [enriched, setEnriched] = useState([]);

  // Fetch loans + calculate interest for each
  const loadAndCalculate = useCallback(async () => {
    setLoading(true);
    try {
      const url = filter === 'OVERDUE' ? 'overdue' : 'active';
      const [res, custRes] = await Promise.all([
        girviApi.getAll(filter === 'ALL' ? undefined : filter),
        crmApi.searchCustomers('', 0, 1000).catch(() => ({ data: [] }))
      ]);
      const loanList = res.data || [];
      setLoans(loanList);

      const custs = custRes.data?.content || custRes.data || [];
      const map = {};
      custs.forEach(c => {
        if (c.mobile) map[c.mobile] = c;
        map[c.id] = c;
      });
      setCustomerLookup(map);

      // Calculate interest for each loan
      const enrichedList = await Promise.all(
        loanList.map(async (loan) => {
          try {
            const intRes = await girviApi.calculateInterestById(loan.id);
            const data = intRes.data;
            const isOverdue = loan.dueDate && dayjs().isAfter(dayjs(loan.dueDate));
            const overdueDays = isOverdue ? dayjs().diff(dayjs(loan.dueDate), 'day') : 0;
            const penalty = isOverdue ? Math.round((loan.loanAmount || 0) * 0.005 * overdueDays) : 0;
            return {
              ...loan,
              daysElapsed: data.daysElapsed,
              totalInterest: data.totalInterest,
              pendingInterest: data.pendingInterest,
              totalDue: data.totalDue,
              isOverdue,
              overdueDays,
              penalty,
              grandTotal: (data.totalDue || 0) + penalty,
            };
          } catch {
            return { ...loan, daysElapsed: 0, totalInterest: 0, pendingInterest: 0, totalDue: loan.loanAmount, isOverdue: false, overdueDays: 0, penalty: 0, grandTotal: loan.loanAmount };
          }
        })
      );
      setEnriched(enrichedList);
    } catch (e) {
      message.error(t('loadFailedColon') + e.message);
    } finally { setLoading(false); }
  }, [filter]);

  useEffect(() => { loadAndCalculate(); }, [loadAndCalculate]);

  const totalPortfolio = enriched.reduce((s, l) => s + (l.loanAmount || 0), 0);
  const totalInterestDue = enriched.reduce((s, l) => s + (l.pendingInterest || 0), 0);
  const overdueCount = enriched.filter(l => l.isOverdue).length;
  const totalPenalty = enriched.reduce((s, l) => s + (l.penalty || 0), 0);

  const STATUS_TAG = (loan) => {
    if (loan.status === 'RELEASED') return <Tag>{t('tagReleased')}</Tag>;
    if (loan.isOverdue) return <Tag color="red">{t('tagOverdueDays', { days: loan.overdueDays })}</Tag>;
    if (loan.dueDate && dayjs(loan.dueDate).diff(dayjs(), 'day') <= 7)
      return <Tag color="orange">{t('tagDueIn', { days: dayjs(loan.dueDate).diff(dayjs(), 'day') })}</Tag>;
    return <Tag color="blue">{t('active2')}</Tag>;
  };

  const columns = [
    { title: t('girviNo2'), dataIndex: 'loanNumber', key: 'no', width: 130, fixed: 'left' },
    { title: t('customer'), key: 'cust',
      render: (_, rec) => {
        const cust = customerLookup[rec.customerMobile];
        return cust ? getCustomerName(cust) : (lf(rec, 'customerName') || '—');
      }
    },
    { title: t('mobile'), dataIndex: 'customerMobile', key: 'mob', width: 110 },
    { title: t('principalRs'), dataIndex: 'loanAmount', key: 'amt',
      render: v => `₹${Number(v || 0).toLocaleString('en-IN')}` },
    { title: t('ratePerMo'), dataIndex: 'interestRatePercent', key: 'rate',
      render: v => `${v}%` },
    { title: t('startDate3'), dataIndex: 'loanDate', key: 'start',
      render: v => v ? dayjs(v).format('DD/MM/YY') : '—' },
    { title: t('dueDate3'), dataIndex: 'dueDate', key: 'due',
      render: v => v ? dayjs(v).format('DD/MM/YY') : '—' },
    { title: t('days'), dataIndex: 'daysElapsed', key: 'days', width: 60 },
    { title: t('interestDueRs'), dataIndex: 'pendingInterest', key: 'int',
      render: v => <span style={{ color: '#cf1322' }}>₹{Number(v || 0).toLocaleString('en-IN')}</span> },
    { title: t('penaltyRsCol'), dataIndex: 'penalty', key: 'pen',
      render: v => v > 0 ? <span style={{ color: '#ff4d4f' }}>₹{Number(v).toLocaleString('en-IN')}</span> : '—' },
    { title: t('totalDueRs'), dataIndex: 'grandTotal', key: 'total',
      render: v => <b style={{ color: gold }}>₹{Number(v || 0).toLocaleString('en-IN')}</b> },
    { title: t('status'), key: 'status', render: (_, rec) => STATUS_TAG(rec) },
  ];

  const overdueColumns = [
    { title: t('girviNo2'), dataIndex: 'loanNumber', width: 130 },
    { title: t('customer'), key: 'cust',
      render: (_, rec) => {
        const cust = customerLookup[rec.customerMobile];
        return cust ? getCustomerName(cust) : (lf(rec, 'customerName') || '—');
      }
    },
    { title: t('dueDate3'), dataIndex: 'dueDate', render: v => v ? dayjs(v).format('DD/MM/YY') : '—' },
    { title: t('overdueDays'), dataIndex: 'overdueDays', render: v => <Tag color="red">{v} days</Tag> },
    { title: t('normalInterestRs'), dataIndex: 'totalInterest', render: v => `₹${Number(v || 0).toLocaleString('en-IN')}` },
    { title: t('penaltyRsCol'), dataIndex: 'penalty', render: v => <span style={{ color: '#ff4d4f' }}>₹{Number(v || 0).toLocaleString('en-IN')}</span> },
    { title: t('totalPayableRs'), dataIndex: 'grandTotal', render: v => <b style={{ color: '#cf1322' }}>₹{Number(v || 0).toLocaleString('en-IN')}</b> },
  ];

  return (
    <div>
      {/* SUMMARY STATS */}
      <Row gutter={12} style={{ marginBottom: 12 }}>
        <Col xs={24} sm={12} md={6}>
          <Card size="small" style={{ background: '#f0f5ff' }}>
            <Statistic title={t('totalActiveGirvi2')} value={enriched.filter(l => l.status === 'ACTIVE').length} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card size="small" style={{ background: '#fdf3e7' }}>
            <Statistic title={t('totalPortfolioRs')} value={totalPortfolio} prefix="₹" precision={0} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card size="small" style={{ background: '#fff2f0' }}>
            <Statistic title={t('overdueAccountsCount', 'Overdue Accounts ({{count}})', { count: overdueCount })} value={totalPenalty} prefix={`${t('penaltyRsCol', '₹ Penalty')}`} precision={0} valueStyle={{ color: '#cf1322' }} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card size="small" style={{ background: '#f6ffed' }}>
            <Statistic title={t('totalInterestDueRs')} value={totalInterestDue} prefix="₹" precision={2} valueStyle={{ color: '#52c41a' }} />
          </Card>
        </Col>
      </Row>

      {/* FILTERS */}
      <Card size="small" style={{ marginBottom: 10 }}>
        <SectionTitle>{t('calculationSettings')}</SectionTitle>
        <Row gutter={8} align="middle">
          <Col xs={24} sm={12} md={6}>
            <Form.Item label={t('calculateFor')} style={{ marginBottom: 0 }}>
              <Select value={filter} onChange={setFilter}>
                <Option value="ACTIVE">{t('optAllActiveGirvi')}</Option>
                <Option value="OVERDUE">{t('optOverdueOnly')}</Option>
                <Option value="ALL">{t('optAllGirvi')}</Option>
              </Select>
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item label={t('calculateAsOnDate')} style={{ marginBottom: 0 }}>
              <DatePicker value={calcDate} onChange={setCalcDate} style={{ width: '100%' }} format="DD/MM/YYYY" />
            </Form.Item>
          </Col>
          <Col xs={12} sm={6} md={4} style={{ paddingTop: 22 }}>
            <Button icon={<CalculatorOutlined />} onClick={loadAndCalculate} loading={loading}
              type="primary" style={{ background: gold, borderColor: gold }}>
              {t('calculateAll', 'Calculate All')}
            </Button>
          </Col>
          <Col xs={12} sm={6} md={4} style={{ paddingTop: 22 }}>
            <Button icon={<ReloadOutlined />} onClick={loadAndCalculate}>{t('refresh')}</Button>
          </Col>
        </Row>

        <SectionTitle>{t('secFormulas')}</SectionTitle>
        <Row gutter={8}>
          <Col xs={24} sm={12}>
            <div style={{ background: '#f5f5f5', borderRadius: 4, padding: '6px 10px', fontSize: 11 }}>
              <b>{t('simpleInterestLabel', 'Simple Interest')}:</b> {t('simpleInterestFormula', 'Interest = Principal × Rate% × Days / 30')}
            </div>
          </Col>
          <Col xs={24} sm={12}>
            <div style={{ background: '#f5f5f5', borderRadius: 4, padding: '6px 10px', fontSize: 11 }}>
              <b>{t('overduePenaltyLabel', 'Overdue Penalty')}:</b> {t('overduePenaltyFormula', 'Penalty = Principal × 0.5% × Overdue Days')}
            </div>
          </Col>
        </Row>
      </Card>

      {/* MAIN TABLE */}
      <Card size="small" style={{ marginBottom: 10 }}
        title={<span style={{ fontSize: 12, fontWeight: 600 }}>{t('secActiveGirviSummary')}</span>}
        extra={
          <Space>
            <Button size="small" icon={<BellOutlined />}>{t('sendDueReminders')}</Button>
            <Button size="small" icon={<FileExcelOutlined />}>{t('exportExcel')}</Button>
          </Space>
        }
      >
        <Table dataSource={enriched} columns={columns} rowKey="id"
          loading={loading} size="small" scroll={{ x: true }} scroll={{ x: 1200 }}
          pagination={{ pageSize: 15 }}
          rowClassName={rec => rec.isOverdue ? 'ant-table-row-overdue' : ''}
        />
      </Card>

      {/* OVERDUE TABLE */}
      {enriched.filter(l => l.isOverdue).length > 0 && (
        <Card size="small"
          title={<span style={{ fontSize: 12, fontWeight: 600, color: '#cf1322' }}>{t('overduePenaltyCalculationTitle', '⚠ Overdue Penalty Calculation')}</span>}
        >
          <Table scroll={{ x: true }}
            dataSource={enriched.filter(l => l.isOverdue)}
            columns={overdueColumns} rowKey="id"
            size="small" pagination={false}
          />
        </Card>
      )}
    </div>
  );
}
