// src/pages/girvi/tabs/GirviReportTab.jsx
// v4 — Photos column (Customer + Aadhaar + PAN + Jewellery items) with zoom modal + download
//       Print button fixed (react-to-print v2 API + requestAnimationFrame)
//       DataSeeder auto-rate removed — rates must be entered manually

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Card, Form, Select, DatePicker, Button, Table, Tag, message,
  Row, Col, Space, Statistic, Input, Modal, Tooltip, Image, Popconfirm,
} from 'antd';
import {
  FileExcelOutlined, FilePdfOutlined, BellOutlined,
  ReloadOutlined, PrinterOutlined, DownloadOutlined,
  EyeOutlined, PictureOutlined, DeleteOutlined,
} from '@ant-design/icons';
import { girviApi, crmApi } from '../../../services/api';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { useReactToPrint } from 'react-to-print';
import GirviPrint from '../../../components/print/GirviPrint';
import { useCustomerName, useLocalizedField } from '../../../hooks/useLocalizedField';
import { getRangePresets } from '../../../utils/datePresets';

const { Option } = Select;
const { RangePicker } = DatePicker;
const gold = '#7B2D8B';

const STATUS_COLOR = {
  ACTIVE: 'blue', PAID: 'green', PARTIAL: 'orange',
  OVERDUE: 'red', RELEASED: 'default', TRANSFERRED: 'purple',
};

// ── Download a base64 image ─────────────────────────────────────────
function downloadBase64(base64, filename) {
  const link = document.createElement('a');
  link.href = base64;
  link.download = filename;
  link.click();
}

// ── Small thumbnail with zoom + download ───────────────────────────
function PhotoThumb({ src, label, loanNo }) {
  if (!src) return (
    <Tooltip title={`${label} — not uploaded`}>
      <div style={{
        width: 36, height: 36, border: '1px dashed #ccc',
        borderRadius: 4, display: 'flex', alignItems: 'center',
        justifyContent: 'center', background: '#fafafa', cursor: 'not-allowed',
      }}>
        <PictureOutlined style={{ color: '#ccc', fontSize: 14 }} />
      </div>
    </Tooltip>
  );
  return (
    <Tooltip title={`${label} — click to zoom`}>
      <div style={{ position: 'relative', display: 'inline-block' }}>
        <Image
          src={src}
          width={36}
          height={36}
          style={{ objectFit: 'cover', borderRadius: 4, border: '1px solid #d9c0ff', cursor: 'zoom-in' }}
          preview={{
            mask: <EyeOutlined style={{ fontSize: 12 }} />,
            toolbarRender: (_, { image }) => (
              <Space style={{ padding: 8 }}>
                <Button
                  size="small" icon={<DownloadOutlined />}
                  onClick={() => downloadBase64(src, `${loanNo}-${label.replace(/ /g, '-')}.jpg`)}
                  style={{ color: '#fff', borderColor: '#fff' }}
                >
                  Download
                </Button>
              </Space>
            ),
          }}
        />
      </div>
    </Tooltip>
  );
}

// ── Jewellery items photos strip ────────────────────────────────────
function ItemPhotosStrip({ items, loanNo }) {
  if (!items?.length) return <span style={{ color: '#ccc', fontSize: 10 }}>—</span>;
  return (
    <Space size={3} wrap>
      {items.map((item, i) => (
        <PhotoThumb
          key={i}
          src={item.itemPhotoBase64}
          label={item.itemDescription || `Item ${i + 1}`}
          loanNo={loanNo}
        />
      ))}
    </Space>
  );
}

