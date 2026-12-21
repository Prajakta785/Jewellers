// src/pages/crm/tabs/CustomerMasterTab.jsx
import React, { useState, useCallback } from 'react';
import {
  Card, Table, Button, Input, Row, Col, Modal, Form, Select, DatePicker,
  message, Tag, Space, Descriptions, Statistic, Divider, Tooltip, Alert, Popconfirm
} from 'antd';
import {
  PlusOutlined, SearchOutlined, EditOutlined, EyeOutlined, DeleteOutlined,
  UserOutlined, PhoneOutlined, MailOutlined, ThunderboltOutlined, SafetyOutlined, UserAddOutlined
} from '@ant-design/icons';
import { crmApi } from '../../../services/api';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { useCustomerName, useLocalizedField } from '../../../hooks/useLocalizedField';

const { Option } = Select;
const gold   = '#B8860B';
const purple = '#534AB7';

const KYC_STATUS_COLOR = { VERIFIED: 'green', PENDING: 'orange', EXPIRED: 'red' };
const CTYPE_COLOR       = { VIP: 'gold', WHOLESALE: 'blue', RETAIL: 'default', CORPORATE: 'purple' };

const SectionTitle = ({ children }) => (
  <div style={{
    fontSize: 10, fontWeight: 600, color: '#888', textTransform: 'uppercase',
    letterSpacing: '0.05em', borderBottom: '0.5px solid #eee',
    paddingBottom: 4, margin: '14px 0 8px',
  }}>{children}</div>
);

// ─── Quick Add Form — फक्त billing साठी, 30 seconds ─────────────────────────
const QuickAddForm = ({ formInst, onFinish }) => {
  const { t } = useTranslation();
  return (
    <Form form={formInst} onFinish={onFinish} layout="vertical" size="small">
      <Alert
        message={t('addCustomer', 'Add Customer')}
        description={t('quickAddDesc', 'Enter basic details to instantly add a customer. Full KYC can be done later.')}
        type="info" showIcon style={{ marginBottom: 14, fontSize: 12 }}
      />
      <Row gutter={12}>
        <Col xs={24} sm={12} md={8}>
          <Form.Item name="firstName" label={t('firstName', 'First Name')} rules={[{ required: true, message: t('enterNameError', 'Enter Name') }]}>
            <Input placeholder={t('phFirstName', 'First Name')} autoFocus />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Form.Item name="middleName" label={t('middleName', 'Middle Name')}>
            <Input placeholder={t('phMiddleName', 'Middle Name')} />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Form.Item name="lastName" label={t('lastName', 'Last Name')}>
            <Input placeholder={t('phLastName', 'Last Name')} />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Form.Item name="mobile" label={t('mobileNo', 'Mobile No')}
            validateTrigger="onBlur"
            rules={[
              { required: true, pattern: /^\d{10}$/, message: t('enterMobileError', 'Enter 10 digit mobile') },
              {
                validator: async (_, value) => {
                  if (!value || value.length !== 10) return Promise.resolve();
                  try {
                    const res = await crmApi.findByMobile(value);
                    if (res && res.data) {
                      return Promise.reject(new Error(t('customerAlreadyExists', 'Customer already exists!')));
                    }
                  } catch (e) {
                    // 404 means not found, which is good
                    return Promise.resolve();
                  }
                }
              }
            ]}>
            <Input maxLength={10} placeholder="9876543210" />
          </Form.Item>
        </Col>
      </Row>
      <Row gutter={12}>
        <Col xs={24} sm={12}>
          <Form.Item name="customerType" label={t('customerType', 'Customer Type')} initialValue="RETAIL">
            <Select>
              <Option value="RETAIL">{t('optRetail', 'Retail')}</Option>
              <Option value="WHOLESALE">{t('optWholesale', 'Wholesale')}</Option>
              <Option value="VIP">{t('vip', 'VIP')}</Option>
            </Select>
          </Form.Item>
        </Col>
        <Col xs={24} sm={12}>
          <Form.Item name="addressLine1" label={t('address', 'Address')}>
            <Input placeholder={t('phAddress', 'Address')} />
          </Form.Item>
        </Col>
      </Row>
      <Button type="primary" htmlType="submit" block icon={<UserAddOutlined />}
        style={{ background: gold, borderColor: gold, marginTop: 4 }}>
        {t('addCustomer', 'Add Customer')}
      </Button>
    </Form>
  );
};

