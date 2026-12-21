// src/pages/karigar/tabs/KarigarMasterTab.jsx
import React, { useState, useEffect } from 'react';
import {
  Card, Form, Input, InputNumber, Select, Button, Table,
  Tag, Row, Col, message, Modal, Space, Popconfirm, Tooltip,
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, UserOutlined } from '@ant-design/icons';
import { karigarModuleApi } from '../../../services/api';
import { useTranslation } from 'react-i18next';

const { Option } = Select;
const GOLD = '#BA7517';
const STATUS_COLOR = { ACTIVE: 'green', INACTIVE: 'orange', BLACKLISTED: 'red' };

const SectionTitle = ({ children }) => (
  <div style={{ fontSize: 10, fontWeight: 600, color: '#888', textTransform: 'uppercase',
    letterSpacing: '0.05em', borderBottom: '0.5px solid #eee', paddingBottom: 4, margin: '14px 0 8px' }}>
    {children}
  </div>
);

export default function KarigarMasterTab() {
  const { t } = useTranslation();
  const [masters,  setMasters]  = useState([]);
  const [loading,  setLoading]  = useState(false);
  const [modal,    setModal]    = useState(false);
  const [editing,  setEditing]  = useState(null);
  const [form] = Form.useForm();

  const load = async () => {
    setLoading(true);
    try { const r = await karigarModuleApi.getMasters(); setMasters(Array.isArray(r.data) ? r.data : (r.data?.content || [])); }
    catch { message.error('Karigar list load failed'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const openNew  = () => { setEditing(null); form.resetFields(); setModal(true); };
  const openEdit = (rec) => { setEditing(rec); form.setFieldsValue(rec); setModal(true); };
  const handleDelete = async (id) => {
    try { await karigarModuleApi.deleteMaster(id); message.success('Deleted'); load(); }
    catch { message.error('Cannot delete — pending jobs आहेत'); }
  };

  const onFinish = async (values) => {
    try {
      if (editing) await karigarModuleApi.updateMaster(editing.id, values);
      else         await karigarModuleApi.createMaster(values);
      message.success(editing ? '✅ Karigar updated!' : '✅ Karigar saved!');
      setModal(false); load();
    } catch (e) { message.error(e.response?.data?.message || 'Error'); }
  };

  // ── Columns — सगळे important columns ──────────────────────────────────────
  const columns = [
    { title: 'Karigar ID',   dataIndex: 'karigarId',             key: 'id',   width: 100 },
    { title: 'नाव',          dataIndex: 'fullName',               key: 'name' },
    { title: 'Mobile',       dataIndex: 'mobile',                 key: 'mob',  width: 115 },
    { title: 'City',         dataIndex: 'city',                   key: 'city', width: 100 },
    { title: 'Specialty',    dataIndex: 'primarySpecialization',  key: 'spec', width: 90,
      render: v => <Tag color={v === 'GOLD' ? 'gold' : v === 'SILVER' ? 'default' : 'blue'}>{v || '—'}</Tag> },
    { title: 'Skill',        dataIndex: 'skillType',              key: 'skill', width: 100,
      render: v => v ? <Tag>{v}</Tag> : '—' },
    { title: 'Rate ₹/g',    dataIndex: 'goldLabourRate',          key: 'rate',  width: 90, align: 'right',
      render: v => v ? <span style={{ color: GOLD, fontWeight: 500 }}>₹{Number(v).toFixed(0)}</span> : '—' },
    { title: 'Wastage %',   dataIndex: 'allowedWastagePercent',   key: 'waste', width: 85, align: 'right',
      render: v => v ? <span style={{ fontWeight: 500 }}>{v}%</span> : '—' },
    { title: 'Excess Action', dataIndex: 'excessWastageAction',   key: 'exc',   width: 110,
      render: v => v ? <Tag color={v === 'DEDUCT' ? 'red' : 'orange'}>{v}</Tag> : '—' },
    { title: 'Aadhaar',     dataIndex: 'aadhaarNo',               key: 'aadh',  width: 90,
      render: v => v ? <span style={{ fontSize: 11 }}>****{String(v).slice(-4)}</span> : '—' },
    { title: 'Bank A/c',    dataIndex: 'bankAccountNo',           key: 'bank',  width: 110,
      render: v => v ? <span style={{ fontSize: 11 }}>****{String(v).slice(-4)}</span> : '—' },
    { title: 'UPI',         dataIndex: 'upiId',                   key: 'upi',   width: 130,
      render: v => <span style={{ fontSize: 11 }}>{v || '—'}</span> },
    { title: 'Status',      dataIndex: 'status',                  key: 'status', width: 95,
      render: s => <Tag color={STATUS_COLOR[s] || 'default'}>{s || 'ACTIVE'}</Tag> },
    { title: '',            key: 'act', width: 80, fixed: 'right',
      render: (_, rec) => (
        <Space size={4}>
          <Tooltip title="Edit"><Button size="small" icon={<EditOutlined />} onClick={() => openEdit(rec)} /></Tooltip>
          <Popconfirm title="Delete करायचा?" okText="हो" cancelText="नाही" onConfirm={() => handleDelete(rec.id)}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ) },
  ];

  return (
    <div>
      <Row justify="space-between" align="middle" style={{ marginBottom: 12 }}>
        <span style={{ fontWeight: 600, color: '#3d2b0a', fontSize: 13 }}>
          <UserOutlined style={{ marginRight: 6 }} />Karigar Master List ({masters.length})
        </span>
        <Button type="primary" icon={<PlusOutlined />} onClick={openNew}
          style={{ background: GOLD, borderColor: GOLD }}>{t('newKarigar')}</Button>
      </Row>

      <Card size="small">
        <Table dataSource={masters} columns={columns} rowKey="id"
          loading={loading} size="small" scroll={{ x: 1300 }}
          pagination={{ pageSize: 15, showTotal: t => `${t} karigars` }} />
      </Card>

      <Modal title={editing ? 'Edit Karigar' : 'New Karigar'}
        open={modal} onCancel={() => setModal(false)} footer={null} width={740} destroyOnHidden>
        <Form form={form} onFinish={onFinish} layout="vertical" size="small">

          <SectionTitle>👤 मूळ माहिती</SectionTitle>
          <Row gutter={8}>
            <Col xs={24} sm={12} md={8}><Form.Item name="fullName" label="पूर्ण नाव" rules={[{ required: true }]}><Input /></Form.Item></Col>
            <Col xs={24} sm={12} md={8}><Form.Item name="mobile" label="Mobile" rules={[{ required: true, pattern: /^\d{10}$/, message: '10 digits' }]}><Input maxLength={10} /></Form.Item></Col>
            <Col xs={24} sm={12} md={8}><Form.Item name="city" label="City"><Input /></Form.Item></Col>
          </Row>
          <Row gutter={8}>
            <Col xs={24} sm={16}><Form.Item name="address" label="Address"><Input /></Form.Item></Col>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="status" label="Status" initialValue="ACTIVE">
                <Select>
                  <Option value="ACTIVE">{t('statusActiveCheck')}</Option>
                  <Option value="INACTIVE">{t('statusInactivePause')}</Option>
                  <Option value="BLACKLISTED">{t('statusBlacklisted')}</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <SectionTitle>🛠️ Skill & Specialization</SectionTitle>
          <Row gutter={8}>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="primarySpecialization" label="Metal Specialty" rules={[{ required: true }]}>
                <Select>
                  <Option value="GOLD">{t('metalGoldSona')}</Option>
                  <Option value="SILVER">{t('metalSilverChandi')}</Option>
                  <Option value="ALL">{t('metalGoldSilverBoth')}</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="skillType" label="Skill Type" rules={[{ required: true }]}>
                <Select>
                  <Option value="JADAI">{t('skillJadai')}</Option>
                  <Option value="MEENA">{t('skillMeena')}</Option>
                  <Option value="POLISH">{t('skillPolish')}</Option>
                  <Option value="CASTING">{t('skillCasting')}</Option>
                  <Option value="FILIGREE">{t('skillFiligree')}</Option>
                  <Option value="GENERAL">{t('skillGeneral')}</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="specialItems" label="Item Specialty">
                <Input placeholder="e.g. Chain, Ring, Necklace" />
              </Form.Item>
            </Col>
          </Row>

          <SectionTitle>💰 Making Rate & Wastage</SectionTitle>
          <Row gutter={8}>
            <Col xs={12} sm={8} md={6}>
              <Form.Item name="labourRateType" label="Rate Type" rules={[{ required: true }]} initialValue="PER_GRAM">
                <Select>
                  <Option value="PER_GRAM">{t('ratePerGram')}</Option>
                  <Option value="PER_PIECE">{t('ratePerPiece')}</Option>
                  <Option value="FIXED">{t('rateFixedPerJob')}</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col xs={12} sm={8} md={6}>
              <Form.Item name="goldLabourRate" label="Gold Rate (₹/g)" rules={[{ required: true }]}>
                <InputNumber min={0} precision={0} style={{ width: '100%' }} placeholder="250" />
              </Form.Item>
            </Col>
            <Col xs={12} sm={8} md={6}>
              <Form.Item name="silverLabourRate" label="Silver Rate (₹/g)">
                <InputNumber min={0} precision={0} style={{ width: '100%' }} placeholder="50" />
              </Form.Item>
            </Col>
            <Col xs={12} sm={8} md={6}>
              <Form.Item name="allowedWastagePercent" label="Allowed Wastage %" rules={[{ required: true }]}>
                <InputNumber min={0} max={20} precision={2} style={{ width: '100%' }} placeholder="5" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={8}>
            <Col xs={24} sm={12}>
              <Form.Item name="excessWastageAction" label="Excess Wastage Action" initialValue="DEDUCT">
                <Select>
                  <Option value="DEDUCT">{t('deductFromPayment')}</Option>
                  <Option value="ALERT">{t('alertOnlyDeductNahi')}</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="maxAdvanceLimitRs" label="Max Advance Limit (₹)">
                <InputNumber min={0} style={{ width: '100%' }} placeholder="10000" />
              </Form.Item>
            </Col>
          </Row>

          <SectionTitle>🛡️ KYC & Payment Details</SectionTitle>
          <Row gutter={8}>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="aadhaarNo" label="Aadhaar नंबर" rules={[{ required: true, pattern: /^\d{12}$/, message: '12 digits' }]}>
                <Input maxLength={12} placeholder="123456789012" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}><Form.Item name="panNo" label="PAN नंबर"><Input maxLength={10} placeholder="ABCDE1234F" /></Form.Item></Col>
            <Col xs={24} sm={12} md={8}><Form.Item name="upiId" label="UPI ID"><Input placeholder="mobile@upi" /></Form.Item></Col>
          </Row>
          <Row gutter={8}>
            <Col xs={24} sm={12} md={8}><Form.Item name="bankName" label="Bank नाव"><Input placeholder="SBI" /></Form.Item></Col>
            <Col xs={24} sm={12} md={8}><Form.Item name="bankAccountNo" label="Account नंबर"><Input /></Form.Item></Col>
            <Col xs={24} sm={12} md={8}><Form.Item name="ifscCode" label="IFSC Code"><Input placeholder="SBIN0001234" /></Form.Item></Col>
          </Row>

          <Button type="primary" htmlType="submit" block style={{ background: GOLD, borderColor: GOLD, marginTop: 8 }}>
            {editing ? 'Update Karigar' : 'Save Karigar'}
          </Button>
        </Form>
      </Modal>
    </div>
  );
}
