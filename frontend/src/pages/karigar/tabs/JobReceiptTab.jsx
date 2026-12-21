// src/pages/karigar/tabs/JobReceiptTab.jsx
import React, { useState, useEffect } from 'react';
import {
  Card, Form, Input, InputNumber, Select, Button, Table,
  Row, Col, message, Tag, Alert, Divider, Typography, Space,
} from 'antd';
import { CheckCircleOutlined, WarningOutlined } from '@ant-design/icons';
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

export default function JobReceiptTab() {
  const { t } = useTranslation();
  const [receipts,     setReceipts]     = useState([]);
  const [activeIssues, setActiveIssues] = useState([]);
  const [loading,      setLoading]      = useState(false);
  const [submitting,   setSubmitting]   = useState(false);
  const [wastageInfo,  setWastageInfo]  = useState(null);
  const [form] = Form.useForm();

  const load = async () => {
    setLoading(true);
    try {
      const [rR, iR] = await Promise.all([
        karigarModuleApi.getReceipts(),
        karigarModuleApi.getIssues({ active: 'true' }),
      ]);
      setReceipts(Array.isArray(rR.data) ? rR.data : (rR.data?.content || []));
      setActiveIssues(Array.isArray(iR.data) ? iR.data : (iR.data?.content || []));
    } catch { message.error('Load failed'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  // Auto-calculate wastage when weights change
  const onWeightChange = () => {
    const issued   = form.getFieldValue('goldIssuedGross') || 0;
    const received = form.getFieldValue('goldReceivedGross') || 0;
    if (issued > 0 && received > 0) {
      const wastage    = issued - received;
      const wastageP   = (wastage / issued) * 100;
      // Get allowed wastage from selected job
      const jobNo      = form.getFieldValue('jobIssueNo');
      const job        = activeIssues.find(j => j.issueNo === jobNo);
      const allowed    = job?.allowedWastagePercent || 5;
      const withinLimit = wastageP <= allowed;

      setWastageInfo({ wastage: wastage.toFixed(3), wastageP: wastageP.toFixed(2), allowed, withinLimit });

      // Auto-calculate labour
      const rate = job?.goldLabourRate || 0;
      if (rate > 0) {
        form.setFieldValue('netLabourPayableRs', Math.round(received * rate));
      }
    }
  };

  const onJobSelect = (jobNo) => {
    const job = activeIssues.find(j => j.issueNo === jobNo);
    if (job) {
      form.setFieldsValue({
        karigarName:    job.karigarName,
        itemName:       job.itemName,
        goldIssuedGross: job.totalGrossIssuedG || 0,
      });
      onWeightChange();
    }
  };

  const onFinish = async (values) => {
    setSubmitting(true);
    try {
      await karigarModuleApi.createReceipt({
        ...values,
        receiptDate:    dayjs().format('YYYY-MM-DD'),
        wastageGrams:   wastageInfo?.wastage,
        wastagePercent: wastageInfo?.wastageP,
        withinLimit:    wastageInfo?.withinLimit,
      });
      message.success('✅ Job Receipt saved! Stock मध्ये add झाला.');
      form.resetFields(); setWastageInfo(null); load();
    } catch (e) { message.error(e.response?.data?.message || 'Error'); }
    finally { setSubmitting(false); }
  };

  // ── Table Columns — सगळे important columns ──────────────────────────────
  const columns = [
    { title: 'Receipt No',   dataIndex: 'receiptNo',          key: 'rno',  width: 110 },
    { title: 'Job Issue No', dataIndex: 'jobIssueNo',          key: 'jno',  width: 110 },
    { title: 'Karigar',      dataIndex: 'karigarName',         key: 'kar' },
    { title: 'Item',         dataIndex: 'itemName',            key: 'item' },
    { title: 'Date',         dataIndex: 'receiptDate',         key: 'date', width: 100,
      render: v => v ? dayjs(v).format('DD/MM/YYYY') : '—' },
    { title: 'Issued (g)',   dataIndex: 'goldIssuedGross',     key: 'iss',  width: 90, align: 'right',
      render: v => v ? <Text style={{ color: GOLD }}>{Number(v).toFixed(3)}g</Text> : '—' },
    { title: 'Received (g)', dataIndex: 'goldReceivedGross',   key: 'rec',  width: 95, align: 'right',
      render: v => v ? <Text strong style={{ color: '#1B5E20' }}>{Number(v).toFixed(3)}g</Text> : '—' },
    { title: 'Wastage',      dataIndex: 'wastageGrams',        key: 'wg',   width: 80, align: 'right',
      render: v => v ? <Text style={{ color: '#c62828' }}>{Number(v).toFixed(3)}g</Text> : '—' },
    { title: 'Wastage %',    dataIndex: 'wastagePercent',      key: 'wp',   width: 90, align: 'right',
      render: (v, r) => v != null
        ? <Tag color={r.withinLimit !== false ? 'green' : 'red'}>{Number(v).toFixed(2)}%</Tag>
        : '—' },
    { title: 'Labour ₹',     dataIndex: 'netLabourPayableRs',  key: 'lab',  width: 100, align: 'right',
      render: v => v ? <Text strong style={{ color: GOLD }}>₹{Number(v).toLocaleString('en-IN')}</Text> : '—' },
    { title: 'Quality',      dataIndex: 'itemCondition',       key: 'qc',   width: 100,
      render: v => <Tag color={v === 'GOOD' ? 'green' : v === 'REJECTED' ? 'red' : 'orange'}>{v || '—'}</Tag> },
    { title: 'Disposed To',  dataIndex: 'disposition',         key: 'disp', width: 110,
      render: v => <Tag color={v === 'STOCK' ? 'blue' : v === 'REWORK' ? 'orange' : 'purple'}>{v || '—'}</Tag> },
    { title: 'HUID',         dataIndex: 'huidAssigned',        key: 'huid', width: 75,
      render: v => v ? <Text code style={{ fontSize: 10 }}>{v}</Text> : '—' },
    { title: 'Remarks',      dataIndex: 'remarks',             key: 'rem',
      render: v => <Text type="secondary" style={{ fontSize: 11 }}>{v || '—'}</Text> },
  ];

  return (
    <div>
      <Card title={<><CheckCircleOutlined style={{ color: GOLD }} /> Record Job Receipt</>}
        size="small" style={{ marginBottom: 14 }}>
        <Form form={form} onFinish={onFinish} layout="vertical" size="small">

          <SectionTitle>📋 Job Select करा</SectionTitle>
          <Row gutter={8}>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="jobIssueNo" label="Job Issue No" rules={[{ required: true }]}>
                <Select showSearch optionFilterProp="children"
                  placeholder="Job select करा" onChange={onJobSelect}>
                  {activeIssues.map(ji => (
                    <Option key={ji.issueNo} value={ji.issueNo}>
                      {ji.issueNo} — {ji.karigarName} — {ji.itemName}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}><Form.Item name="karigarName" label="Karigar"><Input disabled /></Form.Item></Col>
            <Col xs={24} sm={12} md={8}><Form.Item name="itemName" label="Item"><Input disabled /></Form.Item></Col>
          </Row>

          <SectionTitle>⚖️ Weight — Wastage Calculate होईल</SectionTitle>
          <Row gutter={8}>
            <Col xs={12} sm={8} md={6}>
              <Form.Item name="goldIssuedGross" label="Gold Issued (g)" rules={[{ required: true }]}>
                <InputNumber min={0} precision={3} style={{ width: '100%' }}
                  onChange={onWeightChange} />
              </Form.Item>
            </Col>
            <Col xs={12} sm={8} md={6}>
              <Form.Item name="goldReceivedGross" label="Gold Received (g)" rules={[{ required: true }]}>
                <InputNumber min={0} precision={3} style={{ width: '100%' }}
                  onChange={onWeightChange} />
              </Form.Item>
            </Col>
            <Col xs={12} sm={8} md={6}>
              <Form.Item name="netLabourPayableRs" label="Labour Amount ₹">
                <InputNumber min={0} precision={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col xs={12} sm={8} md={6}>
              <Form.Item name="penaltyRs" label="Penalty ₹ (Excess Wastage)" initialValue={0}>
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          {/* Wastage Alert */}
          {wastageInfo && (
            <Alert
              type={wastageInfo.withinLimit ? 'success' : 'error'}
              icon={wastageInfo.withinLimit ? <CheckCircleOutlined /> : <WarningOutlined />}
              message={
                wastageInfo.withinLimit
                  ? `✅ Wastage: ${wastageInfo.wastage}g (${wastageInfo.wastageP}%) — Allowed ${wastageInfo.allowed}% च्या आत`
                  : `⚠️ Excess Wastage! ${wastageInfo.wastage}g (${wastageInfo.wastageP}%) — Allowed ${wastageInfo.allowed}% पेक्षा जास्त → Penalty apply करा`
              }
              style={{ marginBottom: 10 }}
            />
          )}

          <SectionTitle>✅ Quality Check</SectionTitle>
          <Row gutter={8}>
            <Col xs={12} sm={8} md={6}>
              <Form.Item name="itemCondition" label="Item Condition" rules={[{ required: true }]}>
                <Select>
                  <Option value="GOOD">{t('jobConditionGood')}</Option>
                  <Option value="MINOR_DEFECT">{t('jobConditionMinor')}</Option>
                  <Option value="MAJOR_DEFECT">{t('jobConditionMajor')}</Option>
                  <Option value="REJECTED">{t('jobConditionRejected')}</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col xs={12} sm={8} md={6}>
              <Form.Item name="disposition" label="माल कुठे जाईल" rules={[{ required: true }]} initialValue="STOCK">
                <Select>
                  <Option value="STOCK">{t('addToStockAction')}</Option>
                  <Option value="REWORK">{t('sendForReworkAction')}</Option>
                  <Option value="CUSTOMER">{t('directToCustomerAction')}</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col xs={12} sm={8} md={6}>
              <Form.Item name="huidAssigned" label="HUID (6 digits)">
                <Input maxLength={6} placeholder="AB1234" style={{ textTransform: 'uppercase' }} />
              </Form.Item>
            </Col>
            <Col xs={12} sm={8} md={6}>
              <Form.Item name="remarks" label="Remarks">
                <Input placeholder="Notes..." />
              </Form.Item>
            </Col>
          </Row>

          <Button type="primary" htmlType="submit" loading={submitting}
            icon={<CheckCircleOutlined />}
            style={{ background: GOLD, borderColor: GOLD }}>
            Accept Job → Stock Add
          </Button>
        </Form>
      </Card>

      <Card title="Job Receipt History" size="small">
        <Table dataSource={receipts} columns={columns} rowKey="id"
          loading={loading} size="small" scroll={{ x: 1400 }}
          pagination={{ pageSize: 10, showTotal: t => `${t} receipts` }} />
      </Card>
    </div>
  );
}
