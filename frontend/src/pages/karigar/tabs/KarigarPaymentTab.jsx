import { useTranslation } from 'react-i18next';
// src/pages/karigar/tabs/KarigarPaymentTab.jsx
import React, { useState, useEffect } from 'react';
import {
  Card, Form, Input, InputNumber, Select, DatePicker, Button,
  Table, Row, Col, message, Tag, Typography, Space, Statistic,
} from 'antd';
import { WalletOutlined } from '@ant-design/icons';
import { karigarModuleApi } from '../../../services/api';
import dayjs from 'dayjs';

const { Option } = Select;
const { Text } = Typography;
const GOLD = '#BA7517';

const SectionTitle = ({ children }) => (
  <div style={{ fontSize: 10, fontWeight: 600, color: '#888', textTransform: 'uppercase',
    letterSpacing: '0.05em', borderBottom: '0.5px solid #eee', paddingBottom: 4, margin: '14px 0 8px' }}>
    {children}
  </div>
);

const MODE_COLOR = { CASH: 'green', NEFT: 'blue', UPI: 'purple', CHEQUE: 'orange', ADVANCE: 'cyan' };

export default function KarigarPaymentTab() {
  const { t } = useTranslation();

  const [payments,  setPayments]  = useState([]);
  const [receipts,  setReceipts]  = useState([]);  // Job Receipts with pending payment
  const [karigars,  setKarigars]  = useState([]);
  const [loading,   setLoading]   = useState(false);
  const [submitting,setSubmitting]= useState(false);
  const [form] = Form.useForm();

  const load = async () => {
    setLoading(true);
    try {
      const [pR, rR, kR] = await Promise.all([
        karigarModuleApi.getPayments(),
        karigarModuleApi.getReceipts({ unpaid: 'true' }),
        karigarModuleApi.getMasters({ status: 'ACTIVE' }),
      ]);
      setPayments(Array.isArray(pR.data) ? pR.data : (pR.data?.content || []));
      setReceipts(Array.isArray(rR.data) ? rR.data : (rR.data?.content || []));
      setKarigars(Array.isArray(kR.data) ? kR.data : (kR.data?.content || []));
    } catch { message.error('Load failed'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  // Auto-fill from selected Receipt
  const onReceiptSelect = (receiptNo) => {
    const rec = receipts.find(r => r.receiptNo === receiptNo);
    if (rec) {
      form.setFieldsValue({
        karigarId:           rec.karigarId,
        karigarName:         rec.karigarName,
        jobIssueNo:          rec.jobIssueNo,
        goldReceivedGross:   rec.goldReceivedGross,
        labourAmountRs:      rec.netLabourPayableRs,
        penaltyRs:           rec.penaltyRs || 0,
        netPayableRs:        Math.max(0, (rec.netLabourPayableRs || 0) - (rec.penaltyRs || 0)),
      });
    }
  };

  // Auto-calc net payable
  const calcNet = () => {
    const labour  = form.getFieldValue('labourAmountRs') || 0;
    const penalty = form.getFieldValue('penaltyRs') || 0;
    const advance = form.getFieldValue('advanceDeductRs') || 0;
    form.setFieldValue('netPayableRs', Math.max(0, labour - penalty - advance));
  };

  const onFinish = async (values) => {
    setSubmitting(true);
    try {
      await karigarModuleApi.createPayment({
        ...values,
        paymentDate: values.paymentDate?.format('YYYY-MM-DD') || dayjs().format('YYYY-MM-DD'),
      });
      message.success('✅ Payment done! Karigar account updated.');
      form.resetFields(); load();
    } catch (e) { message.error(e.response?.data?.message || 'Error'); }
    finally { setSubmitting(false); }
  };

  // Summary stats
  const totalPaidThisMonth = payments
    .filter(p => dayjs(p.paymentDate).isSame(dayjs(), 'month'))
    .reduce((a, p) => a + (p.netPayableRs || 0), 0);
  const totalPending = receipts.reduce((a, r) => a + ((r.netLabourPayableRs || 0) - (r.penaltyRs || 0)), 0);

  // ── Table Columns — सगळे important ──────────────────────────────────────
  const columns = [
    { title: 'Payment No',   dataIndex: 'paymentNo',          key: 'pno',  width: 110 },
    { title: 'Date',         dataIndex: 'paymentDate',         key: 'date', width: 100,
      render: v => v ? dayjs(v).format('DD/MM/YYYY') : '—' },
    { title: 'Karigar',      dataIndex: 'karigarName',         key: 'kar' },
    { title: 'Receipt Ref',  dataIndex: 'receiptNo',           key: 'ref',  width: 110,
      render: v => <Text style={{ fontSize: 11 }}>{v || '—'}</Text> },
    { title: 'Job No',       dataIndex: 'jobIssueNo',          key: 'jno',  width: 110 },
    { title: 'Gold Rcvd (g)',dataIndex: 'goldReceivedGross',   key: 'wt',   width: 100, align: 'right',
      render: v => v ? <Text style={{ color: GOLD }}>{Number(v).toFixed(3)}g</Text> : '—' },
    { title: 'Labour ₹',     dataIndex: 'labourAmountRs',      key: 'lab',  width: 100, align: 'right',
      render: v => v ? `₹${Number(v).toLocaleString('en-IN')}` : '—' },
    { title: 'Penalty ₹',    dataIndex: 'penaltyRs',           key: 'pen',  width: 90, align: 'right',
      render: v => v && v > 0 ? <Text style={{ color: '#c62828' }}>-₹{Number(v).toLocaleString('en-IN')}</Text> : '—' },
    { title: 'Advance ₹',    dataIndex: 'advanceDeductRs',     key: 'adv',  width: 90, align: 'right',
      render: v => v && v > 0 ? <Text style={{ color: '#E65100' }}>-₹{Number(v).toLocaleString('en-IN')}</Text> : '—' },
    { title: 'Net Paid ₹',   dataIndex: 'netPayableRs',        key: 'net',  width: 110, align: 'right',
      render: v => <Text strong style={{ color: GOLD, fontSize: 13 }}>₹{Number(v || 0).toLocaleString('en-IN')}</Text> },
    { title: 'Mode',          dataIndex: 'paymentMode',         key: 'mode', width: 80,
      render: v => <Tag color={MODE_COLOR[v] || 'default'}>{v || '—'}</Tag> },
    { title: 'Bank/UPI Ref', key: 'ref2', width: 130,
      render: (_, r) => <Text style={{ fontSize: 11 }}>{r.bankUtr || r.upiRef || r.chequeNo || '—'}</Text> },
    { title: 'Remarks',      dataIndex: 'remarks', key: 'rem',
      render: v => <Text type="secondary" style={{ fontSize: 11 }}>{v || '—'}</Text> },
  ];

  return (
    <div>
      {/* Summary */}
      <Row gutter={12} style={{ marginBottom: 12 }}>
        <Col xs={24} sm={12} md={8}>
          <Card size="small" style={{ borderTop: `3px solid ${GOLD}`, borderRadius: 8 }}>
            <Statistic title="This Month Paid" value={totalPaidThisMonth}
              prefix="₹" valueStyle={{ color: GOLD, fontSize: 20 }} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Card size="small" style={{ borderTop: '3px solid #c62828', borderRadius: 8 }}>
            <Statistic title="Pending Payments" value={totalPending}
              prefix="₹" valueStyle={{ color: '#c62828', fontSize: 20 }} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Card size="small" style={{ borderTop: '3px solid #1565c0', borderRadius: 8 }}>
            <Statistic title="Unpaid Jobs" value={receipts.length}
              suffix="jobs" valueStyle={{ color: '#1565c0', fontSize: 20 }} />
          </Card>
        </Col>
      </Row>

      <Card title={<><WalletOutlined style={{ color: GOLD }} /> Make Payment</>}
        size="small" style={{ marginBottom: 14 }}>
        <Form form={form} onFinish={onFinish} layout="vertical" size="small">

          <SectionTitle>📋 Job Select करा (Receipt मधून)</SectionTitle>
          <Row gutter={8}>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="receiptNo" label="Receipt No (Job Select करा)">
                <Select showSearch placeholder="Receipt select करा — amount auto-fill"
                  onChange={onReceiptSelect} allowClear>
                  {receipts.map(r => (
                    <Option key={r.receiptNo} value={r.receiptNo}>
                      {r.receiptNo} — {r.karigarName} — ₹{Number(r.netLabourPayableRs || 0).toLocaleString('en-IN')}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="karigarName" label="Karigar">
                <Select showSearch placeholder="किंवा Karigar directly select करा" allowClear
                  onChange={(_, opt) => form.setFieldValue('karigarId', opt?.key)}>
                  {karigars.map(k => (
                    <Option key={k.karigarId} value={k.fullName}>{k.fullName}</Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="jobIssueNo" label="Job No">
                <Input placeholder="JOB-2025-034" />
              </Form.Item>
            </Col>
          </Row>

          <SectionTitle>💰 Payment Calculation</SectionTitle>
          <Row gutter={8}>
            <Col xs={12} sm={8} md={5}>
              <Form.Item name="goldReceivedGross" label="Gold Received (g)">
                <InputNumber min={0} precision={3} style={{ width: '100%' }} disabled />
              </Form.Item>
            </Col>
            <Col xs={12} sm={8} md={5}>
              <Form.Item name="labourAmountRs" label="Labour Amount ₹" rules={[{ required: true }]}>
                <InputNumber min={0} style={{ width: '100%' }} onChange={calcNet} />
              </Form.Item>
            </Col>
            <Col xs={12} sm={8} md={5}>
              <Form.Item name="penaltyRs" label="Penalty Deduction ₹" initialValue={0}>
                <InputNumber min={0} style={{ width: '100%' }} onChange={calcNet} />
              </Form.Item>
            </Col>
            <Col xs={12} sm={8} md={5}>
              <Form.Item name="advanceDeductRs" label="Advance Deduction ₹" initialValue={0}>
                <InputNumber min={0} style={{ width: '100%' }} onChange={calcNet} />
              </Form.Item>
            </Col>
            <Col xs={12} sm={6} md={4}>
              {/* BUG FIX: readOnly काढलेला — user ला manually override करता येतो (negotiated amount साठी) */}
              <Form.Item name="netPayableRs" label="Net Payable ₹" rules={[{ required: true }]}
                tooltip="Auto-calculated. Negotiated amount साठी manually बदलता येतो.">
                <InputNumber min={0} style={{ width: '100%', fontWeight: 700, color: GOLD }} />
              </Form.Item>
            </Col>
          </Row>

          <SectionTitle>🏦 Payment Mode</SectionTitle>
          <Row gutter={8}>
            <Col xs={12} sm={8} md={5}>
              <Form.Item name="paymentMode" label="Payment Mode" rules={[{ required: true }]}>
                <Select>
                  <Option value="CASH">{t('cashIcon')}</Option>
                  <Option value="NEFT">{t('neft')}</Option>
                  <Option value="UPI">{t('upi')}</Option>
                  <Option value="CHEQUE">{t('cheque')}</Option>
                  <Option value="ADVANCE">{t('advancePayment')}</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col xs={12} sm={8} md={5}>
              <Form.Item name="bankUtr" label="UTR / UPI Ref / Cheque No">
                <Input placeholder="SBIN20250601001" />
              </Form.Item>
            </Col>
            <Col xs={12} sm={8} md={5}>
              <Form.Item name="bankName" label="Bank">
                <Input placeholder="SBI" />
              </Form.Item>
            </Col>
            <Col xs={12} sm={8} md={5}>
              <Form.Item name="paymentDate" label="Payment Date" initialValue={dayjs()}>
                <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col xs={12} sm={6} md={4}>
              <Form.Item name="remarks" label="Remarks">
                <Input placeholder="Notes" />
              </Form.Item>
            </Col>
          </Row>

          <Button type="primary" htmlType="submit" loading={submitting}
            icon={<WalletOutlined />}
            style={{ background: GOLD, borderColor: GOLD }}>
            Pay Karigar ✅
          </Button>
        </Form>
      </Card>

      <Card title="Payment History" size="small">
        <Table dataSource={payments} columns={columns} rowKey="id"
          loading={loading} size="small" scroll={{ x: 1400 }}
          pagination={{ pageSize: 10, showTotal: t => `${t} payments` }} />
      </Card>
    </div>
  );
}
