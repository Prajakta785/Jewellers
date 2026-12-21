// 8.5 Expense Entry
import React, { useState, useEffect } from 'react';
import {
  Card, Table, Button, Modal, Form, Input, InputNumber, Select, DatePicker,
  Tag, message, Typography, Row, Col, Space, Alert, Statistic, Progress, Switch
} from 'antd';
import { PlusOutlined, MoneyCollectOutlined } from '@ant-design/icons';
import { accountsApi } from '../../../services/api';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';

const { Title, Text } = Typography;
const { Option } = Select;

const CATEGORIES = ['Rent','Electricity','Salary','Transport','Advertisement',
  'Stationery','Repairs','Bank Charges','Telephone','Water','Miscellaneous'];
const PAYMENT_MODES = ['Cash','UPI','Bank Transfer','Cheque','NEFT/IMPS'];

const BUDGET = {
  Rent: 45000, Salary: 180000, Electricity: 10000, Advertisement: 20000,
  Transport: 10000, Stationery: 3000, 'Bank Charges': 2000,
  Repairs: 5000, Miscellaneous: 5000,
};

export default function ExpenseEntryTab() {
  const { t } = useTranslation();
  const [expenses, setExpenses]     = useState([]);
  const [summary, setSummary]       = useState(null);
  const [modal, setModal]           = useState(false);
  const [loading, setLoading]       = useState(false);
  const [gstApplicable, setGstApplicable] = useState(false);
  const [dateRange] = useState([dayjs().startOf('month'), dayjs()]);
  const [form] = Form.useForm();

  const load = async () => {
    setLoading(true);
    try {
      const from = dateRange[0].format('YYYY-MM-DD');
      const to   = dateRange[1].format('YYYY-MM-DD');
      const [expRes, sumRes] = await Promise.all([
        accountsApi.getExpenses({ from, to }),
        accountsApi.getExpenseSummary({ from, to }),
      ]);
      setExpenses(expRes.data || []);
      setSummary(sumRes.data);
    } catch { setExpenses([]); } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const handleSave = async (values) => {
    try {
      const amount = values.amount || 0;
      const gstAmt = gstApplicable && values.gstPercent ? amount * values.gstPercent / 100 : 0;
      await accountsApi.create({
        entryType: 'EXPENSE',
        entryDate: values.expenseDate?.format('YYYY-MM-DD') || dayjs().format('YYYY-MM-DD'),
        accountHead: values.category,
        expenseCategory: values.category,
        subHead: values.subCategory,
        narration: values.narration,
        amount, gstPercent: values.gstPercent, gstAmount: gstAmt,
        totalAmount: amount + gstAmt,
        paidTo: values.paidTo,
        paymentMode: values.paymentMode,
        bankRefNo: values.transactionRef,
        chequeNumber: values.billNo,
        itcClaimable: values.itcClaimable,
        approvedBy: values.approvedBy,
        recurring: values.recurring,
        drCr: 'CREDIT',
      });
      message.success(t('successExpenseSaved'));
      setModal(false); form.resetFields(); setGstApplicable(false);
      load();
    } catch { message.error(t('errSaveExpense')); }
  };

  const cols = [
    { title: t('expNo'), dataIndex: 'voucherNumber', key: 'v', width: 100, render: v => <Text code>{v}</Text> },
    { title: t('date'), dataIndex: 'entryDate', key: 'd', width: 90, render: v => dayjs(v).format('DD/MM/YY') },
    { title: t('category'), dataIndex: 'expenseCategory', key: 'cat',
      render: v => <Tag color="orange">{v || '—'}</Tag> },
    { title: t('paidTo'), dataIndex: 'paidTo', key: 'p' },
    { title: t('mode'), dataIndex: 'paymentMode', key: 'm',
      render: v => <Tag>{v || '—'}</Tag> },
    { title: t('amountRs'), dataIndex: 'amount', key: 'a', align: 'right',
      render: v => <Text strong>₹{Number(v || 0).toLocaleString('en-IN')}</Text> },
    { title: t('gstRs'), dataIndex: 'gstAmount', key: 'g', align: 'right',
      render: v => v ? `₹${Number(v).toLocaleString('en-IN')}` : '—' },
    { title: t('totalRs'), dataIndex: 'totalAmount', key: 'tot', align: 'right',
      render: v => <Text strong style={{ color: '#c62828' }}>₹{Number(v || 0).toLocaleString('en-IN')}</Text> },
    { title: t('itc'), dataIndex: 'itcClaimable', key: 'itc',
      render: v => v ? <Tag color="green">{t('tagItc')}</Tag> : '—' },
    { title: t('narration'), dataIndex: 'narration', key: 'n', ellipsis: true },
  ];

  const catData = summary?.byCategory || {};

  return (
    <div>
      <Row justify="space-between" align="middle" style={{ marginBottom: 12 }}>
        <Space>
          <MoneyCollectOutlined style={{ color: '#1565C0', fontSize: 18 }} />
          <Title level={5} style={{ margin: 0 }}>8.5 — Expense Entry</Title>
        </Space>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setModal(true)}
         >{t('newExpense')}</Button>
      </Row>

      <Alert message={t('alertExpense')} type="info" showIcon style={{ marginBottom: 12 }} />

      {/* Summary Cards */}
      <Row gutter={[12, 12]} style={{ marginBottom: 14 }}>
        <Col xs={24} sm={6}>
          <Card size="small" style={{ borderRadius: 8, background: '#fff3e0' }}>
            <Statistic title={t('totalExpensesMonth')} value={summary?.total || 0}
              valueStyle={{ color: '#e65100', fontSize: 18 }}
              formatter={v => `₹${Number(v).toLocaleString('en-IN')}`} />
          </Card>
        </Col>
        <Col xs={24} sm={6}>
          <Card size="small" style={{ borderRadius: 8 }}>
            <Statistic title={t('totalEntries')} value={summary?.count || 0}
              valueStyle={{ color: '#1565C0', fontSize: 18 }} />
          </Card>
        </Col>
        <Col xs={24} sm={6}>
          <Card size="small" style={{ borderRadius: 8, background: '#e8f5e9' }}>
            <Statistic title={t('largestCategory')} value={
              Object.entries(catData).sort((a,b) => b[1]-a[1])[0]?.[0] || '—'}
              valueStyle={{ fontSize: 16 }} />
          </Card>
        </Col>
      </Row>

      {/* Category Breakdown */}
      {Object.keys(catData).length > 0 && (
        <Card title={t('categoryWiseExpenses')} size="small" style={{ borderRadius: 8, marginBottom: 14 }}>
          <Row gutter={[12, 8]}>
            {Object.entries(catData).map(([cat, amt]) => {
              const budget = BUDGET[cat] || 0;
              const pct = budget ? Math.min(100, Math.round(amt / budget * 100)) : 0;
              const over = budget && amt > budget;
              return (
                <Col xs={24} sm={12} md={8} key={cat}>
                  <div style={{ marginBottom: 4 }}>
                    <Row justify="space-between">
                      <Text>{cat}</Text>
                      <Text strong style={{ color: over ? '#c62828' : '#2e7d32' }}>
                        ₹{Number(amt).toLocaleString('en-IN')}
                      </Text>
                    </Row>
                    {budget > 0 && (
                      <Progress percent={pct} strokeColor={over ? '#c62828' : '#1565C0'}
                        size="small" format={() => over ? 'Over!' : `${pct}%`} />
                    )}
                  </div>
                </Col>
              );
            })}
          </Row>
        </Card>
      )}

      {/* Table */}
      <Card title={`Expenses This Month (${expenses.length})`} style={{ borderRadius: 8 }}>
        <Table dataSource={expenses} columns={cols} rowKey="id" scroll={{ x: true }} loading={loading} size="small" pagination={{ pageSize: 15 }} />
      </Card>

      {/* New Expense Modal */}
      <Modal title={t('addExpenseEntry')} open={modal} onCancel={() => { setModal(false); form.resetFields(); setGstApplicable(false); }}
        footer={null} width={680}>
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <Row gutter={12}>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="expenseDate" label={t('date')} initialValue={dayjs()}>
                <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="category" label={t('category')} rules={[{ required: true }]}>
                <Select placeholder={t('selectCategory2')}>
                  {CATEGORIES.map(c => <Option key={c} value={c}>{c}</Option>)}
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="recurring" label={t('recurring')} valuePropName="checked">
                <Switch checkedChildren="Monthly" unCheckedChildren="One-time" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item name="paidTo" label={t('paidTo')} rules={[{ required: true }]}>
                <Input placeholder={t('phVendor')} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="paymentMode" label={t('paymentMode')} rules={[{ required: true }]}>
                <Select placeholder={t('selectMode2')}>
                  {PAYMENT_MODES.map(m => <Option key={m} value={m}>{m}</Option>)}
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="amount" label={t('amount')} rules={[{ required: true }]}>
                <InputNumber min={0} precision={2} style={{ width: '100%' }} size="large" />
              </Form.Item>
            </Col>
            <Col xs={12} sm={6} md={4}>
              <Form.Item label={t('gstQuestion')}>
                <Switch checked={gstApplicable} onChange={setGstApplicable} />
              </Form.Item>
            </Col>
            {gstApplicable && (
              <>
                <Col xs={12} sm={8} md={6}>
                  <Form.Item name="gstPercent" label={t('gstPercent')}>
                    <Select>
                      {[5,12,18,28].map(r => <Option key={r} value={r}>{r}%</Option>)}
                    </Select>
                  </Form.Item>
                </Col>
                <Col xs={12} sm={8} md={6}>
                  <Form.Item label={t('itcClaimable')} name="itcClaimable" valuePropName="checked">
                    <Switch checkedChildren="Yes" unCheckedChildren="No" />
                  </Form.Item>
                </Col>
              </>
            )}
          </Row>
          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item name="transactionRef" label={t('transactionRefCheque')}>
                <Input placeholder={t('phBankRef')} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="billNo" label={t('billNo2')}>
                <Input placeholder={t('phVendorBillNo')} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col xs={24} sm={16}>
              <Form.Item name="narration" label={t('narration')} rules={[{ required: true }]}>
                <Input.TextArea rows={2} placeholder={t('phExpenseDesc')} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="approvedBy" label={t('approvedBy')}>
                <Input placeholder={t('phManagerOwner')} />
              </Form.Item>
            </Col>
          </Row>
          <Button type="primary" htmlType="submit" block>
            {t('saveExpense2')}
          </Button>
        </Form>
      </Modal>
    </div>
  );
}
