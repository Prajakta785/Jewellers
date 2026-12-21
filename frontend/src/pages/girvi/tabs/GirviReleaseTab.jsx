// src/pages/girvi/tabs/GirviReleaseTab.jsx
// CHANGES:
// 1. Girvi No is now a DROPDOWN (searchable by number + customer name shown)
//    — fetches all active loans on mount, user picks from list
// 2. Print receipt after release

import GirviPrint from '../../../components/print/GirviPrint';
import React, { useState, useEffect, useRef } from 'react';
import {
  Card, Form, Input, InputNumber, Select, DatePicker, Button,
  Row, Col, Table, message, Descriptions, Tag, Space, Alert, Statistic,
} from 'antd';
import {
  UnlockOutlined, PrinterOutlined, CheckCircleOutlined, ReloadOutlined,
} from '@ant-design/icons';
import { girviApi, crmApi } from '../../../services/api';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { useReactToPrint } from 'react-to-print';
import { useCustomerName, useLocalizedField, useTranslateDescription } from '../../../hooks/useLocalizedField';

const { Option } = Select;
const gold = '#7B2D8B';

const SectionTitle = ({ children }) => (
  <div style={{
    fontSize: 10, fontWeight: 600, color: '#888', textTransform: 'uppercase',
    letterSpacing: '0.05em', borderBottom: '0.5px solid #eee',
    paddingBottom: 4, margin: '14px 0 8px',
  }}>{children}</div>
);

const STATUS_COLOR = { ACTIVE: 'blue', PAID: 'green', PARTIAL: 'orange', OVERDUE: 'red', RELEASED: 'default' };