// ─── Full Profile Form — regular customer साठी ───────────────────────────────
const FullProfileForm = ({ formInst, onFinish, submitLabel = 'Save Customer', showKyc = true }) => {
  const { t } = useTranslation();
  return (
    <Form form={formInst} onFinish={onFinish} layout="vertical" size="small">
      <Form.Item name="id" hidden><Input /></Form.Item>
      <SectionTitle>👤 {t('basicInfo', 'Basic Information')}</SectionTitle>
      <Row gutter={8}>
        <Col xs={24} sm={12} md={8}><Form.Item name="firstName" label={t('firstName', 'First Name')} rules={[{ required: true }]}><Input /></Form.Item></Col>
        <Col xs={24} sm={12} md={8}><Form.Item name="middleName" label={t('middleName', 'Middle Name')}><Input /></Form.Item></Col>
        <Col xs={24} sm={12} md={8}><Form.Item name="lastName"  label={t('lastName', 'Last Name')}><Input /></Form.Item></Col>
        <Col xs={24} sm={12} md={8}><Form.Item name="mobile"    label={t('mobileNo', 'Mobile No')}
          validateTrigger="onBlur"
          rules={[
            { required: true, pattern: /^\d{10}$/, message: t('10digitMobile', '10-digit mobile') },
            {
              validator: async (_, value) => {
                if (!value || value.length !== 10) return Promise.resolve();
                try {
                  const res = await crmApi.findByMobile(value);
                  // Check if we are in Edit Mode, and if the mobile belongs to the same customer.
                  // For quick check, we'll just check if it exists. Full Profile Form will need selected ID to bypass if it's the same customer.
                  const currentId = formInst.getFieldValue('id'); 
                  if (res && res.data && res.data.id !== currentId) {
                    return Promise.reject(new Error(t('customerAlreadyExists', 'Customer already exists!')));
                  }
                } catch (e) {
                  return Promise.resolve();
                }
              }
            }
          ]}>
          <Input maxLength={10} />
        </Form.Item></Col>
        <Col xs={24} sm={12} md={8}><Form.Item name="alternateMobile" label={t('alternatePhone', 'Alternate Phone')}><Input maxLength={10} /></Form.Item></Col>
        <Col xs={24} sm={12} md={8}><Form.Item name="email" label={t('email', 'Email Address')}><Input type="email" /></Form.Item></Col>
        <Col xs={24} sm={12} md={8}><Form.Item name="customerType" label={t('customerType', 'Customer Type')} rules={[{ required: true }]}>
          <Select>
            <Option value="RETAIL">{t('optRetail', 'Retail')}</Option>
            <Option value="WHOLESALE">{t('optWholesale', 'Wholesale')}</Option>
            <Option value="VIP">{t('vip', 'VIP')}</Option>
            <Option value="CORPORATE">{t('optCorporate', 'Corporate')}</Option>
          </Select>
        </Form.Item></Col>
      </Row>

      <SectionTitle>🏠 {t('address2', 'Address')}</SectionTitle>
      <Row gutter={8}>
        <Col xs={24} sm={12}><Form.Item name="addressLine1" label={t('addressLine1', 'Address Line 1')}><Input /></Form.Item></Col>
        <Col xs={24} sm={12}><Form.Item name="addressLine2" label={t('addressLine2', 'Address Line 2')}><Input /></Form.Item></Col>
        <Col xs={12} sm={8} md={6}><Form.Item name="city"    label={t('city', 'City')} rules={[{ required: true }]}><Input /></Form.Item></Col>
        <Col xs={12} sm={8} md={6}><Form.Item name="state"   label={t('stateName', 'State')}><Input /></Form.Item></Col>
        <Col xs={12} sm={8} md={6}><Form.Item name="pincode" label={t('pincode', 'Pincode')}><Input maxLength={6} /></Form.Item></Col>
        <Col xs={12} sm={8} md={6}><Form.Item name="country" label={t('country', 'Country')} initialValue="India"><Input /></Form.Item></Col>
      </Row>

      <SectionTitle>🎂 {t('personalInfo', 'Personal Info')}</SectionTitle>
      <Row gutter={8}>
        <Col xs={24} sm={12} md={8}><Form.Item name="dateOfBirth"     label={t('dateOfBirth', 'Date of Birth')}><DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} /></Form.Item></Col>
        <Col xs={24} sm={12} md={8}><Form.Item name="anniversaryDate" label={t('anniversaryDate', 'Anniversary Date')}><DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} /></Form.Item></Col>
        <Col xs={24} sm={12} md={8}><Form.Item name="gender" label={t('gender', 'Gender')}>
          <Select><Option value="Male">{t('male', 'Male')}</Option><Option value="Female">{t('female', 'Female')}</Option><Option value="Other">{t('other', 'Other')}</Option></Select>
        </Form.Item></Col>
        <Col xs={24} sm={12} md={8}><Form.Item name="occupation"  label={t('occupation', 'Occupation')}><Input /></Form.Item></Col>
        <Col xs={24} sm={12} md={8}><Form.Item name="referredBy"  label={t('referredBy', 'Referred By')}><Input placeholder={t('phExistingCust', 'Existing Customer Name')} /></Form.Item></Col>
      </Row>

      {/* KYC section — Girvi साठी mandatory, बाकी optional */}
      {showKyc && (
        <>
          <SectionTitle>🛡️ {t('kycGirviReq', 'KYC (Required for Girvi)')}</SectionTitle>
          <Alert
            message={t('kycAlertTitle', 'Aadhaar / PAN is mandatory for Girvi (Gold Loan). Optional for Billing.')}
            type="warning" showIcon style={{ marginBottom: 10, fontSize: 11 }}
          />
          <Row gutter={8}>
            <Col xs={24} sm={12} md={8}><Form.Item name="aadhaarNumber" label={t('aadhaarNumber', 'Aadhaar Number')}><Input placeholder={t('phAadhaar', '12 Digit Aadhaar')} maxLength={12} /></Form.Item></Col>
            <Col xs={24} sm={12} md={8}><Form.Item name="panNumber"     label={t('panNo', 'PAN Number')}><Input placeholder="ABCDE1234F" maxLength={10} style={{ textTransform: 'uppercase' }} /></Form.Item></Col>
            <Col xs={24} sm={12} md={8}><Form.Item name="gstin"         label={t('gstinB2b', 'GSTIN (B2B)')}><Input placeholder="15-char GSTIN" /></Form.Item></Col>
            <Col xs={24} sm={12} md={8}><Form.Item name="kycStatus" label={t('kycStatus', 'KYC Status')} initialValue="PENDING">
              <Select>
                <Option value="PENDING">{t('optPending', 'Pending')}</Option>
                <Option value="VERIFIED">{t('optVerified', 'Verified')}</Option>
                <Option value="EXPIRED">{t('optExpired', 'Expired')}</Option>
              </Select>
            </Form.Item></Col>
          </Row>
        </>
      )}

      <SectionTitle>💍 {t('preferences', 'Preferences')}</SectionTitle>
      <Row gutter={8}>
        <Col xs={24} sm={12} md={8}><Form.Item name="preferredMetal" label={t('preferredMetal', 'Preferred Metal')}>
          <Select><Option value="Gold">{t('gold', 'Gold')}</Option><Option value="Silver">{t('silver', 'Silver')}</Option>
            <Option value="Diamond">{t('optDiamond', 'Diamond')}</Option><Option value="All">{t('optAll', 'All')}</Option></Select>
        </Form.Item></Col>
        <Col xs={24} sm={12} md={8}><Form.Item name="preferredPurity" label={t('preferredPurity', 'Preferred Purity')}>
          <Select>
            <Option value="24K">24K</Option>
            <Option value="22K">22K</Option>
            <Option value="20K">20K</Option>
            <Option value="18K">18K</Option>
            <Option value="14K">14K</Option>
            <Option value="10K">10K</Option>
            <Option value="9K">9K</Option>
            <Option value="Silver 999">Silver 999</Option>
            <Option value="Silver 925">Silver 925</Option>
            <Option value="Silver 800">Silver 800</Option>
            <Option value="Silver 700">Silver 700</Option>
          </Select>
        </Form.Item></Col>
        <Col xs={24} sm={12} md={8}><Form.Item name="communicationMode" label={t('communicationMode', 'Communication Mode')}>
          <Select><Option value="SMS">{t('sms', 'SMS')}</Option><Option value="Call">{t('optCall', 'Call')}</Option><Option value="Email">{t('email', 'Email')}</Option></Select>
        </Form.Item></Col>
      </Row>

      <Form.Item name="notes" label={t('notes', 'Notes')}><Input.TextArea rows={2} /></Form.Item>
      <Button type="primary" htmlType="submit" block
        style={{ background: gold, borderColor: gold }}>{submitLabel}</Button>
    </Form>
  );
};

