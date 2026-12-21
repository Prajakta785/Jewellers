// 8.1 Ledger Master — Real MongoDB CRUD
import React, { useState, useEffect } from 'react';
import {
  Card, Table, Button, Modal, Form, Input, Select, Tag,
  message, Typography, Row, Col, Space, Divider, Switch,
  InputNumber, Popconfirm, Tooltip
} from 'antd';
import {
  PlusOutlined, BookOutlined, EditOutlined,
  DeleteOutlined, ReloadOutlined
} from '@ant-design/icons';
import { ledgerMasterApi } from '../../../services/api';
import { useTranslation } from 'react-i18next';

const { Title, Text } = Typography;
const { Option } = Select;

const LEDGER_GROUPS = ['Assets', 'Liabilities', 'Income', 'Expense', 'Capital'];

const SUB_GROUPS = {
  Assets:      ['Cash', 'Bank', 'Debtors', 'Stock', 'Fixed Assets', 'Advance', 'Deposit', 'Other Assets'],
  Liabilities: ['Creditors', 'Bank Loan', 'Tax Payable', 'Customer Advance', 'Other Liabilities'],
  Income:      ['Sales', 'Interest Income', 'Other Income'],
  Expense:     ['Rent', 'Salary', 'Electricity', 'Transport', 'Advertisement', 'Repairs', 'Stationery', 'Bank Charges', 'Miscellaneous'],
  Capital:     ['Capital', 'Retained Earnings'],
};

const GROUP_COLOR = {
  Assets: 'blue', Liabilities: 'red',
  Income: 'green', Expense: 'orange', Capital: 'purple'
};

const NORMAL_BALANCE = {
  Assets: 'DEBIT', Liabilities: 'CREDIT',
  Income: 'CREDIT', Expense: 'DEBIT', Capital: 'CREDIT'
};

