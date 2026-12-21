// src/pages/settings/tabs/NotificationsTab.jsx
import React, { useEffect, useState } from 'react';
import {
  Card, Form, Select, Switch, InputNumber, Button, Row, Col, Table, Tag,
  message, Spin,
} from 'antd';
import { SaveOutlined, BellOutlined, ClearOutlined } from '@ant-design/icons';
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

const ALERT_EVENTS = [
  { event: 'Large Sale',               trigger: 'Invoice above ₹5 Lakh',         channel: 'SMS + Email',      priority: 'High',   who: 'Owner only' },
  { event: 'Cash Sale above 2 Lakh',   trigger: 'PAN mandatory — system alert',   channel: 'In-app + Email',   priority: 'High',   who: 'Owner + Accountant' },
  { event: 'Stock Low Alert',          trigger: 'Category below minimum level',    channel: 'In-app + SMS',     priority: 'Medium', who: 'Owner + Manager' },
  { event: 'Girvi Overdue',            trigger: 'Loan past due date',             channel: 'SMS',              priority: 'High',   who: 'Owner + Manager' },
  { event: 'Invoice Deleted by Staff', trigger: 'Any invoice deleted',            channel: 'SMS + Email',      priority: 'High',   who: 'Owner only' },
  { event: 'Invoice Amount Edited',    trigger: 'Amount changed after save',      channel: 'In-app',           priority: 'Medium', who: 'Owner + Manager' },
  { event: 'New Girvi Created',        trigger: 'Every new loan',                 channel: 'In-app',           priority: 'Low',    who: 'Owner' },
  { event: 'Staff Login After Hours',  trigger: 'Login after 8PM / before 8AM',  channel: 'SMS',              priority: 'Medium', who: 'Owner only' },
  { event: 'Failed Login x3',          trigger: '3 wrong password attempts',      channel: 'SMS + Email',      priority: 'High',   who: 'Owner only' },
  { event: 'Backup Failed',            trigger: 'Nightly backup unsuccessful',    channel: 'SMS + Email',      priority: 'High',   who: 'Owner + Admin' },
  { event: 'Daily Sales Summary',      trigger: 'Every evening 7PM',             channel: 'In-app',           priority: 'Info',   who: 'Owner' },
  { event: 'Monthly Report',           trigger: '1st of every month',            channel: 'Email',            priority: 'Info',   who: 'Owner + CA' },
  { event: 'BIS License Expiry',       trigger: '30 days before expiry',         channel: 'SMS + Email',      priority: 'High',   who: 'Owner only' },
  { event: 'Gold Rate Big Move',       trigger: 'Gold moves ₹100+ in one day',   channel: 'In-app',           priority: 'Medium', who: 'Owner + Manager' },
];

// Notification log loaded from backend

const priorityColor = { High: 'red', Medium: 'orange', Low: 'green', Info: 'blue' };
const statusColor   = { Read: 'green', Seen: 'green', Unread: 'red' };