// ─── Main Component ───────────────────────────────────────────────────────────
export default function CustomerMasterTab() {
  const { t } = useTranslation();
  const getCustomerName = useCustomerName();
  const lf = useLocalizedField();
  const [customers, setCustomers] = useState([]);
  const [loading,   setLoading]   = useState(false);
  const [stats,     setStats]     = useState({});
  const [searchQ,   setSearchQ]   = useState('');
  const [total,     setTotal]     = useState(0);

  // Modal state
  const [addMode,    setAddMode]    = useState(null); // null | 'quick' | 'full'
  const [viewOpen,   setViewOpen]   = useState(false);
  const [editOpen,   setEditOpen]   = useState(false);
  const [kycOpen,    setKycOpen]    = useState(false);
  const [selected,   setSelected]   = useState(null);

  const [quickForm] = Form.useForm();
  const [fullForm]  = Form.useForm();
  const [editForm]  = Form.useForm();
  const [kycForm]   = Form.useForm();

  // ── Load ──────────────────────────────────────────────────────────────────
  const load = useCallback(async (q = '') => {
    setLoading(true);
    try {
      const [cRes, sRes] = await Promise.all([
        crmApi.searchCustomers({ q, page: 0, size: 50 }),
        crmApi.getStats(),
      ]);
      setCustomers(cRes.data.content || []);
      setTotal(cRes.data.totalElements || 0);
      setStats(sRes.data || {});
    } catch { message.error(t('errLoadCustomers') || 'Customers loading error'); }
    finally { setLoading(false); }
  }, [t]);

  React.useEffect(() => { load(); }, [load]);

  // ── Quick Create ──────────────────────────────────────────────────────────
  const handleQuickCreate = async (vals) => {
    try {
      await crmApi.createCustomer({ ...vals, kycStatus: 'PENDING' });
      message.success(t('quickCustomerAddedSuccess') || '✅ Customer add झाला! Billing सुरू करा.');
      setAddMode(null); quickForm.resetFields(); load(searchQ);
    } catch (e) { message.error(e.response?.data?.message || 'Error'); }
  };

  // ── Full Create ───────────────────────────────────────────────────────────
  const handleFullCreate = async (vals) => {
    if (vals.dateOfBirth)     vals.dateOfBirth     = vals.dateOfBirth.format('YYYY-MM-DD');
    if (vals.anniversaryDate) vals.anniversaryDate = vals.anniversaryDate.format('YYYY-MM-DD');
    try {
      await crmApi.createCustomer(vals);
      message.success(t('successCustomerCreated'));
      setAddMode(null); fullForm.resetFields(); load(searchQ);
    } catch (e) { message.error(e.response?.data?.message || 'Error'); }
  };

  // ── Update ────────────────────────────────────────────────────────────────
  const openEdit = (cust) => {
    setSelected(cust);
    editForm.setFieldsValue({
      ...cust,
      dateOfBirth:     cust.dateOfBirth     ? dayjs(cust.dateOfBirth)     : null,
      anniversaryDate: cust.anniversaryDate ? dayjs(cust.anniversaryDate) : null,
    });
    setEditOpen(true);
  };

  const handleUpdate = async (vals) => {
    if (vals.dateOfBirth)     vals.dateOfBirth     = vals.dateOfBirth.format('YYYY-MM-DD');
    if (vals.anniversaryDate) vals.anniversaryDate = vals.anniversaryDate.format('YYYY-MM-DD');
    try {
      await crmApi.updateCustomer(selected.id, vals);
      message.success(t('successCustomerUpdated'));
      setEditOpen(false); load(searchQ);
    } catch (e) { message.error(e.response?.data?.message || 'Error'); }
  };

  // ── KYC Update only ───────────────────────────────────────────────────────
  const openKyc = (cust) => {
    setSelected(cust);
    kycForm.setFieldsValue({
      aadhaarNumber: cust.aadhaarNumber,
      panNumber:     cust.panNumber,
      gstin:         cust.gstin,
      kycStatus:     cust.kycStatus || 'PENDING',
    });
    setKycOpen(true);
  };

  const handleKycUpdate = async (vals) => {
    try {
      await crmApi.updateCustomer(selected.id, vals);
      message.success(t('kycUpdatedSuccess') || '✅ KYC details update झाली!');
      setKycOpen(false); load(searchQ);
    } catch (e) { message.error('KYC update failed'); }
  };

  // ── Delete ────────────────────────────────────────────────────────────────
  const handleDelete = async (id) => {
    try {
      await crmApi.deleteCustomer(id);
      message.success(t('customerDeleted', 'Customer deleted successfully'));
      load(searchQ);
    } catch (e) {
      message.error(e.response?.data?.message || 'Error deleting customer');
    }
  };

  // ── Table Columns ─────────────────────────────────────────────────────────
  const columns = [
    { title: t('custId'),     dataIndex: 'customerId',    key: 'cid',   width: 90 },
    { title: t('name'),       key: 'name', render: (_, r) => getCustomerName(r) },
    { title: t('mobile'),     dataIndex: 'mobile',        key: 'mob',   width: 120,
      render: v => <span><PhoneOutlined /> {v}</span> },
    { title: 'Email',         dataIndex: 'email',         key: 'email', width: 160,
      render: v => v ? <span style={{ fontSize: 11 }}>{v}</span> : <span style={{ color: '#ccc' }}>—</span> },
    { title: t('city'),       key: 'city',                width: 100,
      render: (_, r) => lf(r, 'city') || '—' },
    { title: t('type'),       dataIndex: 'customerType',  key: 'type',  width: 90,
      render: v => <Tag color={CTYPE_COLOR[v] || 'default'}>{v || 'RETAIL'}</Tag> },
    { title: 'KYC',           dataIndex: 'kycStatus',     key: 'kyc',   width: 90,
      render: (v, r) => (
        <Tooltip title={v === 'PENDING' ? (t('kycIncompleteTooltip') || 'KYC incomplete — Girvi साठी required') : 'KYC verified'}>
          <Tag color={KYC_STATUS_COLOR[v] || 'orange'} style={{ cursor: 'pointer' }}
            onClick={() => openKyc(r)}>
            {v || 'PENDING'}
          </Tag>
        </Tooltip>
      ),
    },
    { title: t('birthday') || 'Birthday',      dataIndex: 'dateOfBirth',    key: 'dob',   width: 95,
      render: v => v ? <span style={{ fontSize: 11 }}>{v.slice(5).replace('-','/')}</span> : '—' },
    { title: t('anniversary') || 'Anniversary',   dataIndex: 'anniversaryDate',key: 'ann',   width: 95,
      render: v => v ? <span style={{ fontSize: 11 }}>{v.slice(5).replace('-','/')}</span> : '—' },
    { title: t('aadhaar') || 'Aadhaar',       dataIndex: 'aadhaarNumber',  key: 'aadh',  width: 90,
      render: v => v ? <span style={{ fontSize: 11 }}>****{String(v).slice(-4)}</span> : '—' },
    { title: t('panNo') || 'PAN',           dataIndex: 'panNumber',      key: 'pan',   width: 90,
      render: v => v ? <span style={{ fontSize: 11 }}>{v}</span> : '—' },
    { title: t('points'),     dataIndex: 'loyaltyPoints',  key: 'pts',   width: 75,
      render: v => <Tag color="purple">{v || 0} pts</Tag> },
    { title: t('purchases') || 'Purchases',     dataIndex: 'totalPurchases', key: 'cnt',   width: 85, align: 'right',
      render: v => v ? <span>{v} {t('times') || 'वेळा'}</span> : '—' },
    { title: t('totalSpent'), dataIndex: 'totalSpent',     key: 'spent', width: 120, align: 'right',
      render: v => v ? `₹${Number(v).toLocaleString('en-IN')}` : '—' },
    { title: t('outstanding') || 'Outstanding',   dataIndex: 'outstandingBalance', key: 'out', width: 110, align: 'right',
      render: v => v && v > 0
        ? <span style={{ color: '#c62828', fontWeight: 600 }}>₹{Number(v).toLocaleString('en-IN')}</span>
        : <span style={{ color: '#ccc' }}>—</span> },
    { title: t('actions') || t('action'),     key: 'action', width: 110, fixed: 'right',
      render: (_, r) => (
        <Space>
          <Tooltip title={t('viewProfileTooltip') || "Profile बघा"}><Button size="small" icon={<EyeOutlined />}
            onClick={() => { setSelected(r); setViewOpen(true); }} /></Tooltip>
          <Tooltip title={t('editCustTooltip') || "Edit करा"}><Button size="small" icon={<EditOutlined />}
            onClick={() => openEdit(r)} /></Tooltip>
          <Tooltip title={t('updateKycTooltip') || "KYC update करा"}><Button size="small" icon={<SafetyOutlined />}
            onClick={() => openKyc(r)}
            style={r.kycStatus !== 'VERIFIED' ? { color: '#fa8c16', borderColor: '#fa8c16' } : {}} /></Tooltip>
          <Popconfirm title={t('deleteConfirm', 'Are you sure you want to delete this customer?')} 
            onConfirm={() => handleDelete(r.id)} okText={t('yes', 'Yes')} cancelText={t('no', 'No')}>
            <Tooltip title={t('deleteTooltip', 'Delete Customer')}>
              <Button size="small" danger icon={<DeleteOutlined />} />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  // ── Stats ─────────────────────────────────────────────────────────────────
  const statCards = [
    { title: t('totalCustomers2'), value: stats.total   || 0, color: '#534AB7' },
    { title: t('kycVerified') || 'KYC Verified',       value: stats.verified || 0, color: '#52c41a' },
    { title: t('kycPending') || 'KYC Pending',        value: stats.pending  || 0, color: '#fa8c16' },
    { title: t('vipCustomers') || 'VIP Customers',      value: stats.vip      || 0, color: '#B8860B' },
  ];

  return (
    <div>
      {/* Stats */}
      <Row gutter={12} style={{ marginBottom: 12 }}>
        {statCards.map(s => (
          <Col xs={12} sm={8} md={6} key={s.title}>
            <Card size="small" style={{ borderRadius: 8, borderTop: `3px solid ${s.color}` }}>
              <Statistic title={s.title} value={s.value}
                valueStyle={{ color: s.color, fontSize: 22 }} />
            </Card>
          </Col>
        ))}
      </Row>

      {/* Search + Add buttons */}
      <Card size="small" style={{ borderRadius: 8, marginBottom: 10 }}>
        <Row gutter={8} align="middle">
          <Col flex="auto">
            <Input placeholder={t('searchCustPlaceholder') || "नाव, मोबाईल, शहर शोधा..."}
              value={searchQ} onChange={e => setSearchQ(e.target.value)}
              onPressEnter={() => load(searchQ)} prefix={<SearchOutlined />} />
          </Col>
          <Col><Button onClick={() => load(searchQ)} type="primary"
            style={{ background: gold, borderColor: gold }}>{t('search')}</Button></Col>
          <Col>
            <Tooltip title={t('addCustomerTooltip', 'Add a new customer quickly')}>
              <Button type="primary" icon={<UserAddOutlined />}
                style={{ background: '#52c41a', borderColor: '#52c41a' }}
                onClick={() => setAddMode('quick')}>
                {t('addCustomer', 'Add Customer')}
              </Button>
            </Tooltip>
          </Col>
          <Col>
            <Tooltip title={t('fullProfileTooltip', 'Full profile — Regular customer')}>
              <Button type="primary" icon={<PlusOutlined />}
                style={{ background: purple, borderColor: purple }}
                onClick={() => setAddMode('full')}>
                {t('fullProfile', 'Full Profile')}
              </Button>
            </Tooltip>
          </Col>
        </Row>
      </Card>

      {/* Table */}
      <Card size="small" style={{ borderRadius: 8 }}>
        <Table dataSource={customers} columns={columns} rowKey="id"
          loading={loading} size="small" scroll={{ x: 1600 }}
          pagination={{ pageSize: 15, total, showTotal: t => `${t} customers` }} />
      </Card>

      {/* Quick Add Modal */}
      <Modal
        title={
          <div style={{ background: 'linear-gradient(90deg, #f0c060 0%, #B8860B 100%)', padding: '12px 16px', margin: '-20px -24px 20px -24px', borderRadius: '8px 8px 0 0', color: '#fff' }}>
            <UserAddOutlined style={{ marginRight: 8 }} /> {t('addCustomer', 'Add Customer')}
          </div>
        }
        open={addMode === 'quick'}
        onCancel={() => { setAddMode(null); quickForm.resetFields(); }}
        footer={null} width={600} destroyOnHidden
        styles={{ header: { margin: 0, padding: 0 } }}>
        <div style={{ padding: '0 8px' }}>
          <QuickAddForm formInst={quickForm} onFinish={handleQuickCreate} />
        </div>
      </Modal>

      {/* Full Profile Add Modal */}
      <Modal
        title={<><UserOutlined /> {t('newCustomerFullProfile', 'New Customer — Full Profile')}</>}
        open={addMode === 'full'}
        onCancel={() => { setAddMode(null); fullForm.resetFields(); }}
        footer={null} width={820} destroyOnHidden>
        <FullProfileForm formInst={fullForm} onFinish={handleFullCreate} submitLabel={t('btnCreateCustomer', 'Save Customer')} />
      </Modal>

      {/* Edit Modal */}
      <Modal title={<><EditOutlined /> {t('editCustomer', 'Edit Customer')}</>} open={editOpen}
        onCancel={() => setEditOpen(false)} footer={null} width={820} destroyOnHidden>
        <FullProfileForm formInst={editForm} onFinish={handleUpdate} submitLabel={t('update', 'Update')} />
      </Modal>

      {/* KYC Update Modal */}
      <Modal
        title={<><SafetyOutlined style={{ color: '#fa8c16' }} /> {t('kycDetails', 'KYC Details')} — {getCustomerName(selected)}</>}
        open={kycOpen} onCancel={() => setKycOpen(false)} footer={null} width={500} destroyOnHidden>
        <Alert
          message={t('kycMandatoryGirvi', 'KYC is mandatory for Girvi (Gold Loan)')}
          description={t('kycGirviDesc', 'Cannot create girvi loan without Aadhaar and PAN for this customer.')}
          type="warning" showIcon style={{ marginBottom: 16 }}
        />
        <Form form={kycForm} onFinish={handleKycUpdate} layout="vertical" size="small">
          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item name="aadhaarNumber" label={t('aadhaarNumber') || "Aadhaar नंबर"}
                rules={[{ pattern: /^\d{12}$/, message: t('enterValidAadhaar') || '12 आकडी Aadhaar द्या' }]}>
                <Input placeholder="123456789012" maxLength={12} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="panNumber" label={t('panNo') || "PAN नंबर"}
                rules={[{ pattern: /^[A-Z]{5}[0-9]{4}[A-Z]$/, message: t('enterValidPan') || 'Valid PAN द्या' }]}>
                <Input placeholder="ABCDE1234F" maxLength={10} style={{ textTransform: 'uppercase' }} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="gstin" label={t('gstinB2b') || "GSTIN (B2B साठी)"}>
                <Input placeholder="15-char GSTIN" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="kycStatus" label={t('kycStatus') || "KYC Status"} initialValue="PENDING">
                <Select>
                  <Option value="PENDING">{t('optPending') || "Pending"}</Option>
                  <Option value="VERIFIED">{t('optVerified') || "Verified ✅"}</Option>
                  <Option value="EXPIRED">{t('optExpired') || "Expired"}</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Button type="primary" htmlType="submit" block
            icon={<SafetyOutlined />} style={{ background: '#52c41a', borderColor: '#52c41a' }}>
            {t('saveKycBtn') || "KYC Save करा"}
          </Button>
        </Form>
      </Modal>

      {/* View Modal */}
      <Modal title={<><EyeOutlined /> {t('customerProfile') || "Customer Profile"}</>} open={viewOpen}
        onCancel={() => setViewOpen(false)} footer={null} width={700}>
        {selected && (
          <Descriptions bordered size="small" column={2}>
            <Descriptions.Item label={t('custId') || "Customer ID"}>{selected.customerId}</Descriptions.Item>
            <Descriptions.Item label={t('name') || "नाव"}>{getCustomerName(selected)}</Descriptions.Item>
            <Descriptions.Item label={t('mobile') || "मोबाईल"}><PhoneOutlined /> {selected.mobile}</Descriptions.Item>
            <Descriptions.Item label="Email"><MailOutlined /> {selected.email || '—'}</Descriptions.Item>
            <Descriptions.Item label={t('type') || "Type"}><Tag color={CTYPE_COLOR[selected.customerType]}>{selected.customerType}</Tag></Descriptions.Item>
            <Descriptions.Item label="KYC"><Tag color={KYC_STATUS_COLOR[selected.kycStatus]}>{selected.kycStatus || 'PENDING'}</Tag></Descriptions.Item>
            <Descriptions.Item label={t('city') || "शहर"}>{lf(selected, 'city') || '—'}</Descriptions.Item>
            <Descriptions.Item label={t('stateName') || "राज्य"}>{lf(selected, 'state') || '—'}</Descriptions.Item>
            <Descriptions.Item label={t('aadhaar') || "Aadhaar"}>{selected.aadhaarNumber ? '****' + selected.aadhaarNumber.slice(-4) : '—'}</Descriptions.Item>
            <Descriptions.Item label={t('panNo') || "PAN"}>{selected.panNumber || '—'}</Descriptions.Item>
            <Descriptions.Item label="GSTIN">{selected.gstin || '—'}</Descriptions.Item>
            <Descriptions.Item label={t('birthday') || "जन्मतारीख"}>{selected.dateOfBirth || '—'}</Descriptions.Item>
            <Descriptions.Item label={t('anniversary') || "Anniversary"}>{selected.anniversaryDate || '—'}</Descriptions.Item>
            <Descriptions.Item label={t('preferredMetal') || "Preferred Metal"}>{selected.preferredMetal || '—'}</Descriptions.Item>
            <Descriptions.Item label={t('totalPurchases') || "Total Purchases"}>{selected.totalPurchases || 0} {t('times') || 'वेळा'}</Descriptions.Item>
            <Descriptions.Item label={t('totalSpent') || "Total Spent"}>₹{Number(selected.totalSpent || 0).toLocaleString('en-IN')}</Descriptions.Item>
            <Descriptions.Item label={t('loyaltyPoints') || "Loyalty Points"}><Tag color="purple">{selected.loyaltyPoints || 0} pts</Tag></Descriptions.Item>
            <Descriptions.Item label={t('outstanding') || "Outstanding"}>₹{Number(selected.outstandingBalance || 0).toLocaleString('en-IN')}</Descriptions.Item>
            <Descriptions.Item label={t('notes') || "Notes"} span={2}>{selected.notes || '—'}</Descriptions.Item>
          </Descriptions>
        )}
      </Modal>
    </div>
  );
}
