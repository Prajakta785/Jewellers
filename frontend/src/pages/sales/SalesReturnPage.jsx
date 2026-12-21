// src/pages/sales/SalesReturnPage.jsx — Connected to backend
import React, { useState, useEffect } from 'react';
import {
  Row, Col, Card, Form, Input, Select, InputNumber,
  Button, Table, Tag, Space, message, Modal, Divider, Typography, DatePicker, Spin, Empty,
} from 'antd';
import {
  PlusOutlined, SearchOutlined, PrinterOutlined, SaveOutlined, RetweetOutlined,
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { formatNumber, formatCurrency } from '../../utils/format';
import { useReactToPrint } from 'react-to-print';
import SalesReturnPrint from '../../components/print/SalesReturnPrint';
import { useRef } from 'react';
import { salesReturnApi, inventoryApi, crmApi, billingApi } from '../../services/api';
import dayjs from 'dayjs';
import { useLocalizedField } from '../../hooks/useLocalizedField';

const { Title, Text } = Typography;
const { Option } = Select;
const GOLD = '#B8860B';
const GOLD_BG = '#fffbf0';

export default function SalesReturnPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const lf = useLocalizedField();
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
    let printData = { ...data };
    const inv = invoices.find(i => i.invoiceNumber === data.originalInvoiceNumber);
    if (inv) {
      if (!printData.partyNameMarathi || printData.partyNameMarathi === printData.partyName) {
        printData.partyNameMarathi = inv.customerNameMr || printData.partyNameMarathi;
      }
      if (!printData.partyNameHindi || printData.partyNameHindi === printData.partyName) {
         printData.partyNameHindi = inv.customerNameHi || printData.partyNameHindi;
      }
      if (!printData.partyAddressMarathi || printData.partyAddressMarathi === printData.partyAddress) {
         let mrAddr = inv.customerAddressMr;
         if (!mrAddr) {
             const cust = customers.find(c => c.id === inv.customerId) || customers.find(c => c.mobile === inv.customerMobile);
             if (cust) mrAddr = [cust.addressLine1Mr || cust.addressLine1, cust.areaMr || cust.area, cust.cityMr || cust.city, cust.talukaMr || cust.taluka, cust.districtMr || cust.district].filter(Boolean).join(', ');
         }
         printData.partyAddressMarathi = mrAddr || printData.partyAddressMarathi;
      }
      if (!printData.partyAddressHindi || printData.partyAddressHindi === printData.partyAddress) {
         let hiAddr = inv.customerAddressHi;
         if (!hiAddr) {
             const cust = customers.find(c => c.id === inv.customerId) || customers.find(c => c.mobile === inv.customerMobile);
             if (cust) hiAddr = [cust.addressLine1Hi || cust.addressLine1, cust.areaHi || cust.area, cust.cityHi || cust.city, cust.talukaHi || cust.taluka, cust.districtHi || cust.district].filter(Boolean).join(', ');
         }
         printData.partyAddressHindi = hiAddr || printData.partyAddressHindi;
      }
      
      if (printData.items && inv.items) {
        printData.items = printData.items.map(it => {
          const oItem = inv.items.find(x => x.tagNumber === it.tagNumber) || inv.items.find(x => x.descriptionEnglish === it.productDescription || x.productDescription === it.productDescription);
          if (oItem) {
            return {
              ...it,
              descriptionMarathi: oItem.descriptionMarathi || oItem.descriptionHindi || oItem.descriptionEnglish,
              descriptionHindi: oItem.descriptionHindi || oItem.descriptionMarathi || oItem.descriptionEnglish,
              descriptionEnglish: oItem.descriptionEnglish || oItem.productDescription || it.productDescription
            };
          }
          return it;
        });
      }
    }
    setPrintData(printData);
    setPrintTrigger(prev => prev + 1);
  };

  const getReasonLabel = (val) => {
    if (val === 'size') return t('sizeIssue', 'Size Issue');
    if (val === 'defect') return t('defective', 'Defective');
    if (val === 'customer') return t('customerRequest', 'Customer Request');
    if (val === 'quality') return t('qualityIssue', 'Quality Issue');
    if (val === 'other') return t('other', 'Other');
    return val;
  };

  const [form] = Form.useForm();
  const [modal, setModal] = useState(false);
  const [returns, setReturns] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [invoiceItems, setInvoiceItems] = useState([]);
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

  useEffect(() => { loadCustomers(''); fetchInvoices(''); }, []);

  const fetchInvoices = async (q = "") => {
    try {
      const from = dayjs().subtract(3, 'months').format('YYYY-MM-DD');
      const to = dayjs().add(1, 'day').format('YYYY-MM-DD');
      const res = await billingApi.searchInvoices({ q, size: 100, from, to });
      let list = res.data?.content || res.data || [];
      // Filter out fully returned invoices so they can't be returned again
      list = list.filter(i => i.status !== 'RETURNED');
      // Sort to show latest first
      list.sort((a, b) => new Date(b.invoiceDate || b.createdAt || 0) - new Date(a.invoiceDate || a.createdAt || 0));
      setInvoices(list);
      console.log("Fetched invoices:", list.length);
    } catch(e) {
      console.error(e);
      message.error("Failed to load invoices.");
    }
  };

  const fetchReturns = async () => {
    setLoading(true);
    try {
      const res = await salesReturnApi.getAll();
      setReturns(res.data || []);
    } catch {
      setReturns([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchReturns(); }, []);

  const columns = [
    { title: t('returnNo'),     dataIndex: 'returnNumber', key: 'returnNo',    render: v => <Text strong style={{ color: GOLD }}>{v}</Text> },
    { title: t('originalBill'), dataIndex: 'originalInvoiceNumber', key: 'originalBill' },
    { title: t('customerName'), dataIndex: "partyName", key: 'customer', render: (_, r) => {
      const inv = invoices.find(i => i.invoiceNumber === r.originalInvoiceNumber);
      if (inv) {
        const mappedName = lang === 'mr' ? inv.customerNameMr : lang === 'hi' ? inv.customerNameHi : inv.customerName;
        if (mappedName) return mappedName;
      }
      return lf(r, 'partyName') || r.partyName;
    } },
    { title: t('reason'),       key: 'reason', render: (_, r) => getReasonLabel(r.items?.[0]?.reason) || r.remarks || '—' },
    { title: t('amount'),       dataIndex: "netRefund", key: 'amount',      render: v => `₹${formatNumber(Number(v||0), lang)}` },
    { title: t('refundMode'),   dataIndex: 'refundMode',   key: 'refundMode' },
    { title: t('date'),         dataIndex: "returnDate",   key: 'date',        render: v => v ? dayjs(v).format('DD/MM/YYYY') : '—' },
    {
      title: t('status'), dataIndex: 'status', key: 'status',
      render: v => <Tag color={(v === 'PROCESSED' || v === 'COMPLETED') ? 'green' : 'orange'}>{v}</Tag>,
    },
    {
      title: t('actions'), key: 'actions',
      render: (_, r) => <Button size="small" icon={<PrinterOutlined />} onClick={() => triggerPrint(r)}>{t('print')}</Button>,
    },
  ];

  const handleSave = async () => {
    try {
      const vals = await form.validateFields();
      setSaving(true);
      let totalReturnValue = invoiceItems.length > 0 ? (vals.returnItemIdxs || []).reduce((sum, idx) => sum + Number(vals[`returnAmount_${idx}`] || invoiceItems[idx]?.lineTotal || 0), 0) : (vals.unbilledItems || []).reduce((sum, it) => sum + Number(it.returnAmount || 0), 0);
        
      let gstRefund = 0;
      if (selectedInvoice && selectedInvoice.totalGst > 0 && selectedInvoice.netPayable > 0) {
         const proportion = totalReturnValue / selectedInvoice.netPayable;
         gstRefund = Number((selectedInvoice.totalGst * proportion).toFixed(2));
      }
      
      const payload = {
        returnType: 'SALES_RETURN',
        originalInvoiceNumber: vals.originalBill,
        partyName: vals.customerName,
        partyNameMarathi: selectedInvoice?.customerNameMr || selectedInvoice?.customerNameMarathi || vals.customerName,
        partyNameHindi: selectedInvoice?.customerNameHi || selectedInvoice?.customerNameHindi || vals.customerName,
        partyMobile: vals.mobile,
        partyAddress: vals.customerAddress,
        partyAddressMarathi: selectedInvoice?.customerAddressMarathi || selectedInvoice?.customerAddressMr || vals.customerAddress,
        partyAddressHindi: selectedInvoice?.customerAddressHindi || selectedInvoice?.customerAddressHi || vals.customerAddress,
        items: vals.returnItemIdxs && vals.returnItemIdxs.length > 0 ? vals.returnItemIdxs.map(idx => {
          const originalItem = invoiceItems[idx];
          const lang = i18n.language;
          let prodDesc = '';
          if (lang === 'en') {
            prodDesc = originalItem?.descriptionEnglish || originalItem?.productDescription || originalItem?.descriptionHindi || '';
          } else {
            prodDesc = originalItem?.descriptionHindi || originalItem?.productDescription || originalItem?.descriptionEnglish || '';
          }
          return {
            tagNumber: originalItem?.tagNumber || '',
            productDescription: prodDesc,
            weight: originalItem?.grossWeight || 0,
            quantity: vals[`returnQty_${idx}`] || 1,
            returnValue: vals[`returnAmount_${idx}`] !== undefined ? vals[`returnAmount_${idx}`] : (originalItem?.lineTotal || (originalItem?.metalRate * originalItem?.netWeight) || 0),
            reason: vals.reason,
          };
        }) : (vals.unbilledItems || []).map(it => ({
          tagNumber: it.tagNo,
          productDescription: it.itemName,
          weight: it.grossWeight,
          quantity: 1,
          returnValue: it.returnAmount,
          reason: vals.reason,
        })),
        totalReturnValue: totalReturnValue - gstRefund,
        gstRefund: gstRefund,
        netRefund: totalReturnValue,
        refundMode: vals.refundMode,
        remarks: vals.remarks,
        returnDate: vals.returnDate ? vals.returnDate.format('YYYY-MM-DD') : dayjs().format('YYYY-MM-DD'),
      };
      await salesReturnApi.create(payload);
      
      message.success(`✅ ${t('returnSaved')} — Inventory updated`);
      form.resetFields();
      setModal(false);
      fetchReturns();
    } catch (err) {
      if (err.errorFields) { message.error(t('fillRequired')); }
      else { message.error(t('error')); }
    } finally {
      setSaving(false);
    }
  };

  const todayReturns = returns.filter(r => r.returnDate && dayjs(r.returnDate).isSame(dayjs(), 'day'));
  const pendingRefunds = returns.filter(r => r.status === 'PENDING').length;
  const processedToday = todayReturns.filter(r => r.status === 'PROCESSED' || r.status === 'COMPLETED').length;
  const todayTotal = todayReturns.reduce((s, r) => s + Number(r.returnAmount||0), 0);

  return (
    <div>
      <div style={{ background: 'linear-gradient(135deg, #c62828, #e53935)', borderRadius: 10, padding: '14px 20px', marginBottom: 16 }}>
        <Title level={4} style={{ color: '#fff', margin: 0 }}>
          <RetweetOutlined style={{ marginRight: 8 }} />{t('salesReturnTitle')}
        </Title>
        <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }}>{t('salesReturnDesc')}</Text>
      </div>

      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        {[
          { label: t('totalReturnsToday'), value: `₹${formatNumber(todayTotal, lang)}`, color: '#c62828' },
          { label: t('pendingRefunds'),    value: `${pendingRefunds}`,                       color: '#e65100' },
          { label: t('processedToday'),    value: `${processedToday}`,                       color: '#2e7d32' },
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
        title={<Text strong>{t('salesReturnTitle')}</Text>}
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setModal(true)}
            style={{ background: GOLD, borderColor: GOLD }}>
            {t('newReturn')}
          </Button>
        }
      >
        {loading ? <Spin /> : returns.length === 0 ? (
          <Empty description={t('emptyNoReturns')} />
        ) : (
          <Table dataSource={returns} columns={columns} rowKey="id" size="small" pagination={{ pageSize: 10 }} scroll={{ x: true }} />
        )}
      </Card>

      <Modal
        open={modal}
        title={<Text strong><RetweetOutlined style={{ color: '#c62828', marginRight: 8 }} />{t('newReturn')}</Text>}
        onCancel={() => { setModal(false); form.resetFields(); }}
        footer={[
          <Button key="cancel" onClick={() => { setModal(false); form.resetFields(); }}>{t('cancel')}</Button>,
          <Button key="save" type="primary" icon={<SaveOutlined />} loading={saving} onClick={handleSave}
            style={{ background: GOLD, borderColor: GOLD }}>{t('save')}</Button>,
        ]}
        width={700}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 12 }}>
          <Divider orientation="left" style={{ fontSize: 12, color: '#888' }}>A — {t('returnHeader')}</Divider>
          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item name="originalBill" label={t('originalBill')} rules={[{ required: true }]}>
                <Select
                  showSearch
                  placeholder={t('searchInvoiceNo', 'Search Invoice No.')}
                  optionFilterProp="children"
                  filterOption={(input, option) =>
                    (option?.children?.toString() || '').toLowerCase().includes(input.toLowerCase()) ||
                    (option?.value?.toString() || '').toLowerCase().includes(input.toLowerCase())
                  }
                  onChange={(val) => {
                    const inv = invoices.find(i => i.invoiceNumber === val);
                    setSelectedInvoice(inv);
                    if (inv) {
                      // Try to find the customer to get the full address
                      const cust = customers.find(c => c.id === inv.customerId) || customers.find(c => c.mobile === inv.customerMobile);
                      let address = inv.customerAddress || '';
                      if (!address && cust) {
                        address = [cust.addressLine1, cust.area, cust.city, cust.taluka, cust.district].filter(Boolean).join(', ');
                      }
                      const currentValues = form.getFieldsValue(true);
                      const fieldsToClear = {};
                      Object.keys(currentValues).forEach(key => {
                        if (key.startsWith('returnAmount_') || key.startsWith('returnQty_')) {
                          fieldsToClear[key] = undefined;
                        }
                      });
                      form.setFieldsValue({
                        customerSelect: inv.customerId,
                        customerName: inv.customerName,
                        mobile: inv.customerMobile,
                        customerAddress: address,
                        returnItemIdxs: [],
                        ...fieldsToClear
                      });
                      setInvoiceItems(inv.items || []);
                    } else {
                      setInvoiceItems([]);
                      form.setFieldsValue({ returnItemIdxs: [] });
                    }
                  }}
                >
                  {invoices.map(i => <Option key={i.id} value={i.invoiceNumber}>{i.invoiceNumber} - {i.customerName}</Option>)}
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="returnDate" label={t('date')} initialValue={dayjs()}>
                <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
              </Form.Item>
            </Col>
            {selectedInvoice && (
              <Col span={24} style={{ marginBottom: 12 }}>
                <div style={{ background: '#fffbe6', border: '1px solid #ffe58f', borderRadius: 4, padding: '8px 12px', fontSize: 12 }}>
                  <Row>
                    <Col xs={24} sm={12} md={8}>
                      <span style={{ color: '#888' }}>Grand Total (एकूण बिल):</span> <br/>
                      <b>₹{formatNumber(selectedInvoice.grandTotal || 0, lang)}</b>
                    </Col>
                    <Col xs={24} sm={12} md={8}>
                      <span style={{ color: '#888' }}>Amount Paid (जमा रक्कम):</span> <br/>
                      <b style={{ color: '#52c41a' }}>₹{formatNumber(selectedInvoice.amountPaid || 0, lang)}</b>
                    </Col>
                    <Col xs={24} sm={12} md={8}>
                      <span style={{ color: '#888' }}>Balance Due (उधारी / बाकी):</span> <br/>
                      <b style={{ color: '#E24B4A', fontSize: 14 }}>₹{formatNumber(selectedInvoice.balanceDue || 0, lang)}</b>
                    </Col>
                  </Row>
                  <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed #ffe58f' }}>
                    <span style={{ color: '#888', marginRight: 8 }}>Payment Status:</span>
                    {Number(selectedInvoice.balanceDue) <= 0 ? (
                      <Tag color="green">✅ FULLY PAID (पूर्ण पैसे आले)</Tag>
                    ) : Number(selectedInvoice.amountPaid) <= 0 ? (
                      <Tag color="red">❌ UNPAID (पूर्ण उधारी)</Tag>
                    ) : (
                      <Tag color="orange">⚠️ PARTIAL PAID (काही पैसे आले)</Tag>
                    )}
                  </div>
                </div>
              </Col>
            )}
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
                    const c = customers.find(x => x.id === val);
                    let address = '';
                    if (c) {
                      address = [c.addressLine1, c.area, c.city, c.taluka, c.district].filter(Boolean).join(', ');
                    }
                    form.setFieldsValue({
                      customerName: opt.cname,
                      mobile: opt.cmobile,
                      customerAddress: address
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
              <Form.Item name="customerName" label={t('customerName')} rules={[{ required: true }]}>
                <Input placeholder={t('customerName')} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={5}>
              <Form.Item name="mobile" label={t('mobile')}>
                <Input placeholder={t('mobile10Digit')} maxLength={10} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="customerAddress" label={t('address', 'Address')}>
                <Input placeholder="Address from invoice" />
              </Form.Item>
            </Col>
          </Row>

          <Divider orientation="left" style={{ fontSize: 12, color: '#888' }}>B — {t('returnItemDetails')}</Divider>
          <Row gutter={12}>
            <Col span={24} style={{ marginBottom: 12 }}>
              {invoiceItems.length > 0 ? (
                <Form.Item name="returnItemIdxs" label={t('selectItemFromInvoice', 'Select Items from Invoice')}>
                  <Select mode="multiple" placeholder={t('selectItem', 'Select Items...')} onChange={(idxs) => {
                     // Removed squashed state update for returnAmount
                  }}>
                    {invoiceItems.map((it, idx) => {
                      const isReturned = returns.some(r => 
                         r.originalInvoiceNumber === selectedInvoice?.invoiceNumber &&
                         r.items?.some(ri => 
                            (ri.tagNumber && ri.tagNumber === it.tagNumber) ||
                            (!ri.tagNumber && !it.tagNumber && ri.productDescription === (it.descriptionHindi || it.productDescription) && Number(ri.weight) === Number(it.grossWeight))
                         )
                      );

                      const lang = i18n.language;
                      const displayName = lang === 'en' 
                        ? (it.descriptionEnglish || it.productDescription || it.descriptionHindi)
                        : (it.descriptionHindi || it.productDescription || it.descriptionEnglish);

                      return (
                        <Option key={idx} value={idx} disabled={isReturned}>
                          {displayName} ({it.tagNumber || t('noTag', 'No Tag')}) - {it.grossWeight}g - ₹{it.lineTotal || (it.metalRate * it.netWeight)}
                          {isReturned ? ' (Already Returned)' : ''}
                        </Option>
                      );
                    })}
                  </Select>
                </Form.Item>
              ) : (
                <Form.List name="unbilledItems" initialValue={[{}]}>
                  {(fields, { add, remove }) => (
                    <>
                      {fields.map((field, index) => (
                        <Row gutter={12} key={field.key} style={{ background: '#fafafa', padding: 10, borderRadius: 6, marginBottom: 10, border: '1px solid #eee', position: 'relative' }}>
                          <Col xs={24} sm={12}>
                            <Form.Item name={[field.name, 'itemName']} label={t('itemDescription')} rules={[{ required: true }]}>
                              <Input placeholder={t('itemDescPlaceholder')} />
                            </Form.Item>
                          </Col>
                          <Col xs={12} sm={8} md={6}>
                            <Form.Item name={[field.name, 'tagNo']} label={t('tagNo')}>
                              <Input placeholder="TAG-001" />
                            </Form.Item>
                          </Col>
                          <Col xs={12} sm={8} md={6}>
                            <Form.Item name={[field.name, 'purity']} label={t('purity')}>
                              <Select placeholder="22K">
                                {['24K','22K','18K','14K','Silver'].map(p => <Option key={p} value={p}>{p}</Option>)}
                              </Select>
                            </Form.Item>
                          </Col>
                          <Col xs={24} sm={12} md={8}>
                            <Form.Item name={[field.name, 'grossWeight']} label={t('grossWeight')}>
                              <InputNumber style={{ width: '100%' }} placeholder="0.000" addonAfter="g" min={0} step={0.001} />
                            </Form.Item>
                          </Col>
                          <Col xs={24} sm={12} md={8}>
                            <Form.Item name={[field.name, 'netWeight']} label={t('netWeight')}>
                              <InputNumber style={{ width: '100%' }} placeholder="0.000" addonAfter="g" min={0} step={0.001} />
                            </Form.Item>
                          </Col>
                          <Col xs={24} sm={12} md={8}>
                            <Form.Item name={[field.name, 'returnAmount']} label={t('refundAmount', 'Refund Amt (Incl GST)')} rules={[{ required: true }]}>
                              <InputNumber style={{ width: '100%' }} placeholder="0.00" addonBefore="₹" min={0} />
                            </Form.Item>
                          </Col>
                          {fields.length > 1 && (
                            <Button type="text" danger onClick={() => remove(field.name)} style={{ position: 'absolute', top: -5, right: -5 }}>
                              ✖
                            </Button>
                          )}
                        </Row>
                      ))}
                      <Button type="dashed" onClick={() => add()} block icon={<PlusOutlined />} style={{ marginBottom: 12 }}>
                        {t('add', 'Add Item')}
                      </Button>
                    </>
                  )}
                </Form.List>
              )}
            </Col>
            
            {invoiceItems.length > 0 && (
              <Form.Item noStyle shouldUpdate={(prev, curr) => prev.returnItemIdxs !== curr.returnItemIdxs}>
                {({ getFieldValue }) => {
                  const idxs = getFieldValue('returnItemIdxs') || [];
                  if (idxs.length === 0) return null;
                  return idxs.map(idx => {
                    const it = invoiceItems[idx];
                    return (
                      <Col span={24} key={idx}>
                        <Row gutter={12} style={{ background: '#fafafa', padding: 10, borderRadius: 6, marginBottom: 10, border: '1px solid #eee' }}>
                          <Col xs={12} sm={8} md={6}>
                            <Form.Item label={t('itemDescription')}>
                              <Input value={i18n.language === 'en' ? (it.descriptionEnglish || it.productDescription || it.descriptionHindi || '') : (it.descriptionHindi || it.productDescription || it.descriptionEnglish || '')} readOnly />
                            </Form.Item>
                          </Col>
                          <Col xs={12} sm={6} md={4}>
                            <Form.Item label={t('tagNo')}>
                              <Input value={it.tagNumber || ''} readOnly />
                            </Form.Item>
                          </Col>
                          <Col xs={12} sm={6} md={3}>
                            <Form.Item label={t('grossWeight')}>
                              <Input value={`${it.grossWeight || 0}g`} readOnly />
                            </Form.Item>
                          </Col>
                          <Col xs={12} sm={6} md={4}>
                            <Form.Item name={`returnQty_${idx}`} label={t('qty', 'Quantity')} initialValue={it.quantity || 1} rules={[{ required: true }]}>
                              <InputNumber style={{ width: '100%' }} min={1} max={it.quantity || 1} onChange={(val) => {
                                if (val) {
                                  const origQty = it.quantity || 1;
                                  const origTotal = Number(it.lineTotal || (it.metalRate * it.netWeight) || 0);
                                  const proportionalAmt = (origTotal / origQty) * val;
                                  form.setFieldValue(`returnAmount_${idx}`, Number(proportionalAmt.toFixed(2)));
                                }
                              }} />
                            </Form.Item>
                          </Col>
                          <Col xs={12} sm={6} md={7}>
                             <Form.Item name={`returnAmount_${idx}`} label={t('refundAmount', 'Refund Amt')} initialValue={Number((it.lineTotal || (it.metalRate * it.netWeight) || 0).toFixed(2))} rules={[{ required: true }]}>
                               <InputNumber style={{ width: '100%' }} min={0} addonBefore="₹" />
                             </Form.Item>
                           </Col>
                        </Row>
                      </Col>
                    );
                  });
                }}
              </Form.Item>
            )}
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="condition" label={t('itemCondition')}>
                <Select placeholder={t('select')}>
                  <Option value="good">{t('good')}</Option>
                  <Option value="defective">{t('defective')}</Option>
                  <Option value="damaged">{t('damaged')}</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Divider orientation="left" style={{ fontSize: 12, color: '#888' }}>C — {t('refundDetails')}</Divider>
          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item name="reason" label={t('reason')} rules={[{ required: true }]}>
                <Select placeholder={t('selectReason')}>
                  <Option value="size">{t('sizeIssue')}</Option>
                  <Option value="defect">{t('defective')}</Option>
                  <Option value="customer">{t('customerRequest')}</Option>
                  <Option value="quality">{t('qualityIssue')}</Option>
                  <Option value="other">{t('other')}</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="refundMode" label={t('refundMode')} rules={[{ required: true }]}>
                <Select placeholder={t('selectMode')}>
                  {['Cash','UPI','Card','NEFT','Exchange'].map(m => <Option key={m} value={m}>{m}</Option>)}
                </Select>
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="remarks" label={t('remarks')}>
                <Input.TextArea rows={2} placeholder={t('remarksOptional')} />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      <div style={{ display: 'none' }}>
        <SalesReturnPrint ref={printRef} returnData={printData} />
      </div>
    </div>
  );
}