export default function LedgerMasterTab() {
  const { t } = useTranslation();
  const [ledgers, setLedgers]     = useState([]);
  const [loading, setLoading]     = useState(false);
  const [modal, setModal]         = useState(false);
  const [editing, setEditing]     = useState(null);
  const [subGroups, setSubGroups] = useState([]);
  const [showBank, setShowBank]   = useState(false);
  const [form] = Form.useForm();

  const load = async () => {
    setLoading(true);
    try {
      const res = await ledgerMasterApi.getAll();
      setLedgers(res.data || []);
    } catch {
      message.error(t('errBackendConnect'));
      setLedgers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setSubGroups([]);
    setShowBank(false);
    setModal(true);
  };

  const openEdit = (record) => {
    setEditing(record);
    setSubGroups(SUB_GROUPS[record.ledgerGroup] || []);
    setShowBank(record.subGroup === 'Bank');
    form.setFieldsValue({
      ledgerName:     record.ledgerName,
      ledgerGroup:    record.ledgerGroup,
      subGroup:       record.subGroup,
      normalBalance:  record.normalBalance,
      openingBalance: record.openingBalance,
      openingDrCr:    record.openingDrCr,
      bankName:       record.bankName,
      accountNumber:  record.accountNumber,
      ifscCode:       record.ifscCode,
      description:    record.description,
      isActive:       record.isActive !== false,
    });
    setModal(true);
  };

  const handleGroupChange = (g) => {
    setSubGroups(SUB_GROUPS[g] || []);
    form.setFieldsValue({ subGroup: undefined, normalBalance: NORMAL_BALANCE[g] });
    setShowBank(false);
  };

  const handleSubGroupChange = (sg) => {
    setShowBank(sg === 'Bank');
  };

  const handleSubmit = async (values) => {
    try {
      if (editing) {
        await ledgerMasterApi.update(editing.id, values);
        message.success(t('successLedgerUpdated'));
      } else {
        await ledgerMasterApi.create(values);
        message.success(t('successLedgerCreated'));
      }
      setModal(false);
      form.resetFields();
      load();
    } catch (err) {
      const msg = err?.response?.data?.message || 'Save failed';
      message.error(msg);
    }
  };

  const handleDelete = async (id) => {
    try {
      await ledgerMasterApi.delete(id);
      message.success(t('successLedgerDeleted'));
      load();
    } catch {
      message.error(t('errDeleteFailed'));
    }
  };

  const columns = [
    {
      title: t('ledgerName'), dataIndex: 'ledgerName', key: 'name',
      render: (v, r) => (
        <Space>
          <Text strong>{v}</Text>
          {r.isActive === false && <Tag color="default">{t('tagInactive')}</Tag>}
        </Space>
      ),
    },
    {
      title: t('group'), dataIndex: 'ledgerGroup', key: 'grp',
      render: v => <Tag color={GROUP_COLOR[v] || 'default'}>{v}</Tag>,
      filters: LEDGER_GROUPS.map(g => ({ text: g, value: g })),
      onFilter: (val, rec) => rec.ledgerGroup === val,
    },
    { title: t('subGroup'), dataIndex: 'subGroup', key: 'sub' },
    {
      title: t('normalBalance'), dataIndex: 'normalBalance', key: 'nb',
      render: v => v === 'DEBIT'
        ? <Tag color="blue">Dr</Tag>
        : <Tag color="red">Cr</Tag>,
    },
    {
      title: t('openingBal'), dataIndex: 'openingBalance', key: 'ob',
      align: 'right',
      render: (v, r) => v > 0
        ? <Text>₹{Number(v).toLocaleString('en-IN')} {r.openingDrCr === 'DEBIT' ? 'Dr' : 'Cr'}</Text>
        : <Text type="secondary">—</Text>,
    },
    {
      title: t('currentBalance', 'Current Balance'), dataIndex: 'currentBalance', key: 'cb',
      align: 'right',
      render: (v, r) => v != null && v !== 0
        ? <Text style={{ color: v < 0 ? '#c62828' : '#1565C0', fontWeight: 600 }}>
            ₹{Math.abs(Number(v)).toLocaleString('en-IN')} {
              (v >= 0 ? r.normalBalance : (r.normalBalance === 'DEBIT' ? 'CREDIT' : 'DEBIT')) === 'DEBIT' ? 'Dr' : 'Cr'
            }
          </Text>
        : <Text type="secondary">—</Text>,
    },
    {
      title: t('bank'), dataIndex: 'bankName', key: 'bank',
      render: (v, r) => v ? <Text>{v} {r.accountNumber ? '(' + r.accountNumber + ')' : ''}</Text> : '—',
    },
    {
      title: t('actions'), key: 'actions', align: 'center', width: 90,
      render: (_, record) => (
        <Space>
          <Tooltip title={t('tooltipEdit')}>
            <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(record)} />
          </Tooltip>
          <Popconfirm
            title={t('btnDeleteLedger')}
            onConfirm={() => handleDelete(record.id)}
            okText={t('delete')} cancelText={t('cancel')}
          >
            <Tooltip title={t('tooltipDelete')}>
              <Button size="small" danger icon={<DeleteOutlined />} />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Row justify="space-between" align="middle" style={{ marginBottom: 14 }}>
        <Space>
          <BookOutlined style={{ color: '#1565C0', fontSize: 18 }} />
          <Title level={5} style={{ margin: 0 }}>8.1 — Ledger Master</Title>
          <Tag color="blue">{ledgers.length} ledgers</Tag>
        </Space>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={load} loading={loading}>{t('refresh')}</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}
           >{t('newLedger')}</Button>
        </Space>
      </Row>

      <Card style={{ borderRadius: 8 }} styles={{ body: { padding: 0 } }}>
        <Table
          dataSource={ledgers}
          columns={columns}
          rowKey="id" scroll={{ x: true }}
          loading={loading}
          size="small"
          pagination={{ pageSize: 20, showSizeChanger: true }}
          locale={{ emptyText: 'कोणताही ledger नाही — "New Ledger" वरून add करा' }}
        />
      </Card>

      <Modal
        title={editing ? 'Edit Ledger' : 'New Ledger'}
        open={modal}
        onCancel={() => { setModal(false); form.resetFields(); }}
        footer={null}
        width={640}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit}
          initialValues={{ isActive: true, normalBalance: 'DEBIT', openingBalance: 0 }}>

          <Row gutter={14}>
            <Col xs={24} sm={14}>
              <Form.Item name="ledgerName" label={t('ledgerName')}
                rules={[{ required: true, message: t('fillRequired') }]}>
                <Input placeholder={t('phExLedger')} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={10}>
              <Form.Item name="ledgerGroup" label={t('group')}
                rules={[{ required: true, message: t('fillRequired') }]}>
                <Select onChange={handleGroupChange} placeholder={t('selectGroup')}>
                  {LEDGER_GROUPS.map(g => (
                    <Option key={g} value={g}>
                      <Tag color={GROUP_COLOR[g]}>{g}</Tag>
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={14}>
            <Col xs={24} sm={12}>
              <Form.Item name="subGroup" label={t('subGroup')}
                rules={[{ required: true, message: t('fillRequired') }]}>
                <Select placeholder={t('selectSubGroup')} onChange={handleSubGroupChange}>
                  {subGroups.map(s => <Option key={s} value={s}>{s}</Option>)}
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="normalBalance" label={t('normalBalance')}>
                <Select>
                  <Option value="DEBIT">{t('optDrDebit')}</Option>
                  <Option value="CREDIT">{t('optCrCredit')}</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={14}>
            <Col xs={24} sm={12}>
              <Form.Item name="openingBalance" label={t('openingBalanceRs')}>
                <InputNumber style={{ width: '100%' }} min={0} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="openingDrCr" label={t('openingDrCr')}>
                <Select placeholder={t('drCr')}>
                  <Option value="DEBIT">{t('optDrDebit')}</Option>
                  <Option value="CREDIT">{t('optCrCredit')}</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          {showBank && (
            <>
              <Divider orientation="left" plain>{t('bankDetails')}</Divider>
              <Row gutter={14}>
                <Col xs={24} sm={12} md={8}>
                  <Form.Item name="bankName" label={t('bankName')}>
                    <Input placeholder={t('phBankName')} />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={8}>
                  <Form.Item name="accountNumber" label={t('accountNumber')}>
                    <Input placeholder={t('accountNoShort')} />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={8}>
                  <Form.Item name="ifscCode" label={t('ifscCode')}>
                    <Input placeholder="SBIN0001234" />
                  </Form.Item>
                </Col>
              </Row>
            </>
          )}

          <Form.Item name="description" label={t('description')}>
            <Input.TextArea rows={2} placeholder={t('phNotes')} />
          </Form.Item>

          <Form.Item name="isActive" label={t('active2')} valuePropName="checked">
            <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
          </Form.Item>

          <Divider />
          <Button type="primary" htmlType="submit" block>
            {editing ? 'Update Ledger' : 'Save Ledger'}
          </Button>
        </Form>
      </Modal>
    </div>
  );
}
