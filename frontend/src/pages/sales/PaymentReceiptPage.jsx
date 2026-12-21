// src/pages/sales/PaymentReceiptPage.jsx — Connected to backend
import React, { useState, useEffect } from 'react';
import {
  Row, Col, Card, Form, Input, Select, InputNumber,
  Button, Table, Tag, Space, message, Modal, Divider, Typography, DatePicker, Spin, Empty,
} from 'antd';
import {
  PlusOutlined, PrinterOutlined, SaveOutlined, WalletOutlined,
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { paymentApi, crmApi } from '../../services/api';
import dayjs from 'dayjs';

const { Title, Text } = Typography;
const { Option } = Select;
const GOLD = '#B8860B';
const GOLD_BG = '#fffbf0';

export default function PaymentReceiptPage() {
  const { t } = useTranslation();
  const [form] = Form.useForm();
  const [modal, setModal] = useState(false);
  const [receipts, setReceipts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [custLoading, setCustLoading] = useState(false);

  const loadCustomers = async (q = '') => {
    setCustLoading(true);
    try {
      const res = await crmApi.searchCustomers(q);
      setCustomers(res.data?.content || res.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setCustLoading(false);
    }
  };

  useEffect(() => { loadCustomers(''); }, []);

  const fetchReceipts = async () => {
    setLoading(true);
    try {
      const res = await paymentApi.getAll();
      // Filter only RECEIPT type entries
      const data = (res.data || []).filter(e => e.entryType === 'RECEIPT' || e.type === 'RECEIPT' || e.accountHead === 'PAYMENT');
      setReceipts(data);
    } catch {
      setReceipts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReceipts();
    // Auto-open modal + pre-fill if redirected from BillingPage
    const params = new URLSearchParams(window.location.search);
    if (params.get('action') === 'receipt') {
      form.setFieldsValue({
        customerName: params.get('customer') || '',
        refInvoice:   params.get('invoiceNo') || '',
        amountReceived: parseFloat(params.get('amount') || '0'),
      });
      setModal(true);
      // Clean URL
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const columns = [
    { title: t('receiptNo'),    dataIndex: 'referenceNumber', key: 'rcpNo',     render: v => <Text strong style={{ color: GOLD }}>{v || '—'}</Text> },
    { title: t('customerName'), dataIndex: 'partyName',       key: 'customer' },
    { title: t('refInvoice'),   dataIndex: 'narration',       key: 'refInvoice' },
    { title: t('received'),     dataIndex: 'amount',          key: 'received',  render: v => <Text style={{ color: '#2e7d32' }}>₹{Number(v||0).toLocaleString('en-IN')}</Text> },
    { title: t('paymentMode'),  dataIndex: 'paymentMode',     key: 'mode' },
    { title: t('date'),         dataIndex: 'entryDate',       key: 'date',      render: v => v ? dayjs(v).format('DD/MM/YYYY') : '—' },
    {
      title: t('actions'), key: 'actions',
      render: () => (
        <Space>
          <Button size="small" icon={<PrinterOutlined />}>{t('print')}</Button>
        </Space>
      ),
    },
  ];

  const handleSave = async () => {
    try {
      const vals = await form.validateFields();
      setSaving(true);
      const payload = {
        entryType: 'RECEIPT',
        accountHead: 'PAYMENT',
        partyName: vals.customerName,
        mobile: vals.mobile,
        narration: vals.refInvoice || '',
        amount: vals.amountReceived,
        paymentMode: vals.paymentMode,
        remarks: vals.remarks,
        entryDate: vals.receiptDate ? vals.receiptDate.format('YYYY-MM-DD') : dayjs().format('YYYY-MM-DD'),
      };
      await paymentApi.create(payload);
      message.success(t('receiptSaved'));
      form.resetFields();
      setModal(false);
      fetchReceipts();
    } catch (err) {
      if (err.errorFields) message.error(t('fillRequired'));
      else message.error(t('error'));
    } finally {
      setSaving(false);
    }
  };

  const todayTotal = receipts
    .filter(r => r.entryDate && dayjs(r.entryDate).isSame(dayjs(), 'day'))
    .reduce((s, r) => s + Number(r.amount || 0), 0);

  return (
    <div>
      <div style={{ background: 'linear-gradient(135deg, #1b5e20, #388e3c)', borderRadius: 10, padding: '14px 20px', marginBottom: 16 }}>
        <Title level={4} style={{ color: '#fff', margin: 0 }}>
          <WalletOutlined style={{ marginRight: 8 }} />{t('paymentReceiptTitle')}
        </Title>
        <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }}>{t('collectOutstanding')}</Text>
      </div>

      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        {[
          { label: t('totalReceivedToday'), value: `₹${todayTotal.toLocaleString('en-IN')}`, color: '#2e7d32' },
          { label: t('totalReceipts'),       value: `${receipts.length}`,                      color: '#1b5e20' },
          { label: t('todayReceipts'),       value: `${receipts.filter(r => r.entryDate && dayjs(r.entryDate).isSame(dayjs(),'day')).length}`, color: GOLD },
        ].map((c, i) => (
          <Col xs={24} sm={8} key={i}>
            <Card size="small" style={{ background: GOLD_BG, border: `1px solid ${c.color}20` }}>
              <Text style={{ fontSize: 12, color: '#888', display: 'block' }}>{c.label}</Text>
              <Text strong style={{ fontSize: 22, color: c.color }}>{c.value}</Text>
            </Card>
          </Col>
        ))}
      </Row>

      <Card
        title={<Text strong>{t('paymentReceiptTitle')}</Text>}
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setModal(true)}
            style={{ background: GOLD, borderColor: GOLD }}>
            {t('newReceipt')}
          </Button>
        }
      >
        {loading ? <Spin /> : receipts.length === 0 ? (
          <Empty description={t('emptyNoReceipts')} />
        ) : (
          <Table dataSource={receipts} columns={columns} rowKey="id" scroll={{ x: true }} size="small" pagination={{ pageSize: 10 }} />
        )}
      </Card>

      <Modal
        open={modal}
        title={<Text strong><WalletOutlined style={{ color: '#2e7d32', marginRight: 8 }} />{t('newPaymentReceipt')}</Text>}
        onCancel={() => { setModal(false); form.resetFields(); }}
        footer={[
          <Button key="cancel" onClick={() => { setModal(false); form.resetFields(); }}>{t('cancel')}</Button>,
          <Button key="save" type="primary" icon={<SaveOutlined />} loading={saving} onClick={handleSave}
            style={{ background: GOLD, borderColor: GOLD }}>{t('save')}</Button>,
        ]}
        width={650}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 12 }}>
          <Divider orientation="left" style={{ fontSize: 12, color: '#888' }}>{t('customerDetails')}</Divider>
          <Row gutter={12}>
            <Col xs={24} sm={14}>
              <Form.Item name="customerSelect" label={
                <span>
                  {t('selectCustomer') || "ग्राहक निवडा"}
                  <a href="/crm/customer" target="_blank" style={{ marginLeft: 16, fontSize: 12, color: '#B8860B', fontWeight: 600 }}>+ Add Customer</a>
                </span>
              }>
                <Select showSearch filterOption={false} loading={custLoading}
                  placeholder={t('searchCustPlaceholder') || "नाव किंवा मोबाईल टाइप करा..."}
                  onSearch={loadCustomers}
                  onChange={(val, opt) => {
                    form.setFieldsValue({
                      customerName: opt.cname,
                      mobile: opt.cmobile
                    });
                  }}
                  notFoundContent={custLoading ? 'Loading...' : t('noCustomerFound') || 'ग्राहक सापडला नाही'}>
                  {customers.map(c => {
                    const name = c.name || c.nameHindi || [c.firstName, c.middleName, c.lastName].filter(Boolean).join(' ') || '';
                    const labelText = c.mobile ? `${name} - ${c.mobile}` : name;
                    return (
                      <Option key={c.id} value={c.id} cname={name} cmobile={c.mobile || ''}>
                        <span style={{ fontWeight: 600 }}>{name}</span>
                        {c.mobile && <span style={{ color: '#B8860B', marginLeft: 8, fontSize: 12 }}>📱 {c.mobile}</span>}
                      </Option>
                    );
                  })}
                </Select>
              </Form.Item>
            </Col>
            <Col xs={12} sm={8} md={5}>
              <Form.Item name="customerName" label={t('customerName')} rules={[{ required: true }]}>
                <Input placeholder={t('customerName2')} />
              </Form.Item>
            </Col>
            <Col xs={12} sm={8} md={5}>
              <Form.Item name="mobile" label={t('mobile')}>
                <Input placeholder={t('mobile10Digit')} maxLength={10} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="refInvoice" label={t('referenceInvoice')}>
                <Input placeholder={t('phInvOrd')} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="receiptDate" label={t('date')} initialValue={dayjs()}>
                <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
              </Form.Item>
            </Col>
          </Row>

          <Divider orientation="left" style={{ fontSize: 12, color: '#888' }}>{t('paymentDetails')}</Divider>
          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item name="outstandingAmt" label={t('outstandingAmtRs')}>
                <InputNumber style={{ width: '100%' }} prefix="₹" min={0} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="amountReceived" label={t('received')} rules={[{ required: true }]}>
                <InputNumber style={{ width: '100%' }} prefix="₹" min={0} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="paymentMode" label={t('paymentMode')} rules={[{ required: true }]}>
                <Select placeholder={t('selectMode2')}>
                  {['Cash','UPI','Card','NEFT','Cheque'].map(m => <Option key={m} value={m}>{m}</Option>)}
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="remarks" label={t('remarks')}>
                <Input placeholder={t('phOptionalNotes')} />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
}