export default function NotificationsTab() {
  const [form] = Form.useForm();
  const { t } = useTranslation();
  const user    = useSelector((s) => s.auth.user);
  const isAdmin = user?.roles?.some(r => ['OWNER'].includes(r));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving]   = useState(false);
  const [recentNotif, setRecentNotif] = useState([]);

  useEffect(() => {
    Promise.all([
      settingsApi.get(),
      settingsApi.getNotifLog().catch(() => ({ data: [] })),
    ]).then(([settRes, logRes]) => {
      form.setFieldsValue(settRes.data);
      setRecentNotif(logRes.data || []);
    }).catch(() => message.error(t('errLoadGeneric')))
      .finally(() => setLoading(false));
  }, []);

  const onSave = async (values) => {
    setSaving(true);
    try {
      await settingsApi.saveNotifications(values);
      message.success(t('saved'));
    } catch { message.error(t('errSaveGeneric')); }
    finally { setSaving(false); }
  };

  const alertCols = [
    { title: t('alertEvent'), dataIndex: 'event', render: v => <b style={{ fontSize: 11 }}>{v}</b> },
    { title: t('triggerCondition'), dataIndex: 'trigger', render: v => <span style={{ fontSize: 11, color: '#666' }}>{v}</span> },
    { title: t('channel'), dataIndex: 'channel', render: v => <Tag color="blue" style={{ fontSize: 10 }}>{v}</Tag> },
    { title: t('priorityCol'), dataIndex: 'priority', render: v => <Tag color={priorityColor[v]} style={{ fontSize: 10 }}>{v}</Tag> },
    { title: t('who'), dataIndex: 'who', render: v => <span style={{ fontSize: 10, color: '#666' }}>{v}</span> },
  ];

  const recentCols = [
    { title: t('time'), dataIndex: 'time', render: v => <span style={{ fontSize: 11, color: '#666' }}>{v}</span> },
    { title: t('alertType'), dataIndex: 'type', render: v => <b style={{ fontSize: 11 }}>{v}</b> },
    { title: t('message'), dataIndex: 'message' },
    { title: t('channel'), dataIndex: 'channel', render: v => <Tag color="blue" style={{ fontSize: 10 }}>{v}</Tag> },
    { title: t('status'), dataIndex: 'status', render: v => <Tag color={statusColor[v] || 'orange'} style={{ fontSize: 10 }}>{v}</Tag> },
  ];

  if (loading) return <Spin style={{ display: 'block', marginTop: 40 }} />;

  return (
    <Form form={form} layout="vertical" onFinish={onSave}>
      {/* Channels */}
      <Card size="small" style={{ marginBottom: 10 }}>
        <SectionTitle>{t('notificationChannels')}</SectionTitle>
        <Row gutter={8}>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="emailNotifications" label={t('emailNotifications')} style={{ marginBottom: 6 }}>
              <Select>
                <Option value="ALL">{t('optAll')}</Option>
                <Option value="CRITICAL">{t('optCriticalOnly')}</Option>
                <Option value="NONE">{t('no')}</Option>
              </Select>
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="smsNotifications" label={t('smsNotifications')} style={{ marginBottom: 6 }}>
              <Select>
                <Option value="ALL">{t('optAll')}</Option>
                <Option value="CRITICAL">{t('optCriticalOnly')}</Option>
                <Option value="NONE">{t('no')}</Option>
              </Select>
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="mobilePushEnabled" label={t('mobilePush')} valuePropName="checked" style={{ marginBottom: 6 }}>
              <Switch checkedChildren={t('enabled') || "Enabled"} unCheckedChildren={t('off') || "Off"} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="largeSaleAlertAmount" label={t('largeSaleAlert')} style={{ marginBottom: 6 }}>
              <InputNumber min={0} style={{ width: '100%' }} formatter={v => `₹ ${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="cashSaleAlertAmount" label={t('cashSaleAlert')} style={{ marginBottom: 6 }}>
              <InputNumber min={0} style={{ width: '100%' }} formatter={v => `₹ ${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} />
            </Form.Item>
          </Col>
        </Row>
      </Card>

      {/* Alert Events */}
      <Card size="small" style={{ marginBottom: 10 }}
        title={<span style={{ fontSize: 12, fontWeight: 600 }}><BellOutlined /> {t('alertEventConfigTitle') || 'Alert Event Configuration'}</span>}
      >
        <Table dataSource={ALERT_EVENTS} columns={alertCols} rowKey="event" scroll={{ x: true }} pagination={false} size="small" />
      </Card>

      {/* Daily Summary */}
      <Card size="small" style={{ marginBottom: 10 }}>
        <SectionTitle>{t('secDailySummary')}</SectionTitle>
        <Row gutter={8}>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="dailySummaryTime" label={t('dailySummaryTime')} style={{ marginBottom: 6 }}>
              <Select>
                <Option value="17:00">5:00 PM</Option>
                <Option value="18:00">6:00 PM</Option>
                <Option value="19:00">7:00 PM</Option>
                <Option value="20:00">8:00 PM</Option>
              </Select>
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="monthlyReportDay" label={t('monthlyReportDay')} style={{ marginBottom: 6 }}>
              <Select>
                <Option value="1">1st of month</Option>
                <Option value="5">5th of month</Option>
              </Select>
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="monthlyReportFormat" label={t('monthlyReportFormat')} style={{ marginBottom: 6 }}>
              <Select>
                <Option value="PDF">{t('pdf')}</Option>
                <Option value="EXCEL">{t('excelCap')}</Option>
                <Option value="BOTH">{t('optBoth')}</Option>
              </Select>
            </Form.Item>
          </Col>
        </Row>
      </Card>

      {/* Recent Notif Log */}
      <Card size="small" style={{ marginBottom: 10 }}
        title={<span style={{ fontSize: 12, fontWeight: 600 }}>{t('recentNotifLog')}</span>}
      >
        <Table dataSource={recentNotif} columns={recentCols} rowKey="time" scroll={{ x: true }} pagination={{ pageSize: 10, hideOnSinglePage: true }} size="small" locale={{ emptyText: t('noNotifLog') }} />
      </Card>

      <div style={{ display: 'flex', gap: 8, paddingTop: 8, borderTop: '0.5px solid #eee' }}>
        <Button type="primary" htmlType="submit" loading={saving} disabled={!isAdmin} icon={<SaveOutlined />}
          style={{ background: accent, borderColor: accent }}>{t('saveNotificationSettings')}</Button>
        <Button icon={<BellOutlined />} onClick={() => {
          settingsApi.testSms({}).then(() => message.success('Test alert sent'))
            .catch(() => message.error('Test failed — check SMS config'));
        }}>{t('testAllAlerts')}</Button>
        <Button icon={<ClearOutlined />} onClick={() => {
          setRecentNotif([]);
          message.success(t('cleared') || 'Notification log cleared (display only)');
        }}>{t('clearAll')}</Button>
      </div>
    </Form>
  );
}
