// src/pages/purchase/PurchaseReturnPage.jsx
import api from '../../services/api';
import React, { useEffect, useState, useCallback } from 'react';
import {
  Card, Table, Button, Modal, Form, Input, InputNumber, Select,
  DatePicker, Tag, message, Typography, Row, Col, Alert, Empty, Divider
} from 'antd';
import { PlusOutlined, RollbackOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';

import dayjs from 'dayjs';

const { Title, Text } = Typography;
const { Option } = Select;

const fmt = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
const wt  = (v) => `${Number(v || 0).toFixed(3)}g`;
const statusColor = { APPROVED: 'green', PENDING: 'orange', CANCELLED: 'red' };
const purityOptions = ['24K','22K','18K','14K','925 Silver','999 Silver'];

export default function PurchaseReturnPage() {
  const { t } = useTranslation();
  
  const [suppliers, setSuppliers] = useState([]);
  const [returns,   setReturns]   = useState([]);
  const [loading,   setLoading]   = useState(false);
  const [retModal,  setRetModal]  = useState(false);
  const [retItems,  setRetItems]  = useState([{ id: 1 }]);
  const [retForm]   = Form.useForm();

  const loadSuppliers = useCallback(async () => {
    try { const r = await api.get('/purchases/suppliers'); setSuppliers(r.data || []); } catch {}
  }, []);

  const loadReturns = useCallback(async () => {
    setLoading(true);
    try { const r = await api.get('/purchases/returns'); setReturns(r.data || []); } catch {}
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    loadSuppliers();
    loadReturns();
    // Listen for navigation event from PurchaseInvoicePage "Return करा" button
    const handler = (e) => {
      if (e.detail?.purchaseNo) {
        retForm.setFieldsValue({ originalPurchaseNo: e.detail.purchaseNo });
      }
      setRetModal(true);
    };
    window.addEventListener('purchase-nav', handler);
    return () => window.removeEventListener('purchase-nav', handler);
  }, []);

  const handleSaveReturn = async (values) => {
    const items = retItems.map((_, i) => ({
      itemName:    values[`retItem_${i}`],
      purity:      values[`retPurity_${i}`],
      tagNumber:   values[`retTag_${i}`] || null,
      netWeight:   values[`retNetWeight_${i}`],
      ratePerGram: values[`retRate_${i}`],
      amount:      (values[`retNetWeight_${i}`] || 0) * (values[`retRate_${i}`] || 0),
      reason:      values[`retReason_${i}`],
    }));
    const returnAmount = items.reduce((s, i) => s + (i.amount || 0), 0);
    const gstRate  = parseFloat(values.gstRate || 3) / 100;  // from form, default 3% (jewellery HSN 7113)
    const gstAmt   = parseFloat((returnAmount * gstRate).toFixed(2));
    const sup = suppliers.find(s => s.id === values.retSupplierId);
    const payload = {
      type: 'PURCHASE', originalInvoice: values.originalPurchaseNo,
      returnDate: values.returnDate?.format('YYYY-MM-DD') || dayjs().format('YYYY-MM-DD'),
      supplierId: values.retSupplierId, supplierName: sup?.nameHindi || '',
      items, returnAmount, gstRate: parseFloat(values.gstRate || 3), gstAmount: gstAmt,
      netReturnValue: parseFloat((returnAmount + gstAmt).toFixed(2)),
      debitNoteNo: `DN-${Date.now()}`, status: 'APPROVED',
    };
    try {
      const res = await api.post('/purchases/returns', payload);
      message.success(`✅ ${t('purchaseReturn')} जतन — Debit Note: ${res.data?.debitNoteNo || ''} | Inventory updated`);
      setRetModal(false); retForm.resetFields(); setRetItems([{ id: 1 }]); loadReturns();
    } catch (e) { message.error(e.response?.data?.message || t('error')); }
  };

  const retCols = [
    { title: t('debitNote'),     dataIndex: 'debitNoteNo',    key: 'dn', render: v => <Text code style={{ color: '#c62828' }}>{v || '—'}</Text> },
    { title: t('supplier'),    dataIndex: 'supplierName',   key: 'sup' },
    { title: t('date'),        dataIndex: 'returnDate',     key: 'dt', render: v => v ? dayjs(v).format('DD/MM/YY') : '—' },
    { title: t('originalBill'),dataIndex: 'originalInvoice',key: 'oi', render: v => <Text code>{v || '—'}</Text> },
    { title: 'Tags',           dataIndex: 'items',          key: 'tags', render: items => (items || []).map((i,idx) => i.tagNumber ? <Tag key={idx} color="red" style={{ fontFamily:'monospace', fontSize:10 }}>{i.tagNumber}</Tag> : null).filter(Boolean) },
    { title: t('returnValue'), dataIndex: 'returnAmount',   key: 'ra', render: fmt },
    { title: 'Net Refund',     dataIndex: 'netReturnValue', key: 'net', render: v => <Text strong style={{ color: '#c62828' }}>{fmt(v)}</Text> },
    { title: t('status'),      dataIndex: 'status',         key: 'st', render: s => <Tag color={statusColor[s] || 'default'}>{s || '—'}</Tag> },
  ];

  return (
    <div>
      <div style={{ background: 'linear-gradient(135deg,#b71c1c,#e53935)', borderRadius: 10, padding: '12px 18px', marginBottom: 14, color: '#fff' }}>
        <Title level={4} style={{ margin: 0, color: '#fff' }}><RollbackOutlined /> Purchase Return — Debit Note (परत खरेदी)</Title>
      </div>

      <Alert message={t('alertDebitNote')} description={t('alertDebitNoteDesc')} type="warning" showIcon style={{ marginBottom: 10 }} />

      <Row justify="end" style={{ marginBottom: 10 }}>
        <Button danger icon={<PlusOutlined />} onClick={() => setRetModal(true)}>+ {t('purchaseReturn')}</Button>
      </Row>

      <Card>
        <Table dataSource={returns} columns={retCols} rowKey="id" loading={loading} size="small" scroll={{ x: true }}
          pagination={{ pageSize: 15 }} locale={{ emptyText: <Empty description={t('noData')} /> }} />
      </Card>

      <Modal title={t('modalPurchaseReturn')} open={retModal}
        onCancel={() => { setRetModal(false); retForm.resetFields(); setRetItems([{ id: 1 }]); }}
        footer={null} width={700} destroyOnHidden>
        <Form form={retForm} layout="vertical" onFinish={handleSaveReturn}>
          <Row gutter={8}>
            <Col xs={24} sm={12} md={8}><Form.Item name="returnDate" label={t('date')} initialValue={dayjs()}><DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" /></Form.Item></Col>
            <Col xs={24} sm={12} md={8}><Form.Item name="originalPurchaseNo" label={t('originalBill')} rules={[{ required: true }]}><Input placeholder="PUR/2025/00123" /></Form.Item></Col>
            <Col xs={24} sm={12} md={8}><Form.Item name="retSupplierId" label={t('supplier')} rules={[{ required: true }]}>
              <Select showSearch filterOption={(i, o) => o.label?.toLowerCase().includes(i.toLowerCase())}>
                {suppliers.map(s => (
                  <Option key={s.id} value={s.id} label={(s.nameHindi || s.nameEnglish || '') + ' ' + (s.mobile || '')}>
                    <span style={{ fontWeight: 600 }}>{s.nameHindi || s.nameEnglish || '—'}</span>
                    {s.mobile && <span style={{ color: '#B8860B', marginLeft: 8, fontSize: 12 }}>{s.mobile}</span>}
                  </Option>
                ))}
              </Select>
            </Form.Item></Col>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="gstRate" label={t('gst') + ' %'} initialValue={3} tooltip="3% for Gold/Silver (HSN 7113), 5% for Making Charges (HSN 9983)">
                <InputNumber min={0} max={28} precision={2} style={{ width: '100%' }} addonAfter="%" />
              </Form.Item>
            </Col>
          </Row>
          <Divider orientation="left" style={{ fontSize: 12 }}>{t('returnItems')}</Divider>
          {retItems.map((item, idx) => (
            <Card key={item.id} size="small" style={{ marginBottom: 8, background: '#fff3e0' }}
              extra={retItems.length > 1 && <Button size="small" danger onClick={() => {
                const currentFields = form.getFieldsValue(true);
                const fieldsToUpdate = {};
                const currentLength = retItems.length;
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
                setRetItems(p => p.filter((_,i) => i !== idx));
                setTimeout(calcSummary, 50);
              }}>{t('removeItem')}</Button>}>
              <Row gutter={6}>
                <Col xs={12} sm={8} md={6}><Form.Item name={`retItem_${idx}`} label={t('item')} rules={[{ required: true }]}><Input /></Form.Item></Col>
                <Col xs={12} sm={6} md={4}><Form.Item name={`retPurity_${idx}`} label={t('purity')}><Select>{purityOptions.map(p => <Option key={p} value={p}>{p}</Option>)}</Select></Form.Item></Col>
                <Col xs={12} sm={6} md={4}><Form.Item name={`retTag_${idx}`} label="Tag No" tooltip="Inventory मधून item काढण्यासाठी"><Input placeholder="GOLD-001" style={{ fontFamily: 'monospace' }} /></Form.Item></Col>
                <Col xs={12} sm={6} md={4}><Form.Item name={`retNetWeight_${idx}`} label={t('netWtG')} rules={[{ required: true }]}><InputNumber min={0} precision={3} style={{ width: '100%' }} /></Form.Item></Col>
                <Col xs={12} sm={6} md={4}><Form.Item name={`retRate_${idx}`} label={t('rateG')} rules={[{ required: true }]}><InputNumber min={0} precision={2} style={{ width: '100%' }} addonBefore="₹" /></Form.Item></Col>
              </Row>
              <Form.Item name={`retReason_${idx}`} label={t('reason')}>
                <Select><Option value="DEFECTIVE">{t('optDefective')}</Option><Option value="WRONG_ITEM">{t('optWrongItem')}</Option><Option value="QUALITY_ISSUE">{t('optQualityIssue')}</Option><Option value="WEIGHT_DIFF">{t('optWeightDisc')}</Option><Option value="OTHER">{t('other')}</Option></Select>
              </Form.Item>
            </Card>
          ))}
          <Button onClick={() => setRetItems(p => [...p, { id: Date.now() }])} icon={<PlusOutlined />} style={{ marginBottom: 12 }}>{t('addItem')}</Button>
          <Button type="primary" htmlType="submit" block danger><CheckCircleOutlined /> Debit Note Generate करा</Button>
        </Form>
      </Modal>
    </div>
  );
}