export default function GirviReleaseTab({ initialSearchNo }) {
  const [form] = Form.useForm();
  const { t } = useTranslation();
  const printRef = useRef();
  const getCustomerName = useCustomerName();
  const lf = useLocalizedField();
  const translateDesc = useTranslateDescription();
  const [customerLookup, setCustomerLookup] = useState({});

  // All active/partial loans (for dropdown)
  const [activeLoans, setActiveLoans] = useState([]);
  const [loansLoading, setLoansLoading] = useState(false);

  // Selected loan
  const [loan, setLoan] = useState(null);
  const [interest, setInterest] = useState(null);
  const [loading, setLoading] = useState(false);
  const [releasing, setReleasing] = useState(false);
  const [releasedLoan, setReleasedLoan] = useState(null);
  const [printTrigger, setPrintTrigger] = useState(0);

  const handlePrint = useReactToPrint({ content: () => printRef.current, documentTitle: 'Girvi-Release-Receipt' });

  // react-to-print v2 — fire only after releasedLoan is in DOM
  useEffect(() => {
    if (releasedLoan && printTrigger > 0) {
      const id = requestAnimationFrame(() => handlePrint());
      return () => cancelAnimationFrame(id);
    }
  }, [releasedLoan, printTrigger]); // eslint-disable-line

  // ── Load all active loans for dropdown ──────────────────────────────────
  const loadActiveLoans = async () => {
    setLoansLoading(true);
    try {
      const [all, custRes] = await Promise.all([
        girviApi.getAll(),
        crmApi.searchCustomers('', 0, 1000).catch(() => ({ data: [] }))
      ]);
      const list = (all.data || []).filter(l =>
        ['ACTIVE', 'PARTIAL', 'OVERDUE'].includes(l.status)
      );
      setActiveLoans(list);

      const custs = custRes.data?.content || custRes.data || [];
      const map = {};
      custs.forEach(c => {
        if (c.mobile) map[c.mobile] = c;
        map[c.id] = c;
      });
      setCustomerLookup(map);
      
      // Auto-select if initialSearchNo is provided
      if (initialSearchNo) {
        const found = list.find(l => l.loanNumber === initialSearchNo);
        if (found) {
          handleLoanSelect(found.id, list);
        }
      }
    } catch {
      // fallback
      try {
        const res = await girviApi.getActive();
        setActiveLoans(res.data || []);
      } catch (e) {
        message.error('Could not load loan list: ' + e.message);
      }
    } finally { setLoansLoading(false); }
  };

  useEffect(() => { loadActiveLoans(); }, [initialSearchNo]);

  // ── When user picks a loan from dropdown ────────────────────────────────
  const handleLoanSelect = async (loanId, loanList = activeLoans) => {
    if (!loanId) { setLoan(null); setInterest(null); return; }
    setLoading(true);
    try {
      const selected = loanList.find(l => l.id === loanId);
      if (!selected) return;
      if (selected.status === 'RELEASED') {
        message.warning('This Girvi is already released.');
        setLoan(null); setInterest(null); return;
      }
      const intRes = await girviApi.calculateInterestById(loanId);
      setLoan(selected);
      setInterest(intRes.data);
    } catch (e) {
      message.error('Error loading loan: ' + e.message);
    } finally { setLoading(false); }
  };

  const onRelease = async (values) => {
    if (!loan) { message.error('Please select a Girvi first'); return; }
    setReleasing(true);
    try {
      const payload = {
        releaseDate: values.releaseDate ? values.releaseDate.format('YYYY-MM-DD') : dayjs().format('YYYY-MM-DD'),
        amountReceived: values.amountReceived,
        lateFee: values.lateFee || 0,
        paymentMode: values.paymentMode,
        transactionRef: values.transactionRef,
        releasedBy: values.releasedBy,
        customerSignature: values.customerSignature,
        remarks: values.remarks,
      };
      const res = await girviApi.releaseLoan(loan.id, payload);
      setReleasedLoan({ ...loan, ...res.data, totalInterest: interest?.totalInterest });
      message.success('✅ Girvi Released successfully!');
      // Trigger print via useEffect (race-condition-free)
      setPrintTrigger(prev => prev + 1);
      form.resetFields();
      setLoan(null); setInterest(null);
      // Refresh dropdown
      loadActiveLoans();
    } catch (e) {
      message.error('Error: ' + (e.response?.data?.message || e.message));
    } finally { setReleasing(false); }
  };

  const interestAlreadyPaid = loan?.payments?.reduce((s, p) => s + (p.interestPaid || 0), 0) || 0;
  const interestBalance = Math.max((interest?.totalInterest || 0) - interestAlreadyPaid, 0);
  const grandTotal = (loan?.outstandingAmount || 0) + interestBalance;

  const itemColumns = [
    { title: t('itemDesc', 'Item'), dataIndex: 'itemDescription', render: v => translateDesc(v) },
    { title: t('purity', 'Purity'), dataIndex: 'purity' },
    { title: t('netGoldG', 'Net Wt'), dataIndex: 'netWeight', render: v => `${v}g` },
    { title: t('itemCondition', 'Condition'), render: () => t('good', 'Good — No Damage') },
    { title: t('status', 'Status'), render: () => <Tag color="green">✓ {t('released', 'Returned')}</Tag> },
  ];

  return (
    <Form form={form} layout="vertical" onFinish={onRelease} initialValues={{ releaseDate: dayjs() }}>

      {/* ── GIRVI DROPDOWN SEARCH ────────────────────────────────────── */}
      <Card size="small" style={{ marginBottom: 10 }}>
        <SectionTitle>{t('secReleaseSearch', 'SELECT GIRVI FOR RELEASE')}</SectionTitle>
        <Row gutter={8} align="middle">
          <Col xs={24} sm={12}>
            <Form.Item label={t('girviNoCustomerName', 'Girvi No / Customer Name')} style={{ marginBottom: 0 }}>
              <Select
                showSearch
                placeholder={t('searchHelp', 'Type girvi no or customer name...')}
                loading={loansLoading}
                filterOption={(input, option) => {
                  const loan = activeLoans.find(l => l.id === option.value);
                  if (!loan) return false;
                  const q = input.toLowerCase();
                  return (
                    (loan.loanNumber || '').toLowerCase().includes(q) ||
                    (loan.customerName || '').toLowerCase().includes(q) ||
                    (loan.customerMobile || '').includes(q)
                  );
                }}
                onSelect={handleLoanSelect}
                allowClear
                onClear={() => { setLoan(null); setInterest(null); }}
                notFoundContent={t('noRecords', 'No active loans found')}
              >
                {activeLoans.map(l => {
                  const cust = customerLookup[l.customerMobile];
                  const name = cust ? getCustomerName(cust) : (lf(l, 'customerName') || l.customerName || '-');
                  const statusLabel = l.status === 'ACTIVE' ? t('active') : (l.status === 'OVERDUE' ? t('overdue') : l.status);
                  return (
                    <Option key={l.id} value={l.id}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>
                          <b style={{ color: gold }}>{l.loanNumber}</b>
                          {' — '}{name}
                        </span>
                        <span style={{ fontSize: 11, color: '#888' }}>
                          {l.customerMobile} &nbsp;
                          <Tag color={STATUS_COLOR[l.status] || 'blue'} style={{ fontSize: 10 }}>
                            {statusLabel}
                          </Tag>
                          &nbsp;₹{Number(l.outstandingAmount || 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </Option>
                  );
                })}
              </Select>
            </Form.Item>
          </Col>
          <Col xs={24} sm={4} md={2} style={{ paddingTop: 22 }}>
            <Button icon={<ReloadOutlined />} onClick={loadActiveLoans} loading={loansLoading}
              style={{ borderColor: gold, color: gold }} title={t('refresh', 'Refresh list')} />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="releaseDate" label={t('release', 'Release') + " " + t('date', 'Date')} rules={[{ required: true }]} style={{ marginBottom: 0 }}>
              <DatePicker style={{ width: '100%' }} defaultValue={dayjs()} format="DD/MM/YYYY" />
            </Form.Item>
          </Col>
        </Row>
      </Card>

      {loading && <Alert message="Loading loan details..." type="info" showIcon style={{ marginBottom: 10 }} />}

      {loan && (
        <>
          {/* LOAN SUMMARY */}
          <Card size="small" style={{ marginBottom: 10, background: '#fdf3e7', borderColor: '#f0c060' }}>
            <SectionTitle>{t('secExistingLoan', 'LOAN DETAILS')}</SectionTitle>
            <Descriptions size="small" column={3} bordered>
              <Descriptions.Item label={t('customer2', 'Customer')}>
                {customerLookup[loan.customerMobile] ? getCustomerName(customerLookup[loan.customerMobile]) : (lf(loan, 'customerName') || loan.customerName)}
              </Descriptions.Item>
              <Descriptions.Item label={t('mobile', 'Mobile')}>{loan.customerMobile}</Descriptions.Item>
              <Descriptions.Item label={t('status', 'Status')}>
                <Tag color={STATUS_COLOR[loan.status]}>{loan.status === 'ACTIVE' ? t('active', 'Active') : (loan.status === 'OVERDUE' ? t('overdue', 'Overdue') : loan.status)}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label={t('girviNo', 'Girvi No')}>{loan.loanNumber}</Descriptions.Item>
              <Descriptions.Item label={t('date', 'Loan Date')}>
                {loan.loanDate ? dayjs(loan.loanDate).format('DD/MM/YYYY') : '—'}
              </Descriptions.Item>
              <Descriptions.Item label={t('dueDate2', 'Due Date')}>
                {loan.dueDate ? dayjs(loan.dueDate).format('DD/MM/YYYY') : '—'}
              </Descriptions.Item>
            </Descriptions>
          </Card>

          {/* SETTLEMENT CALCULATION */}
          <Card size="small" style={{ marginBottom: 10 }}>
            <SectionTitle>{t('secSettlement', 'LOAN SETTLEMENT')}</SectionTitle>
            <Row gutter={16} style={{ marginBottom: 12 }}>
              <Col xs={24} sm={12} md={6}>
                <Statistic title={t('principalAmt', 'Original Principal')} value={loan.loanAmount || 0}
                  prefix="₹" precision={0} valueStyle={{ fontSize: 16 }} />
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Statistic title={t('interestAmt', 'Total Interest Due')} value={interest?.totalInterest || 0}
                  prefix="₹" precision={2} valueStyle={{ fontSize: 16, color: '#cf1322' }} />
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Statistic title={t('interestAlreadyPaid', 'Interest Already Paid')} value={interestAlreadyPaid}
                  prefix="₹" precision={2} valueStyle={{ fontSize: 16, color: '#52c41a' }} />
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Statistic title={t('grandTotalPayable', 'Grand Total Payable')} value={grandTotal}
                  prefix="₹" precision={2} valueStyle={{ fontSize: 18, color: gold, fontWeight: 700 }} />
              </Col>
            </Row>
            {loan.dueDate && dayjs().isAfter(dayjs(loan.dueDate)) && (
              <Alert type="error" showIcon
                message={(t('overdue', 'Overdue') || 'Overdue') + ": " + dayjs().diff(dayjs(loan.dueDate), 'day') + " " + (t('days', 'days') || 'days') + " — Penalty applicable!"}
                style={{ marginBottom: 8 }} />
            )}
          </Card>

          {/* PAYMENT COLLECTION */}
          <Card size="small" style={{ marginBottom: 10 }}>
            <SectionTitle>{t('secPaymentCollection', 'PAYMENT COLLECTION')}</SectionTitle>
            <Row gutter={8}>
              <Col xs={24} sm={12} md={6}>
                <Form.Item name="lateFee" label={t('lateFee', 'Penalty / Dand (Late Fee)')} initialValue={0} style={{ marginBottom: 6 }}>
                  <InputNumber min={0} style={{ width: '100%' }} onChange={(val) => {
                    form.setFieldsValue({ amountReceived: Math.ceil(grandTotal + (val || 0)) });
                  }} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Form.Item name="amountReceived" label={t('received', 'Amount Received')} rules={[{ required: true }, { validator: (_, value) => { const maxVal = grandTotal + (form.getFieldValue('lateFee') || 0); if (value > maxVal) return Promise.reject(new Error('रक्कम एकूण देय रकमेपेक्षा (₹' + Math.ceil(maxVal) + ') जास्त असू शकत नाही.')); return Promise.resolve(); } }]} style={{ marginBottom: 6 }}>
                  <InputNumber min={0} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Form.Item name="paymentMode" label={t('paymentMode', 'Payment Mode')} rules={[{ required: true }]} style={{ marginBottom: 6 }}>
                  <Select>
                    <Option value="CASH">{t('cash', 'Cash')}</Option>
                    <Option value="UPI">{t('upi')}</Option>
                    <Option value="CARD">{t('card', 'Card')}</Option>
                    <Option value="CHEQUE">{t('optCheque', 'Cheque')}</Option>
                    <Option value="RTGS">{t('rtgsNeft')}</Option>
                  </Select>
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Form.Item name="transactionRef" label={t('bankRef', 'Transaction Ref No')} style={{ marginBottom: 6 }}>
                  <Input placeholder={t('bankRef', 'If bank payment')} />
                </Form.Item>
              </Col>
            </Row>
          </Card>

          {/* JEWELLERY RETURN */}
          {loan.pledgedItems?.length > 0 && (
            <Card size="small" style={{ marginBottom: 10 }}>
              <SectionTitle>{t('secJewelleryReturn', 'JEWELLERY RETURN')}</SectionTitle>
              <Table scroll={{ x: true }} dataSource={loan.pledgedItems} columns={itemColumns}
                rowKey={(_, i) => i} size="small" pagination={false} />
            </Card>
          )}

          {/* RELEASE CONFIRMATION */}
          <Card size="small" style={{ marginBottom: 10 }}>
            <SectionTitle>{t('secReleaseConfirm', 'RELEASE CONFIRMATION')}</SectionTitle>
            <Row gutter={8}>
              <Col xs={24} sm={12} md={6}>
                <Form.Item name="releasedBy" label={t('jewelleryHandedBy', 'Jewellery Handed By')} style={{ marginBottom: 6 }}>
                  <Input placeholder={t('staffName', 'Staff name')} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Form.Item name="customerSignature" label={t('customerSignature', 'Customer Signature')}
                  rules={[{ required: true }]} style={{ marginBottom: 6 }}>
                  <Select>
                    <Option value="YES">{t('obtained', 'Signature Obtained')}</Option>
                    <Option value="DIGITAL">{t('digital', 'Digital Signature')}</Option>
                  </Select>
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Form.Item name="tokenCollected" label={t('tokenCollected', 'Token Collected')} style={{ marginBottom: 6 }}>
                  <Select defaultValue="YES">
                    <Option value="YES">{t('yes', 'Yes')}</Option>
                    <Option value="NO">{t('no', 'No')}</Option>
                  </Select>
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Form.Item name="remarks" label={t('remarks', 'Remarks')} style={{ marginBottom: 6 }}>
                  <Input />
                </Form.Item>
              </Col>
            </Row>
          </Card>

          <Space>
            <Button type="primary" danger htmlType="submit" loading={releasing} icon={<UnlockOutlined />}>
              🔓 {t('releaseAndCloseGirvi', 'Release & Close Girvi')}
            </Button>
            <Button icon={<PrinterOutlined />} onClick={() => releasedLoan && handlePrint()}
              disabled={!releasedLoan}>
              {t('printReleaseReceipt', 'Print Release Receipt')}
            </Button>
            <Button icon={<CheckCircleOutlined />}>{t('printNoc', 'Print NOC')}</Button>
          </Space>
        </>
      )}

      {/* PRINT AREA — offscreen for react-to-print v2 */}
      <div style={{ position: 'absolute', top: '-9999px', left: '-9999px', width: '210mm', background: '#fff' }}>
        <GirviPrint ref={printRef} loan={releasedLoan} type="RELEASE" />
      </div>
    </Form>
  );
}
