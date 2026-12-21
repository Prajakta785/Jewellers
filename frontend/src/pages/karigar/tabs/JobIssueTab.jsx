// src/pages/karigar/tabs/JobIssueTab.jsx
import React, { useState, useEffect } from 'react';
import {
  Card, Form, Input, InputNumber, Select, DatePicker, Button, Table,
  Row, Col, message, Divider, Tag, Space, Popconfirm, Typography,
} from 'antd';
import { PlusOutlined, DeleteOutlined, SendOutlined } from '@ant-design/icons';
import { karigarModuleApi } from '../../../services/api';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';

const { Option } = Select;
const { Text } = Typography;
const GOLD = '#BA7517';

const SectionTitle = ({ children }) => (
  <div style={{ fontSize: 10, fontWeight: 600, color: '#888', textTransform: 'uppercase',
    letterSpacing: '0.05em', borderBottom: '0.5px solid #eee', paddingBottom: 4, margin: '14px 0 8px' }}>
    {children}
  </div>
);

const TUNCH_MAP = { '24K': 99.9, '22K': 91.67, '18K': 75, '14K': 58.5, '925': 92.5, '999': 99.9 };
const STATUS_COLOR = { ISSUED: 'cyan', IN_PROGRESS: 'orange', RETURNED: 'green', REWORK: 'red' };

