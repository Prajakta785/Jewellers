// src/pages/purchase/PurchaseOrderPage.jsx
import api from '../../services/api';
import React, { useEffect, useState, useCallback } from 'react';
import {
  Card, Table, Button, Modal, Form, Input, InputNumber, Select,
  DatePicker, Tag, message, Typography, Row, Col, Alert, Empty,
  Divider
} from 'antd';
import { PlusOutlined, ShoppingCartOutlined, CheckCircleOutlined, ArrowRightOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';

import dayjs from 'dayjs';

const { Title, Text } = Typography;
const { Option } = Select;

const fmt = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
const wt  = (v) => `${Number(v || 0).toFixed(3)}g`;
const statusColor = { DRAFT: 'default', SENT: 'blue', CONFIRMED: 'green', RECEIVED: 'cyan', CANCELLED: 'red' };
const purityOptions = ['24K','22K','18K','14K','925 Silver','999 Silver'];

export default function PurchaseOrderPage() {
  const { t } = useTranslation();
  
  const [suppliers, setSuppliers] = useState([]);
  const [poList,    setPoList]    = useState([]);
  const [loading,   setLoading]   = useState(false);
  const [poModal,   setPoModal]   = useState(false);
  const [poItems,   setPoItems]   = useState([{ id: 1 }]);
  const [poForm]    = Form.useForm();

  const loadSuppliers = useCallback(async () => {
    try { const r = await api.get('/purchases/suppliers'); setSuppliers(r.data || []); } catch {}
  }, []);

  const loadPO = useCallback(async () => {
    setLoading(true);
    try { const r = await api.get('/purchases/orders'); setPoList(r.data || []); } catch {}
    finally { setLoading(false); }
  }, []);

  useEffect(() => { loadSuppliers(); loadPO(); }, []);

  const handleSavePO = async (values) => {
    const items = poItems.map((_, i) => ({
      itemName: values[`poItem_${i}`], purity: values[`poPurity_${i}`],
      qty: values[`poQty_${i}`], approxWeight: values[`poWeight_${i}`] || 0,
      expectedRate: values[`poRate_${i}`] || 0,
      estimatedAmt: (values[`poWeight_${i}`] || 0) * (values[`poRate_${i}`] || 0),
    }));
    const sup = suppliers.find(s => s.id === values.poSupplierId);
    const payload = {
      type: 'PURCHASE', supplierId: values.poSupplierId, supplierName: sup?.nameHindi || '',
      orderDate: values.poDate?.format('YYYY-MM-DD') || dayjs().format('YYYY-MM-DD'),
      expectedDelivery: values.expectedDelivery?.format('YYYY-MM-DD'),
      priority: values.priority || 'NORMAL', paymentTerms: values.poPaymentTerms,
      specialInstructions: values.specialInstructions, items,
      totalEstimatedAmt: items.reduce((s, i) => s + (i.estimatedAmt || 0), 0), status: 'DRAFT',
    };
    try {
      await api.post('/purchases/orders', payload);
      message.success(t('successPoSaved'));
      setPoModal(false); poForm.resetFields(); setPoItems([{ id: 1 }]); loadPO();
    } catch (e) { message.error(e.response?.data?.message || t('error')); }
  };

  const poCols = [
    { title: t('poNoCol'),           dataIndex: 'poNumber',          key: 'no', render: v => <Text code>{v || '—'}</Text> },
    { title: t('supplier'),     dataIndex: 'supplierName',      key: 'sup' },
    { title: t('date'),         dataIndex: 'orderDate',         key: 'dt', render: v => v ? dayjs(v).format('DD/MM/YY') : '—' },
    { title: t('expDelivery'),   dataIndex: 'expectedDelivery',  key: 'ed', render: v => v ? dayjs(v).format('DD/MM/YY') : '—' },
    { title: t('estAmt'),        dataIndex: 'totalEstimatedAmt', key: 'amt', render: fmt },
    { title: t('status'),       dataIndex: 'status',            key: 'st', render: s => <Tag color={statusColor[s] || 'default'}>{s || 'DRAFT'}</Tag> },
    { title: t('actions'), key: 'ac', render: (_, rec) => rec.status === 'CONFIRMED' && (
      <Button size="small" type="primary" style={{ background: '#2e7d32', borderColor: '#2e7d32', fontSize: 11 }}
        onClick={async () => {
          try { await api.put(`/purchases/orders/${rec.id}?status=RECEIVED`); message.success(t('successInvoiceCreated')); loadPO(); }
          catch { message.error(t('error')); }
        }}>
        <ArrowRightOutlined /> → Invoice
      </Button>
    )},
  ];

  return (
    <div>
      <div style={{ background: 'linear-gradient(135deg,#6a1b9a,#9c27b0)', borderRadius: 10, padding: '12px 18px', marginBottom: 14, color: '#fff' }}>
        <Title level={4} style={{ margin: 0, color: '#fff' }}><ShoppingCartOutlined /> Purchase Order — PO (मागणी पत्र)</Title>
      </div>

      <Alert message={t('alertPoFlow')} description={t('alertPoFlowDesc')} type="info" showIcon style={{ marginBottom: 10 }} />

      <Row justify="end" style={{ marginBottom: 10 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setPoModal(true)}
          style={{ background: '#6a1b9a', borderColor: '#6a1b9a' }}>
          + New PO
        </Button>
      </Row>

      <Card>
        <Table dataSource={poList} columns={poCols} rowKey="id" loading={loading} size="small" scroll={{ x: true }}
          pagination={{ pageSize: 15 }} locale={{ emptyText: <Empty description={t('noData')} /> }}
          expandable={{
            expandedRowRender: r => (
              <Table scroll={{ x: true }} dataSource={r.items || []} rowKey={(_, i) => i} size="small" pagination={false}
                columns={[
                  { title: t('item'), dataIndex: 'itemName' },
                  { title: t('purity'), dataIndex: 'purity' },
                  { title: t('qty'), dataIndex: 'qty' },
                  { title: t('approxWt'), dataIndex: 'approxWeight', render: wt },
                  { title: t('expRate'), dataIndex: 'expectedRate', render: v => `₹${v || 0}` },
                  { title: t('estAmt'),  dataIndex: 'estimatedAmt', render: fmt },
                ]} />
            ),
          }} />
      </Card>

      <Modal 
        title={<div style={{ background: `linear-gradient(135deg, #6a1b9a, #9c27b0)`, color: '#fff', padding: '12px 16px', margin: '-20px -24px 20px -24px', borderRadius: '8px 8px 0 0' }}><ShoppingCartOutlined /> {t('modalPurchaseOrder')}</div>} 
        open={poModal}
        onCancel={() => { setPoModal(false); poForm.resetFields(); setPoItems([{ id: 1 }]); }}
        footer={null} width={1100} destroyOnHidden>
        <Form form={poForm} layout="vertical" onFinish={handleSavePO}>
          <Row gutter={8}>
            <Col xs={24} sm={12} md={7}><Form.Item name="poDate" label={t('poDate')} initialValue={dayjs()}><DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" /></Form.Item></Col>
            <Col xs={24} sm={12} md={7}><Form.Item name="expectedDelivery" label={t('expectedDelivery')}><DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" /></Form.Item></Col>
            <Col xs={12} sm={8} md={5}><Form.Item name="priority" label={t('priority')} initialValue="NORMAL"><Select><Option value="NORMAL">{t('optNormal')}</Option><Option value="URGENT">🔴 Urgent</Option></Select></Form.Item></Col>
            <Col xs={12} sm={8} md={5}><Form.Item name="poPaymentTerms" label={t('paymentTerms')}><Select><Option value="ADVANCE">{t('optAdvance')}</Option><Option value="ON_DELIVERY">{t('optOnDelivery')}</Option><Option value="CREDIT_30">30 days</Option><Option value="CREDIT_60">60 days</Option></Select></Form.Item></Col>
          </Row>
          <Form.Item name="poSupplierId" label={t('supplier')} rules={[{ required: true }]}>
            <Select showSearch filterOption={(i, o) => o.label?.toLowerCase().includes(i.toLowerCase())}>
              {suppliers.map(s => (
                <Option key={s.id} value={s.id} label={(s.nameHindi || s.nameEnglish || '') + ' ' + (s.mobile || '')}>
                  <span style={{ fontWeight: 600 }}>{s.nameHindi || s.nameEnglish || '—'}</span>
                  {s.mobile && <span style={{ color: '#B8860B', marginLeft: 8, fontSize: 12 }}>{s.mobile}</span>}
                </Option>
              ))}
            </Select>
          </Form.Item>
          <Divider orientation="left" style={{ fontSize: 12 }}>{t('itemsOrdered')}</Divider>
          {poItems.map((item, idx) => (
            <Card key={item.id} size="small" style={{ marginBottom: 8, background: '#f3e5f5' }}
              extra={poItems.length > 1 && <Button size="small" danger onClick={() => {
                const currentFields = form.getFieldsValue(true);
                const fieldsToUpdate = {};
                const currentLength = poItems.length;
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
                setPoItems(p => p.filter((_,i) => i !== idx));
                setTimeout(calcSummary, 50);
              }}>{t('removeItem')}</Button>}>
              <Row gutter={6}>
                <Col xs={24} sm={12} md={9}><Form.Item name={`poItem_${idx}`} label={t('item')} rules={[{ required: true }]}><Input placeholder={t('phItemDesc')} /></Form.Item></Col>
                <Col xs={12} sm={8} md={5}><Form.Item name={`poPurity_${idx}`} label={t('purity')}><Select>{purityOptions.map(p => <Option key={p} value={p}>{p}</Option>)}</Select></Form.Item></Col>
                <Col xs={12} sm={6} md={4}><Form.Item name={`poQty_${idx}`} label={t('qty')} rules={[{ required: true }]}><InputNumber min={1} style={{ width: '100%' }} /></Form.Item></Col>
                <Col xs={12} sm={8} md={6}><Form.Item name={`poWeight_${idx}`} label={t('approxWeight')}><InputNumber min={0} precision={2} style={{ width: '100%' }} /></Form.Item></Col>
              </Row>
              <Col xs={24} sm={12} md={8}><Form.Item name={`poRate_${idx}`} label={t('expectedRateG')}><InputNumber min={0} precision={2} style={{ width: '100%' }} addonBefore="₹" /></Form.Item></Col>
            </Card>
          ))}
          <Button onClick={() => setPoItems(p => [...p, { id: Date.now() }])} icon={<PlusOutlined />} style={{ marginBottom: 12 }}>{t('addItem')}</Button>
          <Form.Item name="specialInstructions" label={t('specialInstructions')}><Input.TextArea rows={2} /></Form.Item>
          <Row gutter={8}>
            <Col xs={24} sm={12}><Button type="primary" htmlType="submit" block style={{ background: '#6a1b9a', borderColor: '#6a1b9a' }}><CheckCircleOutlined /> Save PO</Button></Col>
            <Col xs={24} sm={12}><Button block onClick={() => setPoModal(false)}>{t('cancel')}</Button></Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
}