export default function GirviReportTab() {
  const { t } = useTranslation();
  const getCustomerName = useCustomerName();
  const lf = useLocalizedField();
  const [customerLookup, setCustomerLookup] = useState({});
  const [loans, setLoans]     = useState([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({ status: 'ALL', customerName: '' });
  const [dateRange, setDateRange] = useState(null);

  // ── Print (react-to-print v2.x) ──────────────────────────────────
  const printRef = useRef(null);
  const [printLoan, setPrintLoan]   = useState(null);
  const [printReady, setPrintReady] = useState(false);

  const handlePrint = useReactToPrint({
    content: () => printRef.current,
    documentTitle: printLoan ? `Girvi-${printLoan.loanNumber}` : 'Girvi-Receipt',
    onAfterPrint: () => setPrintReady(false),
  });

  const handleRowPrint = (loan) => {
    setPrintLoan(loan);    // set data first
    setPrintReady(true);   // then flip flag — useEffect fires after re-render
  };

  const handleDelete = async (loanId) => {
    try {
      await girviApi.deleteLoan(loanId);
      message.success(t('deletedSuccess') || 'Deleted successfully');
      load(); // refresh
    } catch (e) {
      console.error(e);
      message.error(t('error') || 'Failed to delete');
    }
  };

  useEffect(() => {
    if (printReady && printLoan) {
      const id = requestAnimationFrame(() => handlePrint());
      return () => cancelAnimationFrame(id);
    }
  }, [printReady, printLoan]); // eslint-disable-line

  // ── Stats ─────────────────────────────────────────────────────────
  const [stats, setStats] = useState({
    totalActive: 0, totalPortfolio: 0, overdueCount: 0,
    interestThisMonth: 0, releasedThisMonth: 0, newThisMonth: 0,
    totalGoldPledged: '0.00', avgLoanSize: 0,
  });

  // ── Load ──────────────────────────────────────────────────────────
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [res, custRes] = await Promise.all([
        girviApi.getAll(),
        crmApi.searchCustomers('', 0, 1000).catch(() => ({ data: [] }))
      ]);
      const all = Array.isArray(res.data)
        ? res.data
        : (res.data?.content ?? []);
      setLoans(all);

      const custs = custRes.data?.content || custRes.data || [];
      const map = {};
      custs.forEach(c => {
        if (c.mobile) map[c.mobile] = c;
        map[c.id] = c;
      });
      setCustomerLookup(map);

      const now        = dayjs();
      const activeList = all.filter(l => l.status === 'ACTIVE');
      const overdueList = all.filter(l =>
        l.status === 'ACTIVE' && l.dueDate && dayjs().isAfter(dayjs(l.dueDate))
      );
      const releasedThisMonth = all.filter(l =>
        l.status === 'RELEASED' && l.updatedAt &&
        dayjs(l.updatedAt).month() === now.month() &&
        dayjs(l.updatedAt).year() === now.year()
      );
      const newThisMonth = all.filter(l =>
        l.loanDate &&
        dayjs(l.loanDate).month() === now.month() &&
        dayjs(l.loanDate).year() === now.year()
      );
      const totalPortfolio = activeList.reduce((s, l) => s + (l.loanAmount || 0), 0);
      const totalGold      = all.reduce((s, l) => s + (l.totalNetWeight || 0), 0);

      setStats({
        totalActive:       activeList.length,
        totalPortfolio,
        overdueCount:      overdueList.length,
        interestThisMonth: Math.round(totalPortfolio * 0.02),
        releasedThisMonth: releasedThisMonth.length,
        newThisMonth:      newThisMonth.length,
        totalGoldPledged:  totalGold.toFixed(2),
        avgLoanSize:       activeList.length
          ? Math.round(totalPortfolio / activeList.length) : 0,
      });
    } catch (e) {
      message.error('Load failed: ' + (e.message || e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // ── Filter ────────────────────────────────────────────────────────
  const filtered = loans.filter(l => {
    if (filters.status !== 'ALL' && l.status !== filters.status) return false;
    if (filters.customerName &&
      !l.customerName?.toLowerCase().includes(filters.customerName.toLowerCase()))
      return false;
    if (dateRange) {
      const [from, to] = dateRange;
      const lDate = l.loanDate ? dayjs(l.loanDate) : null;
      if (lDate && (lDate.isBefore(from, 'day') || lDate.isAfter(to, 'day'))) return false;
    }
    return true;
  });

  // Enrich with computed interest / balance
  const enriched = filtered.map(l => {
    const lDate = l.loanDate ? dayjs(l.loanDate) : dayjs();
    const eDate = (l.status === 'RELEASED' && l.updatedAt) ? dayjs(l.updatedAt) : dayjs();
    const days   = eDate.diff(lDate, 'day');
    const months = days / 30;
    const rate   = parseFloat(l.interestRatePercent || 2);
    const principal = parseFloat(l.loanAmount || 0);
    const calcInterest = l.totalInterest != null
      ? parseFloat(l.totalInterest)
      : Math.round(principal * rate * months / 100);
    const paidInterest  = (l.payments || []).reduce((s, p) => s + parseFloat(p.interestPaid  || 0), 0);
    const paidPrincipal = (l.payments || []).reduce((s, p) => s + parseFloat(p.principalPaid || 0), 0);
    const totalPaid     = paidPrincipal + paidInterest;
    const outPrincipal  = Math.max(principal - paidPrincipal, 0);
    const outInterest   = Math.max(calcInterest - paidInterest, 0);
    const balance       = outPrincipal + outInterest;
    return {
      ...l,
      _days: days, _months: months,
      _totalInterest: calcInterest,
      _paidInterest: paidInterest, _paidPrincipal: paidPrincipal,
      _totalPaid: totalPaid, _balance: balance,
    };
  });

  const sumLoan     = enriched.reduce((s, l) => s + (l.loanAmount     || 0), 0);
  const sumInterest = enriched.reduce((s, l) => s + (l._totalInterest || 0), 0);
  const sumPaid     = enriched.reduce((s, l) => s + (l._totalPaid     || 0), 0);
  const sumBalance  = enriched.reduce((s, l) => s + (l._balance       || 0), 0);

  // ── Columns ───────────────────────────────────────────────────────
  const columns = [
    {
      title: t('girviNo'), dataIndex: 'loanNumber', key: 'no',
      width: 120, fixed: 'left',
      render: v => <b style={{ color: gold, fontSize: 12 }}>{v}</b>,
    },
    {
      title: t('customer'), key: 'cust', width: 150,
      render: (_, r) => {
        const cust = customerLookup[r.customerMobile];
        const name = cust ? getCustomerName(cust) : (lf(r, 'customerName') || r.customerName || '—');
        return (
          <div>
            <div style={{ fontWeight: 600, fontSize: 12 }}>{name}</div>
            {r.fatherHusbandName &&
              <div style={{ fontSize: 10, color: '#888' }}>W/o: {r.fatherHusbandName}</div>}
            {r.customerMobile &&
              <div style={{ fontSize: 10, color: '#555' }}>📞 {String(r.customerMobile).slice(0,5)}XXXXX</div>}
          </div>
        );
      },
    },
    {
      title: t('addressKyc') || 'Address / KYC', key: 'addr', width: 160,
      render: (_, r) => {
        const cust = customerLookup[r.customerMobile];
        const addrLine1 = cust ? lf(cust, 'addressLine1') : r.customerAddress;
        const addrLine2 = cust ? lf(cust, 'addressLine2') : '';
        const city = cust ? lf(cust, 'city') : r.city;
        const addressText = [addrLine1, addrLine2].filter(Boolean).join(', ');
        return (
          <div style={{ fontSize: 10 }}>
            {addressText && <div style={{ color: '#333' }}>{addressText}</div>}
            <div style={{ color: '#888' }}>{[city, r.pincode].filter(Boolean).join(' ')}</div>
            {r.aadhaarNo && <div>🪪 XXXX-{String(r.aadhaarNo).slice(-4)}</div>}
            {r.panNo      && <div>📋 {r.panNo}</div>}
            {r.gender     && <div>👤 {r.gender}{r.dateOfBirth ? ` · ${dayjs(r.dateOfBirth).format('DD/MM/YY')}` : ''}</div>}
          </div>
        );
      },
    },

    // ── PHOTOS COLUMN ──────────────────────────────────────────────
    {
      title: t('photos') || 'Photos', key: 'photos', width: 200,
      render: (_, r) => (
        <div>
          {/* KYC row */}
          <div style={{ display: 'flex', gap: 4, marginBottom: 4, alignItems: 'center' }}>
            <span style={{ fontSize: 9, color: '#888', width: 36 }}>{t('kyc')}</span>
            <PhotoThumb src={r.customerPhotoBase64}  label="Customer Photo" loanNo={r.loanNumber} />
            <PhotoThumb src={r.aadhaarPhotoBase64}   label="Aadhaar Card"   loanNo={r.loanNumber} />
            <PhotoThumb src={r.panPhotoBase64}        label="PAN Card"       loanNo={r.loanNumber} />
          </div>
          {/* Jewellery row */}
          <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
            <span style={{ fontSize: 9, color: '#888', width: 36 }}>{t('itemsCap')}</span>
            <ItemPhotosStrip items={r.pledgedItems} loanNo={r.loanNumber} />
          </div>
        </div>
      ),
    },

    {
      title: t('loanRs'), dataIndex: 'loanAmount', key: 'amt', width: 100,
      render: v => <b>₹{Number(v || 0).toLocaleString('en-IN')}</b>,
    },
    {
      title: t('interestRs'), key: 'interest', width: 110,
      render: (_, r) => (
        <div style={{ fontSize: 11 }}>
          <div style={{ color: '#cf1322', fontWeight: 600 }}>
            ₹{Number(r._totalInterest || 0).toLocaleString('en-IN')}
          </div>
          <div style={{ color: '#aaa', fontSize: 10 }}>
            {r.interestRatePercent || 2}% · {r._days}d
          </div>
        </div>
      ),
    },
    {
      title: t('paidRs'), key: 'paid', width: 95,
      render: (_, r) => (
        <span style={{ color: '#52c41a', fontWeight: 600 }}>
          ₹{Number(r._totalPaid || 0).toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      title: t('outstandingRs'), key: 'balance', width: 110,
      render: (_, r) => (
        <b style={{ color: r._balance > 0 ? gold : '#52c41a', fontSize: 12 }}>
          ₹{Number(r._balance || 0).toLocaleString('en-IN')}
        </b>
      ),
    },
    {
      title: t('goldItems') || 'Gold / Items', key: 'gold', width: 100,
      render: (_, r) => {
        const items = r.pledgedItems || [];
        const totalG = items.reduce((s, i) => s + parseFloat(i.netWeight || i.grossWeight || 0), 0);
        const wt = totalG > 0 ? totalG : (r.totalNetWeight || 0);
        return (
          <div style={{ fontSize: 11 }}>
            <div style={{ color: '#B8860B', fontWeight: 600 }}>{wt ? `${wt}g` : '—'}</div>
            {items.length > 0 &&
              <div style={{ color: '#aaa', fontSize: 10 }}>{items.length} item(s)</div>}
          </div>
        );
      },
    },
    {
      title: t('dateDue') || 'Date / Due', key: 'dates', width: 95,
      render: (_, r) => {
        const overdue = r.dueDate && dayjs().isAfter(dayjs(r.dueDate));
        return (
          <div style={{ fontSize: 11 }}>
            <div>{r.loanDate ? dayjs(r.loanDate).format('DD/MM/YY') : '—'}</div>
            {r.dueDate && (
              <div style={{ color: overdue ? '#cf1322' : '#888', fontWeight: overdue ? 700 : 400 }}>
                {dayjs(r.dueDate).format('DD/MM/YY')}{overdue ? ' ⚠' : ''}
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: t('status'), dataIndex: 'status', key: 'status', width: 85,
      render: s => <Tag color={STATUS_COLOR[s] || 'default'} style={{ fontSize: 10 }}>{s}</Tag>,
    },
    {
      title: t('print'), key: 'print', width: 75, fixed: 'right',
      render: (_, rec) => (
        <Button
          size="small"
          icon={<PrinterOutlined />}
          style={{ borderColor: gold, color: gold, fontWeight: 600 }}
          onClick={() => handleRowPrint(rec)}
        >
          {t('print')}
        </Button>
      ),
    },
    {
      title: t('action') || 'Action', key: 'action', width: 60, fixed: 'right',
      render: (_, rec) => (
        <Popconfirm
          title="Delete Girvi?"
          onConfirm={() => handleDelete(rec.id)}
          okText="Yes" cancelText="No"
        >
          <Button type="text" danger icon={<DeleteOutlined />} />
        </Popconfirm>
      ),
    },
  ];

  // Monthly summary
  const monthlyData = (() => {
    const map = {};
    loans.forEach(l => {
      if (!l.loanDate) return;
      const key = dayjs(l.loanDate).format('MMM YYYY');
      if (!map[key]) map[key] = { month: key, newLoans: 0, newLoanAmt: 0, interestEst: 0 };
      map[key].newLoans++;
      map[key].newLoanAmt += l.loanAmount || 0;
      map[key].interestEst += (l.loanAmount || 0) * (l.interestRatePercent || 2) / 100;
    });
    return Object.values(map).slice(-6).reverse();
  })();

  const monthlyColumns = [
    { title: t('month'),                 dataIndex: 'month' },
    { title: t('newLoans') || 'New Loans',             dataIndex: 'newLoans',    render: v => `${v} ${t('girviMenu') || 'loans'}` },
    { title: t('newLoanAmt'),       dataIndex: 'newLoanAmt',  render: v => `₹${Number(v).toLocaleString('en-IN')}` },
    { title: t('interestIncomeEst'), dataIndex: 'interestEst', render: v => `₹${Math.round(v).toLocaleString('en-IN')}` },
  ];

  return (
    // Wrap in Image.PreviewGroup so all photos share a single zoom context with prev/next arrows
    <Image.PreviewGroup>
      <div>
        {/* DASHBOARD STATS */}
        <Row gutter={10} style={{ marginBottom: 12 }}>
          {[
            { title: t('dbTotalActiveGirvi') || 'Total Active Girvi',      value: stats.totalActive,         color: '#1890ff' },
            { title: t('dbTotalLoanPortfolio') || 'Total Loan Portfolio',     value: stats.totalPortfolio,      prefix: '₹', color: gold },
            { title: t('dbOverdueAccounts') || 'Overdue Accounts',         value: stats.overdueCount,        color: '#cf1322' },
            { title: t('dbInterestEstMonth') || 'Interest Est. This Month', value: stats.interestThisMonth,   prefix: '₹', color: '#52c41a' },
            { title: t('dbReleasedThisMonth') || 'Released This Month',      value: stats.releasedThisMonth,   color: '#722ed1' },
            { title: t('dbNewLoansThisMonth') || 'New Loans This Month',     value: stats.newThisMonth,        color: '#fa8c16' },
            { title: t('dbTotalGoldPledged') || 'Total Gold Pledged',       value: stats.totalGoldPledged,    suffix: 'g', color: '#B8860B' },
            { title: t('dbAvgLoanSize') || 'Avg Loan Size',            value: stats.avgLoanSize,         prefix: '₹', color: '#13c2c2' },
          ].map((s, i) => (
            <Col xs={24} sm={12} md={6} key={i} style={{ marginBottom: 8 }}>
              <Card size="small">
                <Statistic title={s.title} value={s.value}
                  prefix={s.prefix} suffix={s.suffix}
                  valueStyle={{ fontSize: 16, fontWeight: 600, color: s.color }} />
              </Card>
            </Col>
          ))}
        </Row>

        {/* FILTERS */}
        <Card size="small" style={{ marginBottom: 10 }}>
          <Row gutter={8} align="middle">
            <Col xs={12} sm={8} md={5}>
              <Form.Item label={t('status')} style={{ marginBottom: 0 }}>
                <Select value={filters.status}
                  onChange={v => setFilters(f => ({ ...f, status: v }))}>
                  <Option value="ALL">{t('optAllLoans') || 'All Loans'}</Option>
                  <Option value="ACTIVE">{t('optActiveOnly') || 'Active Only'}</Option>
                  <Option value="OVERDUE">{t('optOverdueOnly') || 'Overdue Only'}</Option>
                  <Option value="RELEASED">{t('optReleased') || 'Released'}</Option>
                  <Option value="PAID">{t('optPaid') || 'Paid'}</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col xs={12} sm={8} md={5}>
              <Form.Item label={t('customerName')} style={{ marginBottom: 0 }}>
                <Input placeholder={t('phSearchNameMobile') || 'Filter by name'}
                  value={filters.customerName}
                  onChange={e => setFilters(f => ({ ...f, customerName: e.target.value }))} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <Form.Item label={t('loanDateRange')} style={{ marginBottom: 0 }}>
                <RangePicker presets={getRangePresets(t)} style={{ width: '100%' }} format="DD/MM/YYYY"
                  onChange={setDateRange} />
              </Form.Item>
            </Col>
            <Col xs={12} sm={6} md={3} style={{ paddingTop: 22 }}>
              <Button icon={<ReloadOutlined />} onClick={load} loading={loading}
                style={{ borderColor: gold, color: gold }}>
                {t('refresh') || 'Refresh'}
              </Button>
            </Col>
          </Row>
        </Card>

        {/* TOTALS BAR */}
        <Card size="small"
          style={{ marginBottom: 10, background: '#fdf3e7', borderColor: '#f0c060' }}>
          <Row gutter={16}>
            {[
              { title: t('totalLoanAmount') || 'Total Loan Amount',        value: sumLoan,     color: gold },
              { title: t('totalInterestDue') || 'Total Interest Due',        value: sumInterest, color: '#cf1322' },
              { title: t('totalPaid') || 'Total Paid',                value: sumPaid,     color: '#52c41a' },
              { title: t('totalOutstandingBalance') || 'Total Outstanding Balance', value: sumBalance,  color: '#7B2D8B' },
            ].map(s => (
              <Col xs={24} sm={12} md={6} key={s.title}>
                <Statistic title={s.title} value={s.value} prefix="₹"
                  valueStyle={{ fontSize: 15, fontWeight: 700, color: s.color }} />
              </Col>
            ))}
          </Row>
        </Card>

        {/* MAIN TABLE */}
        <Card size="small" style={{ marginBottom: 10 }}
          title={
            <span style={{ fontSize: 12, fontWeight: 600 }}>
              {t('allGirviLoans') || 'All Girvi Loans'} ({enriched.length} {t('records') || 'records'})
            </span>
          }
          extra={
            <Space>
              <Button size="small" icon={<BellOutlined />}>{t('sendDueReminders')}</Button>
              <Button size="small" icon={<FileExcelOutlined />}>{t('exportExcel')}</Button>
              <Button size="small" icon={<FilePdfOutlined />}>{t('exportPdf')}</Button>
            </Space>
          }
        >
          <Table
            dataSource={enriched}
            columns={columns}
            rowKey="id" scroll={{ x: true }}
            loading={loading}
            size="small"
            pagination={{ pageSize: 15, showTotal: total => `${t('total') || 'Total'} ${total} ${t('girvi') || 'girvi'}` }}
            scroll={{ x: 1700 }}
            summary={() => (
              <Table.Summary fixed>
                <Table.Summary.Row style={{ background: '#fdf3e7', fontWeight: 700 }}>
                  <Table.Summary.Cell colSpan={4} index={0}>
                    <b>{t('total') || 'TOTAL'} ({enriched.length} {t('records') || 'records'})</b>
                  </Table.Summary.Cell>
                  {/* skip Photos col */}
                  <Table.Summary.Cell index={4}>
                    ₹{sumLoan.toLocaleString('en-IN')}
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={5} style={{ color: '#cf1322' }}>
                    ₹{sumInterest.toLocaleString('en-IN')}
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={6} style={{ color: '#52c41a' }}>
                    ₹{sumPaid.toLocaleString('en-IN')}
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={7} style={{ color: gold }}>
                    ₹{sumBalance.toLocaleString('en-IN')}
                  </Table.Summary.Cell>
                  <Table.Summary.Cell colSpan={5} index={8} />
                </Table.Summary.Row>
              </Table.Summary>
            )}
          />
        </Card>

        {/* MONTHLY SUMMARY */}
        <Card size="small"
          title={
            <span style={{ fontSize: 12, fontWeight: 600 }}>
              {t('monthlyLoanSummary') || 'Monthly Loan Summary (Last 6 Months)'}
            </span>
          }
        >
          <Table scroll={{ x: true }} dataSource={monthlyData} columns={monthlyColumns}
            rowKey="month" size="small" pagination={false} />
        </Card>

        {/* OFFSCREEN PRINT AREA — react-to-print v2 needs rendered DOM, NOT display:none */}
        <div style={{
          position: 'absolute', top: '-9999px', left: '-9999px',
          width: '210mm', background: '#fff',
        }}>
          <GirviPrint ref={printRef} loan={printLoan} type="PATTI" customerLookup={customerLookup} />
        </div>
      </div>
    </Image.PreviewGroup>
  );
}
