// src/pages/purchase/PurchaseInvoicePage.jsx
import api from '../../services/api';
import React, { useEffect, useState, useCallback } from 'react';
import {
  Card, Table, Button, Modal, Form, Input, InputNumber, Select,
  DatePicker, Tag, message, Typography, Row, Col, Space,
  Divider, Statistic, Empty
} from 'antd';
import {
  PlusOutlined, FileTextOutlined, ReloadOutlined, CheckCircleOutlined,
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';

import dayjs from 'dayjs';

const { Title, Text } = Typography;
const { Option } = Select;
const { RangePicker } = DatePicker;

// Uses central api from services/api.js

const fmt = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
const wt  = (v) => `${Number(v || 0).toFixed(3)}g`;
const statusColor = { RECEIVED: 'green', CONFIRMED: 'green', PENDING: 'orange', CANCELLED: 'red' };
const purityOptions = ['24K','23K','22K','20K','18K','15K','14K','10K','9K','Silver 999','Silver 925','Silver 800','Silver 750','Silver 700','Silver 650','950 Platinum'];

export default function PurchaseInvoicePage() {
  const { t } = useTranslation();
  

  const [suppliers,    setSuppliers]    = useState([]);
  const [purchases,    setPurchases]    = useState([]);
  const [loading,      setLoading]      = useState(false);
  const [dateRange,    setDateRange]    = useState([dayjs().startOf('month'), dayjs()]);
  const [purchaseType, setPurchaseType] = useState('LOCAL');
  const [invSummary,   setInvSummary]   = useState({ subTotal: 0, cgst: 0, sgst: 0, igst: 0, grandTotal: 0 });
  const [invModal,     setInvModal]     = useState(false);
  const [invItems,     setInvItems]     = useState([{ id: 1 }]);
  const [invForm]      = Form.useForm();
  const [savedPurchase, setSavedPurchase] = useState(null);

  const loadSuppliers = useCallback(async () => {
    try { const r = await api.get('/purchases/suppliers'); setSuppliers(r.data || []); } catch {}
  }, []);

  const loadPurchases = useCallback(async () => {
    setLoading(true);
    try {
      const from = dateRange[0].format('YYYY-MM-DD');
      const to   = dateRange[1].format('YYYY-MM-DD');
      const r = await api.get(`/purchases?from=${from}&to=${to}`);
      setPurchases(r.data || []);
    } catch { message.error(t('error')); }
    finally { setLoading(false); }
  }, [dateRange]);

  useEffect(() => { loadSuppliers(); loadPurchases(); }, []);

  const calcSummary = () => {
    const vals = invForm.getFieldsValue();
    let sub = 0;
    invItems.forEach((_, i) => {
      const gross  = parseFloat(vals[`grossWeight_${i}`] || 0);
      const stone  = parseFloat(vals[`stoneWeight_${i}`] || 0);
      const net    = gross - stone;
      const rate   = parseFloat(vals[`ratePerGram_${i}`] || 0);
      const making = parseFloat(vals[`making_${i}`] || 0);
      const qty    = parseFloat(vals[`qty_${i}`] || 1);
      sub += (net * rate + making) * qty;
    });
    const isIGST = purchaseType === 'INTERSTATE';
    const cgst   = isIGST ? 0 : sub * 0.015;
    const sgst   = isIGST ? 0 : sub * 0.015;
    const igst   = isIGST ? sub * 0.03 : 0;
    setInvSummary({ subTotal: sub.toFixed(2), cgst: cgst.toFixed(2), sgst: sgst.toFixed(2), igst: igst.toFixed(2), grandTotal: (sub + cgst + sgst + igst).toFixed(2) });
  };

  const handleSavePurchase = async (values) => {
    const items = invItems.map((_, i) => {
      const gross = parseFloat(values[`grossWeight_${i}`] || 0);
      const stone = parseFloat(values[`stoneWeight_${i}`] || 0);
      return {
        descriptionHindi: values[`desc_${i}`],
        metalType:        values[`metalType_${i}`],
        category:         values[`category_${i}`],
        carat:            values[`carat_${i}`],
        purity:           values[`purity_${i}`],
        hsnCode:          values[`hsn_${i}`],
        qty:              values[`qty_${i}`] || 1,
        grossWeight:      gross,
        stoneWeight:      stone,
        netWeight:        gross - stone,
        ratePerGram:      values[`ratePerGram_${i}`],
        makingCharges:    values[`making_${i}`] || 0,
        huid:             values[`huid_${i}`],
        remarks:          values[`remarks_${i}`],
      };
    });
    const totalAmount = items.reduce((s, i) => s + ((i.netWeight * i.ratePerGram) + i.makingCharges) * i.qty, 0);
    const gstAmt      = totalAmount * 0.03;
    const sup         = suppliers.find(s => s.id === values.supplierId);
    const payload = {
      supplierId:          values.supplierId,
      supplierName:        sup?.nameHindi || sup?.nameEnglish || '',
      supplierGstin:       sup?.gstin || '',
      supplierInvoiceNo:   values.supplierInvoiceNo,
      supplierInvoiceDate: values.supplierInvoiceDate?.format('YYYY-MM-DD'),
      purchaseDate:        values.purchaseDate?.format('YYYY-MM-DD') || dayjs().format('YYYY-MM-DD'),
      purchaseType:        values.purchaseType || 'LOCAL',
      paymentMode:         values.paymentMode,
      bankUtr:             values.bankUtr,
      chequeNo:            values.chequeNo,
      advancePaid:         values.advancePaid || 0,
      items,
      totalGrossWeight:    items.reduce((s, i) => s + i.grossWeight, 0),
      totalNetWeight:      items.reduce((s, i) => s + i.netWeight, 0),
      totalAmount, gstAmount: gstAmt,
      grandTotal: totalAmount + gstAmt,
      status: 'RECEIVED',
    };
    try {
      const res = await api.post('/purchases', payload);
      const saved = res.data;
      message.success(`✅ ${t('purchaseSaved')} — ${saved.purchaseNumber}`);
      setSavedPurchase(saved);
      setInvModal(false); invForm.resetFields(); setInvItems([{ id: 1 }]);
      setInvSummary({ subTotal: 0, cgst: 0, sgst: 0, igst: 0, grandTotal: 0 });
      loadPurchases();
    } catch (e) { message.error(e.response?.data?.message || t('error')); }
  };

  const invCols = [
    { title: t('invoiceNo'), dataIndex: 'purchaseNumber', key: 'no', width: 140, render: v => <Text code>{v}</Text> },
    { title: t('supplier'),  dataIndex: 'supplierName',   key: 'sup' },
    { title: t('date'),      dataIndex: 'purchaseDate',   key: 'dt', width: 90, render: v => v ? dayjs(v).format('DD/MM/YY') : '—' },
    { title: t('grossWtCol'),    dataIndex: 'totalGrossWeight', key: 'gw', render: wt },
    { title: t('amount'),    dataIndex: 'totalAmount',    key: 'amt', render: fmt },
    { title: t('gst'),          dataIndex: 'gstAmount',      key: 'gst', render: fmt },
    { title: t('grandTotal'),dataIndex: 'grandTotal',     key: 'tot', render: v => <Text strong style={{ color: '#2e7d32' }}>{fmt(v)}</Text> },
    { title: t('status'),    dataIndex: 'status',         key: 'st',  render: s => <Tag color={statusColor[s] || 'default'}>{s || '—'}</Tag> },
  ];

  return (
    <div>
      <div style={{ background: 'linear-gradient(135deg,#2e7d32,#43a047)', borderRadius: 10, padding: '12px 18px', marginBottom: 14, color: '#fff' }}>
        <Title level={4} style={{ margin: 0, color: '#fff' }}><FileTextOutlined /> Purchase Invoice (खरेदी बिल)</Title>
      </div>

      <Row justify="space-between" align="middle" style={{ marginBottom: 10 }}>
        <Space>
          <RangePicker value={dateRange} onChange={v => setDateRange(v)} format="DD/MM/YYYY" size="small" />
          <Button size="small" icon={<ReloadOutlined />} onClick={loadPurchases}>{t('search')}</Button>
        </Space>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => { setSavedPurchase(null); setInvModal(true); }}
         >
          + {t('newPurchase')}
        </Button>
      </Row>

      {/* ── Success Box after save ── */}
      {savedPurchase && (
        <Card size="small" style={{ marginBottom: 12, background: '#E8F5E9', border: '1px solid #81C784' }}>
          <Row align="middle" gutter={16}>
            <Col flex="auto">
              <div style={{ fontWeight: 600, color: '#2e7d32', marginBottom: 4 }}>
                <CheckCircleOutlined style={{ marginRight: 6 }} />
                Purchase Saved — <span style={{ fontFamily: 'monospace', fontSize: 14 }}>{savedPurchase.purchaseNumber}</span>
              </div>
              <div style={{ fontSize: 12, color: '#555' }}>
                Supplier: <b>{savedPurchase.supplierName}</b> &nbsp;|&nbsp;
                Grand Total: <b>₹{Number(savedPurchase.grandTotal || 0).toLocaleString('en-IN')}</b> &nbsp;|&nbsp;
                Items: <b>{(savedPurchase.items || []).length}</b>
              </div>
              {(savedPurchase.items || []).length > 0 && (
                <div style={{ marginTop: 6, fontSize: 11 }}>
                  <b>Auto-generated Inventory Tags: </b>
                  {savedPurchase.items.map((item, i) => (
                    <Tag key={i} color="green" style={{ fontFamily: 'monospace', fontSize: 10 }}>
                      {item.tagNumber || `${savedPurchase.purchaseNumber}/I${i + 1}`}
                    </Tag>
                  ))}
                </div>
              )}
              <div style={{ fontSize: 10, color: '#2e7d32', marginTop: 4 }}>
                📦 Inventory auto-updated — IN_STOCK &nbsp;|&nbsp; 📒 Accounts ledger posted
              </div>
            </Col>
            <Col>
              <Space wrap>
                <Button size="small" icon={<FileTextOutlined />}
                  onClick={() => window.open(`/api/purchases/${savedPurchase.id}/pdf`, '_blank')}>
                  Print
                </Button>
                <Button size="small" danger
                  onClick={() => {
                    setSavedPurchase(null);
                    // navigate to return tab pre-filled
                    window.dispatchEvent(new CustomEvent('purchase-nav', { detail: { tab: 'return', purchaseNo: savedPurchase.purchaseNumber, supplierName: savedPurchase.supplierName } }));
                  }}>
                  Return करा
                </Button>
                <Button size="small" style={{ background: '#2e7d32', borderColor: '#2e7d32', color: '#fff' }}
                  onClick={() => { setSavedPurchase(null); setInvModal(true); }}>
                  + नवीन Purchase
                </Button>
                <Button size="small" onClick={() => setSavedPurchase(null)}>बंद</Button>
              </Space>
            </Col>
          </Row>
        </Card>
      )}

      <Card>
        <Table dataSource={purchases} columns={invCols} rowKey="id" loading={loading} size="small" scroll={{ x: true }}
          pagination={{ pageSize: 15 }} locale={{ emptyText: <Empty description={t('noData')} /> }}
          expandable={{
            expandedRowRender: r => (
              <Table scroll={{ x: true }} dataSource={r.items || []} rowKey={(_, i) => i} size="small" pagination={false}
                columns={[
                  { title: t('item'),   dataIndex: 'descriptionHindi' },
                  { title: t('hsnCol'),       dataIndex: 'hsnCode' },
                  { title: t('metal'),  dataIndex: 'metalType' },
                  { title: t('purity'), dataIndex: 'purity' },
                  { title: t('grossWtCol'),  dataIndex: 'grossWeight',  render: wt },
                  { title: t('netWt'),    dataIndex: 'netWeight',    render: wt },
                  { title: t('rsPerG'),       dataIndex: 'ratePerGram',  render: v => `₹${v}` },
                  { title: t('huidCol'),      dataIndex: 'huid' },
                  { title: t('tag'),       dataIndex: 'tagNumber' },
                  { title: t('amount'), dataIndex: 'amount', render: fmt },
                ]} />
            ),
          }} />
      </Card>

      {/* MODAL — Purchase Invoice */}
      <Modal 
        title={<div style={{ background: `linear-gradient(135deg, #2e7d32, #43a047)`, color: '#fff', padding: '12px 16px', margin: '-20px -24px 20px -24px', borderRadius: '8px 8px 0 0' }}>📦 {t('newPurchase')}</div>} 
        open={invModal}
        onCancel={() => { setInvModal(false); invForm.resetFields(); setInvItems([{ id: 1 }]); setPurchaseType('LOCAL'); setInvSummary({ subTotal:0,cgst:0,sgst:0,igst:0,grandTotal:0 }); }}
        footer={null} width={1100} destroyOnHidden>
        <Form form={invForm} layout="vertical" onFinish={handleSavePurchase} onValuesChange={calcSummary}>
          <Divider orientation="left" style={{ fontSize: 12, color: '#2e7d32' }}>{t('invoiceHeaderA')}</Divider>
          <Row gutter={8}>
            <Col xs={24} sm={12} md={8}><Form.Item name="purchaseDate" label={t('purchaseDate')} initialValue={dayjs()}><DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" /></Form.Item></Col>
            <Col xs={24} sm={12} md={8}><Form.Item name="supplierInvoiceNo" label={t('supplierInvoiceNo')} rules={[{ required: true }]}><Input placeholder={t('phSupplierBill')} /></Form.Item></Col>
            <Col xs={24} sm={12} md={8}><Form.Item name="supplierInvoiceDate" label={t('supplierInvoiceDate')}><DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" /></Form.Item></Col>
          </Row>
          <Row gutter={8}>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="purchaseType" label={t('purchaseType2')} initialValue="LOCAL">
                <Select onChange={v => { setPurchaseType(v); setTimeout(calcSummary, 0); }}>
                  <Option value="LOCAL">{t('optLocal')}</Option>
                  <Option value="INTERSTATE">{t('optInterstate')}</Option>
                  <Option value="IMPORT">{t('optImport')}</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}><Form.Item name="paymentMode" label={t('paymentMode')} initialValue="CASH"><Select><Option value="CASH">{t('cash')}</Option><Option value="RTGS">RTGS</Option><Option value="NEFT">NEFT</Option><Option value="CHEQUE">{t('optCheque')}</Option><Option value="UPI">UPI</Option><Option value="CREDIT">{t('creditPay')}</Option></Select></Form.Item></Col>
            <Col xs={12} sm={6} md={4}><Form.Item name="advancePaid" label={t('advance')}><InputNumber min={0} precision={2} style={{ width: '100%' }} /></Form.Item></Col>
          </Row>

          <Divider orientation="left" style={{ fontSize: 12, color: '#2e7d32' }}>{t('supplierB')}</Divider>
          <Row gutter={8}>
            <Col xs={24} sm={12}>
              <Form.Item name="supplierId" label={t('supplier')} rules={[{ required: true }]}>
                <Select showSearch filterOption={(i, o) => o.children?.toString().toLowerCase().includes(i.toLowerCase())}>
                  {suppliers.map(s => (
                    <Option key={s.id} value={s.id}>
                      <span style={{ fontWeight: 600 }}>{s.nameHindi || s.nameEnglish || '—'}</span>
                      {s.mobile && <span style={{ color: '#B8860B', marginLeft: 8, fontSize: 12 }}>{s.mobile}</span>}
                      {s.gstin  && <span style={{ color: '#888',    marginLeft: 6, fontSize: 11 }}>({s.gstin})</span>}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col xs={12} sm={8} md={6}><Form.Item name="bankUtr" label={t('bankUtr')}><Input /></Form.Item></Col>
            <Col xs={12} sm={8} md={6}><Form.Item name="chequeNo" label={t('chequeNo')}><Input /></Form.Item></Col>
          </Row>

          <Divider orientation="left" style={{ fontSize: 12, color: '#2e7d32' }}>{t('itemsC')}</Divider>
          {invItems.map((item, idx) => (
            <Card key={item.id} size="small" style={{ marginBottom: 8, background: '#f1f8e9', border: '0.5px solid #a5d6a7' }}
              extra={invItems.length > 1 && <Button size="small" danger onClick={() => {
                const currentFields = form.getFieldsValue(true);
                const fieldsToUpdate = {};
                const currentLength = invItems.length;
                for (let i = idx; i < currentLength - 1; i++) {
                  Object.keys(currentFields).forEach(key => {
                    if (key.endsWith(`_${i + 1}`)) {
                      const prefix = key.substring(0, key.lastIndexOf('_'));
                      fieldsToUpdate[`${prefix}_${i}`] = currentFields[key];
                    }
                  });
                }
                Object.keys(currentFields).forEach(key => {
                  if (key.endsWith(`_${currentLength - 1}`)) {
                    fieldsToUpdate[key] = undefined;
                  }
                });
                form.setFieldsValue(fieldsToUpdate);
                setInvItems(p => p.filter((_,i) => i !== idx));
                setTimeout(calcSummary, 50);
              }}>{t('removeItem')}</Button>}>
              <Row gutter={6}>
                <Col xs={12} sm={8} md={6}><Form.Item name={`desc_${idx}`} label={t('item')} rules={[{ required: true }]}><Input /></Form.Item></Col>
                <Col xs={12} sm={6} md={3}><Form.Item name={`metalType_${idx}`} label={t('metal')} rules={[{ required: true }]}><Select><Option value="GOLD">{t('gold')}</Option><Option value="SILVER">{t('silver')}</Option><Option value="DIAMOND">{t('optDiamond')}</Option><Option value="PLATINUM">{t('optPlatinum')}</Option></Select></Form.Item></Col>
                <Col xs={12} sm={6} md={4}><Form.Item name={`category_${idx}`} label={t('category') || 'Category'}><Input placeholder="Ring / Necklace" /></Form.Item></Col>
                <Col xs={12} sm={6} md={3}><Form.Item name={`purity_${idx}`} label={t('purity')}><Select>{purityOptions.map(p => <Option key={p} value={p}>{p}</Option>)}</Select></Form.Item></Col>
                <Col xs={12} sm={6} md={2}><Form.Item name={`carat_${idx}`} label={t('carat') || 'Carat'}><InputNumber min={1} max={24} style={{ width: '100%' }} /></Form.Item></Col>
                <Col xs={12} sm={6} md={3}><Form.Item name={`hsn_${idx}`} label={t('hsn')}><Input placeholder="7113" maxLength={4} /></Form.Item></Col>
                <Col xs={12} sm={6} md={3}><Form.Item name={`qty_${idx}`} label={t('qty')} initialValue={1}><InputNumber min={1} style={{ width: '100%' }} /></Form.Item></Col>
              </Row>
              <Row gutter={6}>
                <Col xs={12} sm={6} md={4}><Form.Item name={`grossWeight_${idx}`} label={t('grossWtG')} rules={[{ required: true }]}><InputNumber min={0} precision={3} style={{ width: '100%' }} /></Form.Item></Col>
                <Col xs={12} sm={6} md={4}><Form.Item name={`stoneWeight_${idx}`} label={t('stoneWt')} initialValue={0}><InputNumber min={0} precision={3} style={{ width: '100%' }} /></Form.Item></Col>
                <Col xs={12} sm={6} md={4}><Form.Item name={`ratePerGram_${idx}`} label={t('rateG')} rules={[{ required: true }]}><InputNumber min={0} precision={2} style={{ width: '100%' }} addonBefore="₹" /></Form.Item></Col>
                <Col xs={12} sm={6} md={4}><Form.Item name={`making_${idx}`} label={t('making2')} initialValue={0}><InputNumber min={0} precision={2} style={{ width: '100%' }} addonBefore="₹" /></Form.Item></Col>
                <Col xs={12} sm={6} md={4}><Form.Item name={`huid_${idx}`} label={t('huid')}><Input maxLength={6} style={{ fontFamily: 'monospace' }} /></Form.Item></Col>
                <Col xs={12} sm={6} md={4}><Form.Item name={`remarks_${idx}`} label={t('remarks') || 'Remarks'}><Input /></Form.Item></Col>
              </Row>
            </Card>
          ))}
          <Button onClick={() => setInvItems(p => [...p, { id: Date.now() }])} icon={<PlusOutlined />} style={{ marginBottom: 12 }}>{t('addItem')}</Button>

          <Divider orientation="left" style={{ fontSize: 12, color: '#2e7d32' }}>{t('summaryD')}</Divider>
          <Card size="small" style={{ background: '#e8f5e9', marginBottom: 12 }}>
            <Row gutter={12}>
              <Col xs={24} sm={12} md={5}><Statistic title={t('subTotal')} value={invSummary.subTotal} prefix="₹" precision={2} /></Col>
              {purchaseType !== 'INTERSTATE'
                ? (<><Col xs={24} sm={12} md={5}><Statistic title={t('cgst15')} value={invSummary.cgst} prefix="₹" precision={2} /></Col><Col xs={24} sm={12} md={5}><Statistic title={t('sgst15')} value={invSummary.sgst} prefix="₹" precision={2} /></Col></>)
                : (<Col xs={24} sm={12} md={10}><Statistic title={t('igst3percent')} value={invSummary.igst} prefix="₹" precision={2} /></Col>)}
              <Col xs={24} sm={12} md={9}><Statistic title={t('grandTotal')} value={invSummary.grandTotal} prefix="₹" precision={2} valueStyle={{ color: '#2e7d32', fontWeight: 700, fontSize: 20 }} /></Col>
            </Row>
          </Card>
          <Row gutter={8}>
            <Col xs={24} sm={12}><Button type="primary" htmlType="submit" block size="large"><CheckCircleOutlined /> Save</Button></Col>
            <Col xs={24} sm={12}><Button block size="large" onClick={() => setInvModal(false)}>{t('cancel')}</Button></Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
}
