// src/pages/settings/tabs/UserAccessTab.jsx
import React, { useEffect, useState } from 'react';
import {
  Card, Form, Input, Select, Button, Row, Col, Table, Tag, Space,
  message, Popconfirm, Modal, Switch, Spin,
} from 'antd';
import { PlusOutlined, DeleteOutlined, EditOutlined, UserOutlined, KeyOutlined } from '@ant-design/icons';
import { settingsApi } from '../../../services/api';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

const { Option } = Select;
const accent = '#37474F';

const SectionTitle = ({ children }) => (
  <div style={{
    fontSize: 10, fontWeight: 600, color: '#888', textTransform: 'uppercase',
    letterSpacing: '0.05em', borderBottom: '0.5px solid #eee',
    paddingBottom: 4, margin: '14px 0 8px',
  }}>{children}</div>
);

const MOBILE_REGEX = /^[6-9][0-9]{9}$/;

const ROLE_COLOR = {
  OWNER:   '#B8860B',
  MANAGER: '#0D47A1',
  CASHIER: '#1B5E20',
};


export default function UserAccessTab() {
  const { t } = useTranslation();
  const user    = useSelector((s) => s.auth.user);
  const isAdmin = user?.roles?.some(r => ['OWNER'].includes(r));
  const [users, setUsers]             = useState([]);
  const [loading, setLoading]         = useState(true);
  const [addModal, setAddModal]       = useState(false);
  const [editModal, setEditModal]     = useState(false);   // Fix U9: Edit user modal
  const [editingUser, setEditingUser] = useState(null);
  const [saving, setSaving]           = useState(false);
  const [pwdModal, setPwdModal]       = useState(false);
  const [pwdUser, setPwdUser]         = useState(null);
  const [savingPwd, setSavingPwd]     = useState(false);
  const [pwdForm]  = Form.useForm();
  const [addForm]  = Form.useForm();
  const [editForm] = Form.useForm();

  const passwordRules = [
    { required: true },
    { min: 8, message: 'Minimum 8 characters required' },
  ];

  const columns = [
    { title: t('name'),        dataIndex: 'fullName',    render: v => <b>{v}</b> },
    { title: t('mobileLogin'), dataIndex: 'mobile' },
    { title: t('designation'), dataIndex: 'designation', render: v => v || '—' },
    {
      title: t('roles'), dataIndex: 'roles',
      render: roles => roles
        ? [...roles].map(r => (
            <Tag key={r} color={ROLE_COLOR[r] || '#888'} style={{ fontSize: 10 }}>{r}</Tag>
          ))
        : '—',
    },
    {
      title: t('status'), dataIndex: 'active',
      render: (active, rec) => (
        <Switch size="small" checked={active}
          checkedChildren={t('active') || "Active"} unCheckedChildren={t('off') || "Off"}
          onChange={() => handleToggle(rec.id)} />
      ),
    },
    {
      title: '', key: 'actions', width: 110,
      render: (_, rec) => (
        <Space size={4}>
          <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(rec)} />
          <Button size="small" icon={<KeyOutlined />} title={t('changePassword') || "Password बदला"}
            onClick={() => openPwd(rec)}
            style={{ color: '#B8860B', borderColor: '#B8860B' }} />
          <Popconfirm
            title={t('confirmUserDelete')}
            okText={t('yes') || 'Yes'}
            cancelText={t('no') || 'No'}
            onConfirm={() => handleDelete(rec.id)}
          >
            <Button danger size="small" icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  // ── API handlers ──────────────────────────────────────────────────────────
  const fetchUsers = () => {
    setLoading(true);
    settingsApi.listUsers()
      .then(res => setUsers(res.data || []))
      .catch(() => message.error(t('errorLoadingUsers') || 'Users load करता आले नाहीत'))
      .finally(() => setLoading(false));
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { fetchUsers(); }, []);

  const handleCreate = async (values) => {
    setSaving(true);
    try {
      await settingsApi.createUser({
        fullName:    values.fullName,
        username:    values.username,
        mobile:      values.mobile,
        designation: values.designation || '',
        roles:       [values.role],
        password:    values.password,
        active:      true,
      });
      message.success(t('userCreated') || 'User तयार केला!');
      setAddModal(false);
      addForm.resetFields();
      fetchUsers();
    } catch (err) {
      message.error(err?.response?.data?.message || t('errorCreatingUser') || 'User तयार करता आला नाही');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = async (values) => {
    setSaving(true);
    try {
      await settingsApi.updateUser(editingUser.id, {
        fullName:    values.fullName,
        designation: values.designation || '',
        roles:       [values.role],
        mobile:      values.mobile,
        username:    values.username,
      });
      message.success(t('userUpdated') || 'User update केला!');
      setEditModal(false);
      editForm.resetFields();
      fetchUsers();
    } catch (err) {
      message.error(err?.response?.data?.message || t('errorUpdatingUser') || 'Update करता आला नाही');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await settingsApi.deleteUser(id);
      message.success(t('userDeleted') || 'User काढला');
      fetchUsers();
    } catch (err) {
      message.error(err?.response?.data?.message || t('errorDeletingUser') || 'Delete करता आला नाही');
    }
  };

  const handleToggle = async (id) => {
    try {
      await settingsApi.toggleUser(id);
      fetchUsers();
    } catch {
      message.error(t('errorChangingStatus') || 'Status बदलता आला नाही');
    }
  };

  const handleChangePassword = async (values) => {
    setSavingPwd(true);
    try {
      await settingsApi.changeUserPassword(pwdUser.id, { newPassword: values.newPassword });
      message.success(t('passwordChanged') || 'Password बदलला!');
      setPwdModal(false);
      pwdForm.resetFields();
    } catch (err) {
      message.error(err?.response?.data?.message || t('errorChangingPassword') || 'Password बदलता आला नाही');
    } finally {
      setSavingPwd(false);
    }
  };

  const openEdit = (rec) => {
    setEditingUser(rec);
    const primaryRole = rec.roles && rec.roles.length > 0 ? rec.roles[0] : undefined;
    editForm.setFieldsValue({
      fullName:    rec.fullName,
      designation: rec.designation || '',
      role:        primaryRole,
      mobile:      rec.mobile,
      username:    rec.username,
    });
    setEditModal(true);
  };

  const openPwd = (rec) => {
    setPwdUser(rec);
    pwdForm.resetFields();
    setPwdModal(true);
  };

  // Shared password confirm validator
  const confirmValidator = (getFieldValue, fieldName) => ({
    validator(_, value) {
      if (!value || getFieldValue(fieldName) === value) return Promise.resolve();
      return Promise.reject(new Error(t('passwordsDoNotMatch') || 'Passwords do not match'));
    },
  });

  return (
    <div>

      {/* Staff Users Table */}
      <Card size="small" style={{ marginBottom: 10 }}
        title={<span style={{ fontSize: 12, fontWeight: 600 }}><UserOutlined /> {t('staffUsers') || 'Staff Users'}</span>}
        extra={
          <Button size="small" icon={<PlusOutlined />} onClick={() => setAddModal(true)}
            style={{ background: accent, borderColor: accent, color: '#fff' }}>
            {t('addUser') || 'Add User'}
          </Button>
        }
      >
        {loading
          ? <Spin />
          : <Table dataSource={users} columns={columns} rowKey="id" scroll={{ x: true }}
              pagination={{ pageSize: 10, hideOnSinglePage: true }} size="small"
              locale={{ emptyText: t('noStaffUsers') || 'No staff users yet. Click Add User to create one.' }} />
        }
      </Card>

      {/* Add User Modal */}
      <Modal open={addModal} title={t('modalAddUser')}
        onCancel={() => { setAddModal(false); addForm.resetFields(); }}
        onOk={() => addForm.submit()}
        confirmLoading={saving}
        okText={t('btnCreateUser')}
        okButtonProps={{ style: { background: accent, borderColor: accent } }}
      >
        <Form form={addForm} layout="vertical" onFinish={handleCreate}>
          <Row gutter={8}>
            <Col xs={24} sm={12}>
              <Form.Item name="fullName" label={t('fullName')} rules={[{ required: true }]}>
                <Input placeholder={t('phStaffFullName')} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="username" label={t('username') || "Login Username"} rules={[{ required: true }]}>
                <Input placeholder="Login ID (e.g. owner)" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="mobile" label={t('mobile') || "Mobile No"}
                rules={[{ required: true }, { pattern: MOBILE_REGEX, message: t('enterValidMobile') || 'Enter valid 10-digit mobile' }]}>
                <Input maxLength={10} placeholder="10-digit mobile" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              {/* Fix U8: passwordRules enforces strong password if policy set */}
              <Form.Item name="password" label={t('password2')} rules={passwordRules}>
                <Input.Password placeholder={t('phMin8Chars')} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="confirmPassword" label={t('confirmPassword')}
                dependencies={['password']}
                rules={[{ required: true }, ({ getFieldValue }) => confirmValidator(getFieldValue, 'password')]}>
                <Input.Password />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="role" label={t('role')} rules={[{ required: true }]}>
                <Select placeholder={t('selectRole')}>
                  <Option value="OWNER">{t('optOwner')}</Option>
                  <Option value="MANAGER">{t('optManager')}</Option>
                  <Option value="CASHIER">{t('optCashier')}</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="designation" label={t('designation')}>
                <Input placeholder={t('phJobTitle')} />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      {/* Fix U9: Edit User Modal */}
      <Modal open={editModal} title={`${t('editUser') || 'Edit User'} — ${editingUser?.fullName || ''}`}
        onCancel={() => { setEditModal(false); setEditingUser(null); editForm.resetFields(); }}
        onOk={() => editForm.submit()}
        confirmLoading={saving}
        okText={t('saveChanges') || "Save Changes"}
        okButtonProps={{ style: { background: accent, borderColor: accent } }}
      >
        <Form form={editForm} layout="vertical" onFinish={handleEdit}>
          <Row gutter={8}>
            <Col xs={24} sm={12}>
              <Form.Item name="fullName" label={t('fullName')} rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="username" label={t('username') || "Login Username"} rules={[{ required: true }]}>
                <Input placeholder="Login ID (e.g. owner)" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="mobile" label={t('mobile') || "Mobile No"}
                rules={[{ required: true }, { pattern: MOBILE_REGEX, message: t('enterValidMobile') || 'Enter valid 10-digit mobile' }]}>
                <Input maxLength={10} placeholder="10-digit mobile" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="designation" label={t('designation')}>
                <Input placeholder={t('phJobTitle')} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="role" label={t('role')} rules={[{ required: true }]}>
                <Select placeholder={t('selectRole')}>
                  <Option value="OWNER">{t('optOwner')}</Option>
                  <Option value="MANAGER">{t('optManager')}</Option>
                  <Option value="CASHIER">{t('optCashier')}</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
      {/* Password Change Modal */}
      <Modal
        open={pwdModal}
        title={<><KeyOutlined style={{ color: '#B8860B' }} /> {t('changePassword') || 'Password बदला'} — {pwdUser?.fullName}</>}
        onCancel={() => { setPwdModal(false); setPwdUser(null); pwdForm.resetFields(); }}
        onOk={() => pwdForm.submit()}
        confirmLoading={savingPwd}
        okText={t('changePassword') || "Password बदला"}
        okButtonProps={{ style: { background: '#B8860B', borderColor: '#B8860B' } }}
        destroyOnHidden
      >
        <Form form={pwdForm} layout="vertical" onFinish={handleChangePassword}>
          <div style={{ padding: '8px 12px', background: '#fffbe6', border: '0.5px solid #ffe58f', borderRadius: 6, marginBottom: 14, fontSize: 12, color: '#614700' }}>
            🔒 {t('userLabel') || 'User'}: <b>{pwdUser?.username}</b> — {t('pwdMin8Hint') || 'नवीन password minimum 8 characters असला पाहिजे.'}
          </div>
          <Form.Item name="newPassword" label={t('newPassword') || "नवीन Password"}
            rules={[
              { required: true, message: t('enterNewPwd') || 'नवीन password द्या' },
              { min: 8, message: t('min8chars') || 'Minimum 8 characters' },
            ]}>
            <Input.Password placeholder={t('phMin8Chars') || "नवीन password enter करा"} />
          </Form.Item>
          <Form.Item name="confirmPassword" label={t('confirmPassword') || "Password Confirm करा"}
            dependencies={['newPassword']}
            rules={[
              { required: true, message: t('confirmPasswordError') || 'Password confirm करा' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('newPassword') === value) return Promise.resolve();
                  return Promise.reject(new Error(t('passwordsDoNotMatch') || 'Passwords जुळत नाहीत!'));
                },
              }),
            ]}>
            <Input.Password placeholder={t('phConfirmPwd') || "वरचा password परत type करा"} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
