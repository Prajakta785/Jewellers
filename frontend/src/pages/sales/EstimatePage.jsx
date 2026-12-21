// src/pages/sales/EstimatePage.jsx — Connected to backend
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Row, Col, Card, Form, Input, Select, InputNumber,
  Button, Table, Tag, Space, message, Modal, Divider, Typography, DatePicker, Spin, Empty, Popconfirm, Switch
} from 'antd';
import {
  PlusOutlined, PrinterOutlined, SaveOutlined, FileDoneOutlined,
  CopyOutlined, CheckCircleOutlined, CloseCircleOutlined, MinusCircleOutlined
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useLocalizedField } from '../../hooks/useLocalizedField';
import { formatNumber, formatCurrency } from '../../utils/format';
import { useReactToPrint } from 'react-to-print';
import SalesInvoicePrint from '../../components/print/SalesInvoicePrint';
import { useRef } from 'react';
import { useSelector } from 'react-redux';
import { billingApi, crmApi, inventoryApi } from '../../services/api';
import dayjs from 'dayjs';

const { Title, Text } = Typography;
const { Option } = Select;
const GOLD = '#B8860B';
const GOLD_BG = '#fffbf0';

export default function EstimatePage() {
  const { t, i18n } = useTranslation();
  const lang = i18n?.language || 'en';
  const printRef = useRef();
  const [printData, setPrintData] = React.useState(null);
  const [printTrigger, setPrintTrigger] = React.useState(0);

  const handlePrint = useReactToPrint({
    content: () => printRef.current,
    documentTitle: printData ? `${printData.id}-Print` : 'Document',
  });

  React.useEffect(() => {
    if (printData && printTrigger > 0) {
      const t = setTimeout(() => handlePrint(), 150);
      return () => clearTimeout(t);
    }
  }, [printData, printTrigger]);

  const triggerPrint = (data) => {
    let printData = data;
    if (data.customerId) {
       const cust = customers.find(c => c.id === data.customerId);
       if (cust) printData = { ...data, customer: cust };
    }
    setPrintData(printData);
    setPrintTrigger(prev => prev + 1);
  };
  const navigate = useNavigate();
  const ratesObj = useSelector(s => s.rates) || {};
  const settingsObj = useSelector(s => s.settings?.data) || {};
  const [form] = Form.useForm();
  const formItems = Form.useWatch('items', form) || [];
  const applyGst = Form.useWatch('applyGst', form);

  const liveTotals = React.useMemo(() => {
    let subtotal = 0;
    formItems.forEach(it => {
      if (!it) return;
      const total = Number(it.estimatedTotal) || 0;
      subtotal += total;
    });
    const gst = applyGst ? subtotal * 0.03 : 0;
    const grandTotal = subtotal + gst;
    return { subtotal, gst, grandTotal };
  }, [formItems, applyGst]);

  const calculateItemTotal = (index) => {
    const items = form.getFieldValue('items') || [];
    const it = items[index];
    if (!it) return;
    const rate = Number(it.metalRate) || 0;
    const weight = Number(it.netWeight || it.grossWeight) || 0;
    const metalValue = rate * weight;
    
    // Auto-calculate making charges if it's not an inventory item and weight > 0
    let making = Number(it.makingCharges) || 0;
    const makingPerGram = (it.metalType === 'SILVER') ? settingsObj.defaultSilverMakingPerGram : settingsObj.defaultGoldMakingPerGram;
    // Auto-update if there's a default rate and no inventory ID
    if (makingPerGram && weight > 0 && !it.inventoryId) {
      making = weight * makingPerGram;
      items[index].makingCharges = making;
    }
    
    const qty = Number(it.quantity) || 1;
    const total = (metalValue + making) * qty;
    items[index].estimatedTotal = total;
    form.setFieldsValue({ items: [...items] });
  };

  const [modal, setModal] = useState(false);
  const [estimates, setEstimates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [custLoading, setCustLoading] = useState(false);
  const [inventoryItems, setInventoryItems] = useState([]);
  const [invLoading, setInvLoading] = useState(false);
  const goldRate = useSelector(s => s.rates.gold?.rate22K) || 0;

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

  const loadInventory = async (q = '') => {
    setInvLoading(true);
    try {
      const r = await inventoryApi.search({ search: q, status: 'IN_STOCK', size: 100 });
      setInventoryItems(r.data?.content || r.data || []);
    } catch { /* silent */ }
    finally { setInvLoading(false); }
  };

  const goldRateObj = useSelector(s => s.rates.gold) || {};
  const silverRateObj = useSelector(s => s.rates.silver) || {};

  const getMetalRate = (metal, purity) => {
    if (metal === 'SILVER' || purity?.includes('Silver') || purity?.includes('SILVER')) {
      if (purity === 'SILVER_999') return (silverRateObj?.silverRate999PerKg / 1000) || 90;
      if (purity === 'SILVER_925') return (silverRateObj?.silverRate925PerKg / 1000) || 85;
      if (purity === 'SILVER_800') return (silverRateObj?.silverRate800PerKg / 1000) || 80;
      if (purity === 'SILVER_750') return (silverRateObj?.silverRate750PerKg / 1000) || 75;
      if (purity === 'SILVER_700') return (silverRateObj?.silverRate700PerKg / 1000) || 70;
      if (purity === 'SILVER_650') return (silverRateObj?.silverRate650PerKg / 1000) || 65;
      return silverRateObj?.silverRatePerGram ? Number(silverRateObj.silverRatePerGram) : (silverRateObj?.silverRate999PerKg / 1000 || 90);
    }
    if (metal === 'PLATINUM') return 0;
    
    if (purity === '24K') return goldRateObj?.rate24K || 7500;
    if (purity === '22K') return goldRateObj?.rate22K || 7000;
    if (purity === '18K') return goldRateObj?.rate18K || 5800;
    if (purity === '14K') return goldRateObj?.rate14K || 4800;

    // Fallback using ratio if purity doesn't have a direct field
    const ratio = {
      '24K': 1.0909, '23K': 1.0454, '22K': 1.0000, '20K': 0.9090,
      '18K': 0.8181, '14K': 0.6363, '12K': 0.5454, '10K': 0.4545
    }[purity];
    
    const rate22K = goldRateObj?.rate22K || 7000;
    if (ratio) return parseFloat((rate22K * ratio).toFixed(2));
    
    return rate22K;
  };

  const getItemName = (t) => {
    let n = '';
    const lang = i18n.language;
    if (lang === 'mr' || lang === 'hi') {
      n = t.productNameHindi || t.productNameMarathi || t.descriptionHindi || t.productName || t.descriptionEnglish || '';
    } else {
      n = t.productNameEnglish || t.productName || t.descriptionEnglish || t.productNameHindi || '';
    }
    const code = t.itemCode || t.tagNumber || '';
    if (code && n) return `[${code}] ${n}`;
    return n || code;
  };

  useEffect(() => { 
    fetchEstimates(); 
    loadCustomers(''); 
    loadInventory('');
  }, []);

  const fetchEstimates = async () => {
    setLoading(true);
    try {
      const res = await billingApi.searchInvoices({ invoiceType: 'ESTIMATE' });
      setEstimates(res.data?.content || res.data || []);
    } catch {
      setEstimates([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchEstimates(); }, []);

  const handleCancelEstimate = async (id) => {
    try {
      await billingApi.cancelInvoice(id);
      message.success(t('cancelledSuccess', 'Cancelled successfully'));
      fetchEstimates();
    } catch {
      message.error(t('error'));
    }
  };

  const statusColor = { PENDING: 'orange', CONVERTED: 'green', EXPIRED: 'red', CANCELLED: 'default' };

  const columns = [
    { title: t('estimateNo'),    dataIndex: 'invoiceNumber', key: 'estNo',    render: v => <Text strong style={{ color: GOLD }}>{v || '—'}</Text> },
    { title: t('customerName'),  dataIndex: 'customerName',  key: 'customer' },
    { 
      title: t('itemDescription'), 
      key: 'item',     
      render: (_, r) => {
        if (r.items && r.items.length > 0) {
           const lang = i18n.language;
           const it = r.items[0];
           if (lang === 'mr' || lang === 'hi') return it.descriptionHindi || it.descriptionEnglish || r.remarks || '—';
           return it.descriptionEnglish || it.descriptionHindi || r.remarks || '—';
        }
        return r.remarks || '—';
      }
    },
    { title: t('amount'),        dataIndex: 'grandTotal',    key: 'amount',   render: v => `₹${formatNumber(Number(v||0), lang)}` },
    { title: t('date'),          dataIndex: 'invoiceDate',   key: 'date',     render: v => v ? dayjs(v).format('DD/MM/YYYY') : '—' },
    {
      title: t('status'), dataIndex: 'status', key: 'status',
      render: v => <Tag color={statusColor[v] || 'default'}>{v}</Tag>,
    },
    {
      title: t('actions'), key: 'actions',
      render: (_, r) => (
        <Space>
          <Button size="small" icon={<PrinterOutlined />} onClick={() => triggerPrint(r)}>{t('print')}</Button>
          {r.status === 'PENDING' && (
            <>
              <Button size="small" type="primary" icon={<CheckCircleOutlined />}
                style={{ background: GOLD, borderColor: GOLD }}
                onClick={() => {
                  navigate('/sales/billing', { state: { estimateToConvert: r } });
                }}>
                {t('convertToBill')}
              </Button>
              <Popconfirm title={t('cancelConfirm', 'Are you sure you want to cancel this?')} onConfirm={() => handleCancelEstimate(r.id)}>
                <Button size="small" danger icon={<CloseCircleOutlined />}>{t('cancel')}</Button>
              </Popconfirm>
            </>
          )}
        </Space>
      ),
    },
  ];

  const handleSave = async () => {
    try {
      const vals = await form.validateFields();
      setSaving(true);
      const subtotal = liveTotals.subtotal || 0;
      const gst = liveTotals.gst || 0;
      const grandTotal = liveTotals.grandTotal || 0;

      const payload = {
        invoiceType: 'ESTIMATE',
        applyGst: applyGst || false,
        customerId: vals.customerId,
        customerName: vals.customerName,
        customerMobile: vals.mobile,
        remarks: vals.itemSummary,
        goldRateLocked: vals.metalRate || goldRate,
        subTotal: subtotal,
        cgst: gst / 2,
        sgst: gst / 2,
        totalGst: gst,
        grandTotal: grandTotal,
        netPayable: grandTotal,
        balanceDue: grandTotal,
        items: (vals.items || []).map(it => ({
          inventoryId: it.inventoryId,
          tagNumber: it.tagNumber,
          descriptionEnglish: it.inventoryId ? '' : (it.itemSummary || 'Estimate Item'),
          descriptionHindi: it.inventoryId ? '' : (it.itemSummary || 'Estimate Item'),
          metalType: it.metalType || 'GOLD',
          purity: it.purity || '22K',
          grossWeight: it.grossWeight || 0,
          netWeight: it.netWeight || it.grossWeight || 0,
          stoneWeight: it.stoneWeight || 0,
          makingChargeType: 'FIXED',
          makingChargeValue: it.makingCharges || 0,
          huid: it.huid || '',
          stoneCharges: 0,
          otherCharges: 0,
          lineDiscount: 0,
          purityFactor: 0.916,
          wastagePercent: 0,
          metalRate: it.metalRate || goldRate,
          quantity: it.quantity || 1,
          lineTotal: it.estimatedTotal || 0,
          lineSubTotal: it.estimatedTotal || 0,
        })),
        validUntil: vals.validUntil ? vals.validUntil.format('YYYY-MM-DD') : undefined,
        paymentMode: 'CASH',
      };
      await billingApi.createInvoice(payload);
      message.success(t('estimateSaved'));
      form.resetFields();
      setModal(false);
      fetchEstimates();
    } catch (err) {
      console.error("Estimate Save Error:", err);
      if (err.errorFields) {
        message.error(t('fillRequired') + ' (' + err.errorFields.map(e => e.name[0]).join(', ') + ')');
      } else {
        message.error(err?.response?.data?.message || err?.message || t('error'));
      }
    } finally {
      setSaving(false);
    }
  };

  const pending = estimates.filter(e => e.status === 'PENDING').length;
  const converted = estimates.filter(e => e.status === 'CONVERTED' || e.status === 'CONFIRMED').length;
  const totalVal = estimates.filter(e => e.status === 'PENDING').reduce((s, e) => s + Number(e.grandTotal||0), 0);

  return (
    <div>
      <div style={{ background: 'linear-gradient(135deg, #1565c0, #1e88e5)', borderRadius: 10, padding: '14px 20px', marginBottom: 16 }}>
        <Title level={4} style={{ color: '#fff', margin: 0 }}>
          <FileDoneOutlined style={{ marginRight: 8 }} />{t('estimateTitle')}
        </Title>
        <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }}>{t('estimateDesc')}</Text>
      </div>

      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        {[
          { label: t('pendingEstimates'), value: `${pending}`,                              color: '#e65100' },
          { label: t('convertedToday'),   value: `${converted}`,                            color: GOLD },
          { label: t('totalEstValue'),    value: `₹${formatNumber(totalVal, lang)}`,   color: '#1565c0' },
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
        title={<Text strong>{t('estimateTitle')}</Text>}
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setModal(true)}
            style={{ background: GOLD, borderColor: GOLD }}>
            {t('newEstimate')}
          </Button>
        }
      >
        {loading ? <Spin /> : estimates.length === 0 ? (
          <Empty description={t('emptyNoEstimates')} />
        ) : (
          <Table dataSource={estimates} columns={columns} rowKey="id" size="small" pagination={{ pageSize: 10 }} scroll={{ x: true }} />
        )}
      </Card>

      <Modal
        open={modal}
        title={<div style={{ background: `linear-gradient(135deg, ${GOLD}, #1565c0)`, color: '#fff', padding: '12px 16px', margin: '-20px -24px 20px -24px', borderRadius: '8px 8px 0 0' }}><FileDoneOutlined /> {t('newEstimate')}</div>}
        onCancel={() => { setModal(false); form.resetFields(); }}
        footer={[
          <Button key="cancel" onClick={() => { setModal(false); form.resetFields(); }}>{t('cancel')}</Button>,
          <Button key="save" type="primary" icon={<SaveOutlined />} loading={saving} onClick={handleSave}
            style={{ background: GOLD, borderColor: GOLD }}>{t('save')}</Button>,
        ]}
        width={1100}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 12 }}>
          <Divider orientation="left" style={{ fontSize: 12, color: '#888' }}>A — {t('estimateHeader')}</Divider>
          <Row gutter={12}>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="estimateDate" label={t('date')} initialValue={dayjs()}>
                <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="validUntil" label={t('validUntil')} initialValue={dayjs().add(7, 'day')}>
                <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8} style={{ display: 'none' }}>
              <Form.Item name="estimateType" label={t('estimateType')} initialValue="Quotation">
                <Select>
                  <Option value="Quotation">{t('quotation')}</Option>
                  <Option value="Proforma">{t('proforma')}</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Divider orientation="left" style={{ fontSize: 12, color: '#888' }}>B — {t('customerDetails')}</Divider>
          <Row gutter={12}>
            <Col xs={24} sm={12} md={10}>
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
                      customerId: val,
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
            <Col xs={24} sm={12} md={5}>
              <Form.Item name="customerId" hidden><Input /></Form.Item>
              <Form.Item name="customerName" label={t('customerName')} rules={[{ required: true }]}>
                <Input placeholder={t('customerName')} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={5}>
              <Form.Item name="mobile" label={t('mobile')}>
                <Input placeholder={t('mobile10Digit')} maxLength={10} />
              </Form.Item>
            </Col>
            <Col xs={12} sm={6} md={4}>
              <Form.Item name="applyGst" label="Apply GST?" valuePropName="checked" initialValue={false}>
                <Switch checkedChildren="Yes" unCheckedChildren="No" />
              </Form.Item>
            </Col>
          </Row>

          <Divider orientation="left" style={{ fontSize: 12, color: '#888' }}>C — {t('itemDetails')}</Divider>
          <Form.List name="items" initialValue={[{}]}>
            {(fields, { add, remove }) => (
              <>
                {fields.map((field, index) => (
                  <div key={field.key} style={{ background: '#fcfcfc', padding: '10px', marginBottom: '10px', borderRadius: '8px', border: '1px solid #eee' }}>
                    <Form.Item name={[field.name, 'inventoryId']} hidden><Input /></Form.Item>
                    <Form.Item name={[field.name, 'tagNumber']} hidden><Input /></Form.Item>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                      <Text strong style={{ color: GOLD }}>Item {index + 1}</Text>
                      {fields.length > 1 && (
                        <Popconfirm title={t('cancelConfirm', 'Remove this item?')} onConfirm={() => remove(field.name)}>
                          <MinusCircleOutlined style={{ color: 'red', fontSize: '16px', cursor: 'pointer' }} />
                        </Popconfirm>
                      )}
                    </div>
                    <Row gutter={12}>
                      <Col xs={24} sm={12}>
                        <Form.Item name={[field.name, 'itemSummary']} label={t('itemDescription')} rules={[{ required: true }]}>
                          <Select showSearch filterOption={false} loading={invLoading}
                            placeholder={t('searchItemPlaceholder') || "Search Inventory..."}
                            optionLabelProp="label"
                            onSearch={loadInventory}
                            onChange={(val, opt) => {
                              const currentItems = form.getFieldValue('items') || [];
                              const item = inventoryItems.find(x => x.id === val);
                              
                              if (item) {
                                const isAlreadyAdded = currentItems.some((it, i) => i !== field.name && it?.inventoryId === val);
                                const isUniqueItem = !item.quantity || item.quantity <= 1;

                                if (isUniqueItem && isAlreadyAdded) {
                                  message.error('हा आयटम आधीच ऍड केला आहे!');
                                  currentItems[field.name] = { ...currentItems[field.name], itemSummary: null, inventoryId: null };
                                  form.setFieldsValue({ items: [...currentItems] });
                                  
                                  // Clear the Select component's input visually
                                  const searchField = `items[${field.name}].itemSummary`;
                                  form.setFieldsValue({ [searchField]: undefined });
                                  return;
                                }
                              
                                currentItems[field.name] = {
                                  ...currentItems[field.name],
                                  inventoryId: item.id,
                                  tagNumber: item.tagNumber || item.itemCode || '',
                                  itemSummary: getItemName(item),
                                  metalType: item.metalType || 'GOLD',
                                  purity: item.purity || '22K',
                                  grossWeight: item.grossWeight || 0,
                                  netWeight: item.netWeight || item.grossWeight || 0,
                                  stoneWeight: item.stoneWeight || 0,
                                  metalRate: getMetalRate(item.metalType, item.purity),
                                  makingCharges: item.makingChargeValue || (item.makingChargePerGram ? item.makingChargePerGram * (item.netWeight || item.grossWeight || 1) : 0) || ((item.metalType || 'GOLD') === 'SILVER' ? settingsObj.defaultSilverMakingPerGram || 0 : settingsObj.defaultGoldMakingPerGram || 0) * (item.netWeight || item.grossWeight || 0),
                                  huid: item.huid || '',
                                  quantity: 1,
                                  maxQty: item.quantity || 999
                                };
                                const rate = currentItems[field.name].metalRate;
                                const wt = currentItems[field.name].netWeight;
                                const mk = currentItems[field.name].makingCharges;
                                currentItems[field.name].estimatedTotal = (rate * wt) + mk;
                              } else {
                                currentItems[field.name] = {
                                  ...currentItems[field.name],
                                  itemSummary: val
                                };
                              }
                              form.setFieldsValue({ items: currentItems });
                            }}
                            notFoundContent={invLoading ? 'Loading...' : 'No items found'}
                          >
                            {inventoryItems.map(it => {
                              const name = getItemName(it);
                              const caratLabel = it.carat ? `${it.carat}CT` : (it.purity || '');
                              const netWt = Number(it.netWeight || 0).toFixed(3);
                              const dropLabel = `${name} | ${caratLabel} | ${netWt}g`;
                              
                              const currentItemsArr = form.getFieldValue('items') || [];
                              const isAlreadySelected = currentItemsArr.some((item, i) => i !== field.name && String(item?.inventoryId) === String(it.id));
                              const isUniqueItem = !it.quantity || it.quantity <= 1;
                              const shouldDisable = isUniqueItem && isAlreadySelected;

                              return (
                                <Option key={it.id} value={it.id} label={dropLabel} disabled={shouldDisable}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                    <span style={{ fontWeight: 600 }}>{name}</span>
                                    <span style={{ color: '#888', fontSize: 12 }}>
                                      <span style={{ background: '#fff8e1', color: '#B8860B', borderRadius: 3, padding: '1px 5px', marginRight: 6 }}>
                                        {caratLabel}
                                      </span>
                                      {it.metalType} | {netWt}g
                                    </span>
                                  </div>
                                </Option>
                              );
                            })}
                          </Select>
                        </Form.Item>
                      </Col>
                      <Col xs={12} sm={8} md={6}>
                        <Form.Item name={[field.name, 'metalType']} label={t('metalType') || 'Metal'} initialValue="GOLD">
                          <Select>
                            <Option value="GOLD">{t('gold') || 'Gold'}</Option>
                            <Option value="SILVER">{t('silver') || 'Silver'}</Option>
                          </Select>
                        </Form.Item>
                      </Col>
                      <Col xs={12} sm={8} md={6}>
                        <Form.Item name={[field.name, 'purity']} label={t('purity')} initialValue="22K">
                          <Select placeholder="22K">
                            {['24K','23K','22K','20K','18K','15K','14K','10K','9K','Silver 999','Silver 925','Silver 800','Silver 750','Silver 700','Silver 650'].map(p => <Option key={p} value={p}>{p}</Option>)}
                          </Select>
                        </Form.Item>
                      </Col>
                    </Row>
                    <Row gutter={12}>
                      <Col xs={12} sm={8} md={6}>
                        <Form.Item name={[field.name, 'grossWeight']} label={t('grossWeight')}>
                          <InputNumber style={{ width: '100%' }} placeholder="0.000" addonAfter="g" min={0} step={0.001} disabled={!!(formItems[field.name]?.inventoryId)} onChange={() => calculateItemTotal(field.name)} />
                        </Form.Item>
                      </Col>
                      <Col xs={12} sm={8} md={6}>
                        <Form.Item name={[field.name, 'stoneWeight']} label={t('stoneWeight') || 'Stone Wt'}>
                          <InputNumber style={{ width: '100%' }} placeholder="0.000" addonAfter="g" min={0} step={0.001} />
                        </Form.Item>
                      </Col>
                      <Col xs={12} sm={8} md={6}>
                        <Form.Item name={[field.name, 'netWeight']} label={t('netWeight')}>
                          <InputNumber style={{ width: '100%' }} placeholder="0.000" addonAfter="g" min={0} step={0.001} disabled={!!(formItems[field.name]?.inventoryId)} onChange={() => calculateItemTotal(field.name)} />
                        </Form.Item>
                      </Col>
                      <Col xs={12} sm={8} md={6}>
                        <Form.Item name={[field.name, 'huid']} label={t('huidLabel') || 'HUID'}>
                          <Input placeholder="HUID" />
                        </Form.Item>
                      </Col>
                    </Row>
                    <Row gutter={12}>
                      <Col xs={12} sm={8} md={6}>
                        <Form.Item name={[field.name, 'metalRate']} label={t('metalRate')} initialValue={goldRate}>
                          <InputNumber style={{ width: '100%' }} prefix="₹" onChange={() => calculateItemTotal(field.name)} />
                        </Form.Item>
                      </Col>
                      <Col xs={12} sm={8} md={6}>
                        <Form.Item name={[field.name, 'makingCharges']} label={t('makingCharges')}>
                          <InputNumber style={{ width: '100%' }} prefix="₹" min={0} onChange={() => calculateItemTotal(field.name)} />
                        </Form.Item>
                      </Col>
                      <Col xs={12} sm={8} md={6}>
                        <Form.Item name={[field.name, 'quantity']} label={t('quantity') || 'Qty'} initialValue={1}>
                          <InputNumber style={{ width: '100%' }} min={1} max={formItems[field.name]?.maxQty || 999} onChange={() => calculateItemTotal(field.name)} />
                        </Form.Item>
                      </Col>
                      <Col xs={12} sm={8} md={6}>
                        <Form.Item name={[field.name, 'estimatedTotal']} label={t('estimatedTotal')}>
                          <InputNumber style={{ width: '100%' }} prefix="₹" min={0} disabled />
                        </Form.Item>
                      </Col>
                    </Row>
                  </div>
                ))}
                <Button type="dashed" onClick={() => add()} block icon={<PlusOutlined />} style={{ marginBottom: 16 }}>
                  {t('addItems', 'Add Item')}
                </Button>
              </>
            )}
          </Form.List>

          <Divider />
          <Row gutter={12} justify="end">
            <Col xs={24} sm={12}>
              <div style={{ background: '#f5f5f5', padding: '16px', borderRadius: 8, textAlign: 'right' }}>
                <p style={{ margin: 0, color: '#555' }}>Subtotal: <strong>₹{liveTotals.subtotal.toFixed(2)}</strong></p>
                <p style={{ margin: 0, color: '#555' }}>GST (3%): <strong>₹{liveTotals.gst.toFixed(2)}</strong></p>
                <h3 style={{ margin: '8px 0 0 0', color: GOLD }}>Grand Total: ₹{liveTotals.grandTotal.toFixed(2)}</h3>
              </div>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={24}>
              <Form.Item name="remarks" label={t('remarks')}>
                <Input.TextArea rows={2} placeholder={t('remarksOptional')} />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      <div style={{ display: 'none' }}>
        <SalesInvoicePrint ref={printRef} invoice={printData} />
      </div>
    </div>
  );
}
