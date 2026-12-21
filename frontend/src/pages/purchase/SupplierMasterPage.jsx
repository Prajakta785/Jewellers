// src/pages/purchase/SupplierMasterPage.jsx
import api from '../../services/api';
import React, { useEffect, useState, useCallback } from 'react';
import {
  Card, Table, Button, Modal, Form, Input, InputNumber, Select,
  Tag, message, Typography, Row, Col, Descriptions, Empty
} from 'antd';
import { PlusOutlined, ShopOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';


const { Title, Text } = Typography;
const { Option } = Select;

const fmt = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

export default function SupplierMasterPage() {
  const { t } = useTranslation();
  
  const [suppliers, setSuppliers] = useState([]);
  const [loading,   setLoading]   = useState(false);
  const [supModal,  setSupModal]  = useState(false);
  const [supForm]   = Form.useForm();

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    try { const r = await api.get('/purchases/suppliers'); setSuppliers(r.data || []); }
    catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => { loadSuppliers(); }, []);

  const handleSaveSupplier = async (values) => {
    try {
      await api.post('/purchases/suppliers', { ...values, active: true });
      message.success(t('supplier') + ' जतन झाला');
      setSupModal(false); supForm.resetFields(); loadSuppliers();
    } catch (e) { message.error(e.response?.data?.message || t('error')); }
  };

  const supCols = [
    { title: t('supplierName'), dataIndex: 'nameHindi', key: 'n', render: (v, r) => v || r.nameEnglish },
    { title: t('mobile'),       dataIndex: 'mobile',    key: 'm' },
    { title: t('gstinCol'),           dataIndex: 'gstin',     key: 'g', render: v => <Text code>{v || '—'}</Text> },
    { title: t('city'),         dataIndex: 'city',      key: 'c' },
    { title: t('totalPurchase'),dataIndex: 'totalPurchaseValue', key: 'tp', render: fmt },
    { title: t('status'),       dataIndex: 'active',    key: 's', render: v => <Tag color={v ? 'green' : 'red'}>{v ? t('active') : t('no')}</Tag> },
  ];

  return (
    <div>
      <div style={{ background: 'linear-gradient(135deg,#1565c0,#1e88e5)', borderRadius: 10, padding: '12px 18px', marginBottom: 14, color: '#fff' }}>
        <Title level={4} style={{ margin: 0, color: '#fff' }}><ShopOutlined /> Supplier Master (पुरवठादार)</Title>
      </div>

      <Row justify="end" style={{ marginBottom: 10 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setSupModal(true)}
         >
          + {t('newSupplier')}
        </Button>
      </Row>

      <Card>
        <Table dataSource={suppliers} columns={supCols} rowKey="id" loading={loading} size="small" scroll={{ x: true }}
          pagination={{ pageSize: 15 }} locale={{ emptyText: <Empty description={t('noData')} /> }}
          expandable={{
            expandedRowRender: r => (
              <Descriptions size="small" bordered column={3}>
                <Descriptions.Item label={t('address')}>{r.addressHindi || '—'}</Descriptions.Item>
                <Descriptions.Item label={t('stateName')}>{r.state || '—'}</Descriptions.Item>
                <Descriptions.Item label={t('pincode')}>{r.pincode || '—'}</Descriptions.Item>
                <Descriptions.Item label={t('pan')}>{r.panNumber || '—'}</Descriptions.Item>
                <Descriptions.Item label={t('metal2')}>{r.metalType || '—'}</Descriptions.Item>
                <Descriptions.Item label={t('totalPurchase2')}>{fmt(r.totalPurchaseValue)}</Descriptions.Item>
                <Descriptions.Item label={t('bankAccount')}>{r.bankAccountNo || '—'}</Descriptions.Item>
                <Descriptions.Item label={t('ifsc')}>{r.ifscCode || '—'}</Descriptions.Item>
                <Descriptions.Item label={t('creditDays')}>{r.creditDays || '—'}</Descriptions.Item>
              </Descriptions>
            ),
          }} />
      </Card>

      <Modal title={`🏭 ${t('newSupplier')}`} open={supModal}
        onCancel={() => { setSupModal(false); supForm.resetFields(); }}
        footer={null} width={580} destroyOnHidden>
        <Form form={supForm} layout="vertical" onFinish={handleSaveSupplier}>
          <Row gutter={8}>
            <Col xs={24} sm={12}><Form.Item name="nameHindi" label={t('supplierName')} rules={[{ required: true }]}><Input placeholder="पुरवठादाराचे नाव" /></Form.Item></Col>
            <Col xs={24} sm={12}><Form.Item name="nameEnglish" label={t('nameEnglish2')}><Input /></Form.Item></Col>
          </Row>
          <Row gutter={8}>
            <Col xs={24} sm={12}><Form.Item name="mobile" label={t('mobile')}><Input maxLength={10} /></Form.Item></Col>
            <Col xs={24} sm={12}><Form.Item name="gstin" label={t('gstin')}><Input maxLength={15} style={{ fontFamily: 'monospace', textTransform: 'uppercase' }} /></Form.Item></Col>
          </Row>
          <Row gutter={8}>
            <Col xs={24} sm={12}><Form.Item name="panNumber" label={t('pan')}><Input maxLength={10} style={{ fontFamily: 'monospace', textTransform: 'uppercase' }} /></Form.Item></Col>
            <Col xs={24} sm={12}><Form.Item name="metalType" label={t('metalSupplied')}><Select mode="multiple"><Option value="GOLD">{t('gold')}</Option><Option value="SILVER">{t('silver')}</Option><Option value="DIAMOND">{t('optDiamond')}</Option><Option value="ALL">{t('optAll')}</Option></Select></Form.Item></Col>
          </Row>
          <Form.Item name="addressHindi" label={t('address')}><Input.TextArea rows={2} /></Form.Item>
          <Row gutter={8}>
            <Col xs={24} sm={12} md={8}><Form.Item name="city" label={t('city')}><Input /></Form.Item></Col>
            <Col xs={24} sm={12} md={8}><Form.Item name="state" label={t('stateName')}><Input /></Form.Item></Col>
            <Col xs={24} sm={12} md={8}><Form.Item name="pincode" label={t('pincode')}><Input maxLength={6} /></Form.Item></Col>
          </Row>
          <Row gutter={8}>
            <Col xs={24} sm={12} md={8}><Form.Item name="creditLimit" label={t('creditLimit')}><InputNumber min={0} style={{ width: '100%' }} /></Form.Item></Col>
            <Col xs={24} sm={12} md={8}><Form.Item name="creditDays" label={t('creditDays')}><Select><Option value={0}>{t('cash')}</Option><Option value={30}>30 days</Option><Option value={60}>60 days</Option><Option value={90}>90 days</Option></Select></Form.Item></Col>
            <Col xs={24} sm={12} md={8}><Form.Item name="bhavCut" label={t('bhavCut')}><InputNumber min={0} max={10} precision={2} style={{ width: '100%' }} /></Form.Item></Col>
          </Row>
          <Row gutter={8}>
            <Col xs={24} sm={12}><Form.Item name="bankAccountNo" label={t('bankAccountNo')}><Input /></Form.Item></Col>
            <Col xs={24} sm={12}><Form.Item name="ifscCode" label={t('ifscCode')}><Input style={{ fontFamily: 'monospace', textTransform: 'uppercase' }} /></Form.Item></Col>
          </Row>
          <Button type="primary" htmlType="submit" block size="large"><CheckCircleOutlined /> Save करा</Button>
        </Form>
      </Modal>
    </div>
  );
}