export default function JobIssueTab() {
  const { t } = useTranslation();
  const [issues,    setIssues]    = useState([]);
  const [karigars,  setKarigars]  = useState([]);
  const [loading,   setLoading]   = useState(false);
  const [submitting,setSubmitting]= useState(false);
  const [form] = Form.useForm();
  const [metalRows, setMetalRows] = useState([
    { key: 1, metalType: 'GOLD', purity: '22K', grossWeightG: 0, tunchPercent: 91.67, fineWeightG: 0, currentRatePerG: 7200, metalValueRs: 0 }
  ]);

  const load = async () => {
    setLoading(true);
    try {
      const [issR, karR] = await Promise.all([
        karigarModuleApi.getIssues(),
        karigarModuleApi.getMasters({ status: 'ACTIVE' }),
      ]);
      setIssues(Array.isArray(issR.data) ? issR.data : (issR.data?.content || []));
      setKarigars(Array.isArray(karR.data) ? karR.data : (karR.data?.content || []));
    } catch { message.error('Load failed'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const updateRow = (key, field, value) => {
    setMetalRows(prev => prev.map(r => {
      if (r.key !== key) return r;
      const upd = { ...r, [field]: value };
      if (field === 'purity') upd.tunchPercent = TUNCH_MAP[value] || upd.tunchPercent;
      if (['grossWeightG', 'tunchPercent'].includes(field)) {
        upd.fineWeightG = parseFloat(((upd.grossWeightG || 0) * (upd.tunchPercent || 0) / 100).toFixed(3));
        upd.metalValueRs = Math.round(upd.fineWeightG * (upd.currentRatePerG || 0));
      }
      if (field === 'currentRatePerG') upd.metalValueRs = Math.round((upd.fineWeightG || 0) * value);
      return upd;
    }));
  };

  const addRow = () => setMetalRows(p => [...p, {
    key: Date.now(), metalType: 'GOLD', purity: '22K',
    grossWeightG: 0, tunchPercent: 91.67, fineWeightG: 0, currentRatePerG: 7200, metalValueRs: 0,
  }]);
  const removeRow = (key) => { if (metalRows.length > 1) setMetalRows(p => p.filter(r => r.key !== key)); };

  const totalIssued = metalRows.reduce((a, r) => a + (r.grossWeightG || 0), 0);
  const totalValue  = metalRows.reduce((a, r) => a + (r.metalValueRs || 0), 0);

  const onFinish = async (values) => {
    if (!metalRows.some(r => r.grossWeightG > 0)) { message.warning('Metal weight enter करा'); return; }
    setSubmitting(true);
    try {
      await karigarModuleApi.createIssue({
        ...values,
        issueDate:          values.issueDate?.format('YYYY-MM-DD') || dayjs().format('YYYY-MM-DD'),
        expectedReturnDate: values.expectedReturnDate?.format('YYYY-MM-DD'),
        metalRows,
        totalGrossIssuedG:  parseFloat(totalIssued.toFixed(3)),
        totalMetalValueRs:  totalValue,
      });
      message.success('✅ Job Issue झाला! Job Card print करा.');
      form.resetFields();
      setMetalRows([{ key: 1, metalType: 'GOLD', purity: '22K', grossWeightG: 0, tunchPercent: 91.67, fineWeightG: 0, currentRatePerG: 7200, metalValueRs: 0 }]);
      load();
    } catch (e) { message.error(e.response?.data?.message || 'Error'); }
    finally { setSubmitting(false); }
  };

  // Metal issue table columns
  const metalCols = [
    { title: 'Sr', width: 36, render: (_, __, i) => i + 1 },
    { title: 'Metal', dataIndex: 'metalType', width: 90, render: (v, rec) => (
        <Select size="small" value={v} style={{ width: '100%' }} onChange={val => updateRow(rec.key, 'metalType', val)}>
          <Option value="GOLD">{t('gold')}</Option><Option value="SILVER">{t('silver')}</Option>
        </Select>
    )},
    { title: 'Purity', dataIndex: 'purity', width: 85, render: (v, rec) => (
        <Select size="small" value={v} style={{ width: '100%' }} onChange={val => updateRow(rec.key, 'purity', val)}>
          {['24K','22K','18K','14K','925','999'].map(p => <Option key={p}>{p}</Option>)}
        </Select>
    )},
    { title: 'Gross (g)', dataIndex: 'grossWeightG', width: 100, render: (v, rec) => (
        <InputNumber size="small" value={v} min={0} precision={3} style={{ width: '100%' }}
          onChange={val => updateRow(rec.key, 'grossWeightG', val || 0)} />
    )},
    { title: 'Tunch %', dataIndex: 'tunchPercent', width: 85, render: (v, rec) => (
        <InputNumber size="small" value={v} min={0} max={100} precision={2} style={{ width: '100%' }}
          onChange={val => updateRow(rec.key, 'tunchPercent', val || 0)} />
    )},
    { title: 'Fine (g)', dataIndex: 'fineWeightG', width: 85,
      render: v => <Text strong style={{ color: GOLD }}>{Number(v || 0).toFixed(3)}</Text> },
    { title: 'Rate ₹/g', dataIndex: 'currentRatePerG', width: 95, render: (v, rec) => (
        <InputNumber size="small" value={v} min={0} style={{ width: '100%' }}
          onChange={val => updateRow(rec.key, 'currentRatePerG', val || 0)} />
    )},
    { title: 'Value ₹', dataIndex: 'metalValueRs', width: 100, align: 'right',
      render: v => <Text strong>₹{Number(v || 0).toLocaleString('en-IN')}</Text> },
    { title: '', width: 36, render: (_, rec) =>
        <Button size="small" danger icon={<DeleteOutlined />} onClick={() => removeRow(rec.key)} /> },
  ];

  // Issue history table columns
  const issueColumns = [
    { title: 'Job No',   dataIndex: 'issueNo',            key: 'jno',  width: 110 },
    { title: 'Karigar',  dataIndex: 'karigarName',         key: 'kar' },
    { title: 'Item',     dataIndex: 'itemName',            key: 'item' },
    { title: 'Order Ref',dataIndex: 'customerOrderRef',    key: 'ref',  width: 110,
      render: v => <Text style={{ fontSize: 11 }}>{v || '—'}</Text> },
    { title: 'Issue Date', dataIndex: 'issueDate',         key: 'idate', width: 100,
      render: v => v ? dayjs(v).format('DD/MM/YYYY') : '—' },
    { title: 'Due Date', dataIndex: 'expectedReturnDate',  key: 'due',  width: 100,
      render: v => {
        if (!v) return '—';
        const overdue = dayjs().isAfter(dayjs(v));
        return <span style={{ color: overdue ? '#c62828' : 'inherit', fontWeight: overdue ? 600 : 400 }}>
          {dayjs(v).format('DD/MM/YYYY')} {overdue ? '⚠️' : ''}
        </span>;
      }},
    { title: 'Issued (g)', dataIndex: 'totalGrossIssuedG', key: 'wt',  width: 90, align: 'right',
      render: v => v ? <Text strong style={{ color: GOLD }}>{Number(v).toFixed(3)}g</Text> : '—' },
    { title: 'Value ₹',  dataIndex: 'totalMetalValueRs',   key: 'val', width: 110, align: 'right',
      render: v => v ? `₹${Number(v).toLocaleString('en-IN')}` : '—' },
    { title: 'Job Type', dataIndex: 'jobType',              key: 'jtype', width: 110,
      render: v => v ? <Tag>{v.replace('_',' ')}</Tag> : '—' },
    { title: 'Status',   dataIndex: 'status',               key: 'st',   width: 100,
      render: s => <Tag color={STATUS_COLOR[s] || 'default'}>{s || '—'}</Tag> },
  ];

  return (
    <div>
      {/* New Job Issue Form */}
      <Card title={<><SendOutlined style={{ color: GOLD }} /> New Job Issue</>}
        size="small" style={{ marginBottom: 14 }}>
        <Form form={form} onFinish={onFinish} layout="vertical" size="small">
          <SectionTitle>👷 Karigar & Job Details</SectionTitle>
          <Row gutter={8}>
            <Col xs={12} sm={8} md={6}>
              <Form.Item name="karigarId" label="Karigar" rules={[{ required: true }]}>
                <Select showSearch optionFilterProp="children"
                  onChange={(_, opt) => form.setFieldValue('karigarName', opt?.label)}>
                  {karigars.map(k => (
                    <Option key={k.id} value={k.karigarId} label={k.fullName}>
                      {k.fullName} — ₹{k.goldLabourRate || '?'}/g
                    </Option>
                  ))}
                </Select>
              </Form.Item>
              <Form.Item name="karigarName" hidden><Input /></Form.Item>
            </Col>
            <Col xs={12} sm={8} md={6}>
              <Form.Item name="jobType" label="Job Type" rules={[{ required: true }]}>
                <Select>
                  <Option value="NEW_MAKING">{t('newMaking')}</Option>
                  <Option value="REPAIR">{t('repairJobType')}</Option>
                  <Option value="RESIZE">{t('resizeJobType')}</Option>
                  <Option value="REDESIGN">{t('redesignJobType')}</Option>
                  <Option value="POLISH">{t('polishOnlyJobType')}</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col xs={12} sm={8} md={6}>
              <Form.Item name="customerOrderRef" label="Order Ref (Customer)">
                <Input placeholder="ORD-2025-034" />
              </Form.Item>
            </Col>
            <Col xs={12} sm={8} md={6}>
              <Form.Item name="expectedReturnDate" label="Expected Return Date" rules={[{ required: true }]}>
                <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
              </Form.Item>
            </Col>
          </Row>

          <SectionTitle>📦 Item to be Made</SectionTitle>
          <Row gutter={8}>
            <Col xs={24} sm={12} md={8}><Form.Item name="itemName" label="Item नाव" rules={[{ required: true }]}><Input placeholder="e.g. Gold Chain, Bridal Set" /></Form.Item></Col>
            <Col xs={24} sm={12} md={8}><Form.Item name="expectedFinalWeightG" label="Expected Final Weight (g)"><InputNumber min={0} precision={3} style={{ width: '100%' }} /></Form.Item></Col>
            <Col xs={24} sm={12} md={8}><Form.Item name="issueDate" label="Issue Date" initialValue={dayjs()}><DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" /></Form.Item></Col>
          </Row>
          <Form.Item name="designDescription" label="Design / Instructions">
            <Input.TextArea rows={2} placeholder="Design details, special instructions..." />
          </Form.Item>

          <SectionTitle>🥇 Metal Issue करा</SectionTitle>
          <Table dataSource={metalRows} columns={metalCols} rowKey="key" scroll={{ x: true }}
            pagination={false} size="small" style={{ marginBottom: 8 }} />
          <Row align="middle" style={{ marginBottom: 12 }}>
            <Col>
              <Button size="small" icon={<PlusOutlined />} onClick={addRow}>{t('addMetalRow')}</Button>
            </Col>
            <Col style={{ marginLeft: 'auto' }}>
              <Space size={16}>
                <Text strong>Total Issued: <span style={{ color: GOLD }}>{totalIssued.toFixed(3)}g</span></Text>
                <Text strong>Total Value: ₹{totalValue.toLocaleString('en-IN')}</Text>
              </Space>
            </Col>
          </Row>

          <Button type="primary" htmlType="submit" loading={submitting} icon={<SendOutlined />}
            style={{ background: GOLD, borderColor: GOLD }}>
            Issue to Karigar → Job Card
          </Button>
        </Form>
      </Card>

      {/* History */}
      <Card title="Job Issue History" size="small">
        <Table dataSource={issues} columns={issueColumns} rowKey="id"
          loading={loading} size="small" scroll={{ x: 1100 }}
          pagination={{ pageSize: 10, showTotal: t => `${t} jobs` }} />
      </Card>
    </div>
  );
}
