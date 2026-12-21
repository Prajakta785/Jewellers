// src/pages/settings/tabs/BackupTab.jsx
import React, { useEffect, useState } from 'react';
import {
  Card, Form, Select, Switch, Button, Row, Col, Table, Tag,
  message, Spin, Alert, InputNumber,
} from 'antd';
import { SaveOutlined, CloudUploadOutlined, DownloadOutlined, ReloadOutlined } from '@ant-design/icons';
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

export default function BackupTab() {
  const [form] = Form.useForm();
  const { t } = useTranslation();
  const user    = useSelector((s) => s.auth.user);
  const isAdmin = user?.roles?.some(r => ['OWNER'].includes(r));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving]   = useState(false);
  const [backupLog, setBackupLog] = useState([]);
  const [backupStats, setBackupStats] = useState([]);

  useEffect(() => {
    Promise.all([
      settingsApi.get(),
      settingsApi.getBackupLog().catch(() => ({ data: [] })),
      settingsApi.getBackupStats().catch(() => ({ data: [] })),
    ]).then(([settRes, logRes, statsRes]) => {
      form.setFieldsValue(settRes.data);
      setBackupLog(logRes.data || []);
      setBackupStats(statsRes.data || []);
    }).catch(() => message.error(t('errLoadGeneric')))
      .finally(() => setLoading(false));
  }, []);

  const onSave = async (values) => {
    setSaving(true);
    try {
      await settingsApi.save(values);
      message.success(t('saved'));
    } catch { message.error(t('errSaveGeneric')); }
    finally { setSaving(false); }
  };

  const handleTriggerBackup = async () => {
    setSaving(true);
    try {
      await settingsApi.triggerBackup();
      message.success(t('backupTriggered') || 'Backup triggered successfully');
      const logRes = await settingsApi.getBackupLog().catch(() => ({ data: [] }));
      setBackupLog(logRes.data || []);
    } catch { message.error(t('errBackupFailed') || 'Backup failed'); }
    finally { setSaving(false); }
  };

  const handleDownload = async (fileName) => {
    try {
      const res = await settingsApi.downloadBackup(fileName || 'latest');
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', fileName || `backup-${new Date().toISOString().slice(0,10)}.zip`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch { message.error(t('errDownloadFailed') || 'Download failed'); }
  };

  const logCols = [
    { title: t('date'), dataIndex: 'date' },
    { title: t('time'), dataIndex: 'time' },
    { title: t('type'), dataIndex: 'type', render: v => <Tag color="blue" style={{ fontSize: 10 }}>{v}</Tag> },
    { title: t('storage'), dataIndex: 'storage' },
    {
      title: t('status'), dataIndex: 'status',
      render: v => <Tag color={v === 'Success' ? 'green' : 'red'} style={{ fontSize: 10 }}>{v}</Tag>
    },
    {
      title: t('filePath') || 'File', dataIndex: 'filePath',
      render: v => v ? <span style={{ fontSize: 10, color: '#888', fontFamily: 'monospace' }}>{v}</span> : '—'
    },
  ];

  const statsCols = [
    { title: t('dataCategory') || 'Collection', dataIndex: 'label', ellipsis: true },
    { title: 'Documents', dataIndex: 'documents', align: 'right',
      render: v => <span style={{ fontFamily: 'monospace' }}>{Number(v).toLocaleString()}</span> },
    { title: t('included') || 'Included', align: 'center',
      render: () => <Tag color="green" style={{ fontSize: 10 }}>{t('yes')}</Tag> },
  ];

  if (loading) return <Spin style={{ display: 'block', marginTop: 40 }} />;

  return (
    <Form form={form} layout="vertical" onFinish={onSave}>
      <Alert
        message={t('alertBackup')}
        type="info" showIcon style={{ marginBottom: 10, fontSize: 11 }}
      />

      <Card size="small" style={{ marginBottom: 10 }}>
        <SectionTitle>{t('backupConfig')}</SectionTitle>
        <Row gutter={8}>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="backupSchedule" label={t('autoBackupSchedule')} style={{ marginBottom: 6 }}>
              <Select>
                <Option value="DAILY">{t('optDaily')}</Option>
                <Option value="WEEKLY">{t('optWeekly')}</Option>
                <Option value="MONTHLY">{t('monthly')}</Option>
              </Select>
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="backupPrimaryStorage" label={t('primaryStorage')} style={{ marginBottom: 6 }}>
              <Select>
                <Option value="CLOUD">{t('optGehnaCloud')}</Option>
                <Option value="S3">{t('amazonS3')}</Option>
                <Option value="GDRIVE">{t('googleDrive')}</Option>
              </Select>
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="backupRetention" label={t('retentionPeriod')} style={{ marginBottom: 6 }}>
              <Select>
                <Option value="30_DAYS">30 Days</Option>
                <Option value="90_DAYS">90 Days</Option>
                <Option value="180_DAYS">180 Days</Option>
                <Option value="1_YEAR">1 Year</Option>
                <Option value="FOREVER">{t('optForever')}</Option>
              </Select>
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="localBackupEnabled" label={t('localBackupAlso')} valuePropName="checked" style={{ marginBottom: 6 }}>
              <Switch checkedChildren={t('yes') || "Yes"} unCheckedChildren={t('no') || "No"} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="backupEmailAlert" label={t('emailAlertBackup')} valuePropName="checked" style={{ marginBottom: 6 }}>
              <Switch checkedChildren={t('yes') || "Yes"} unCheckedChildren={t('no') || "No"} />
            </Form.Item>
          </Col>
        </Row>
        <div style={{ background: '#f5f5f5', borderRadius: 4, padding: '6px 10px', fontSize: 11, color: '#666' }}>
          🔒 {t('encryptionAES') || 'Encryption: AES 256-bit — always on, cannot disable'}
        </div>
      </Card>

      {/* What gets backed up — real collection stats from MongoDB */}
      <Card size="small" style={{ marginBottom: 10 }}
        title={<span style={{ fontSize: 12, fontWeight: 600 }}>{t('secBackedUp')}</span>}
      >
        <Table scroll={{ x: true }}
          dataSource={backupStats}
          columns={statsCols}
          rowKey="collection"
          pagination={{ pageSize: 15, hideOnSinglePage: true }}
          size="small"
          locale={{ emptyText: t('noCollectionData') || 'No collection data available' }}
        />
      </Card>

      {/* Backup Log */}
      <Card size="small" style={{ marginBottom: 10 }}
        title={<span style={{ fontSize: 12, fontWeight: 600 }}>{t('recentBackupLog')}</span>}
      >
        <Table dataSource={backupLog} columns={logCols} rowKey="date" scroll={{ x: true }} pagination={{ pageSize: 10, hideOnSinglePage: true }} size="small" locale={{ emptyText: t('noBackupLog') }} />
      </Card>

      <div style={{ display: 'flex', gap: 8, paddingTop: 8, borderTop: '0.5px solid #eee' }}>
        <Button type="primary" htmlType="submit" loading={saving} disabled={!isAdmin} icon={<SaveOutlined />}
          style={{ background: accent, borderColor: accent }}>{t('saveBackupSettings')}</Button>
        <Button icon={<CloudUploadOutlined />} loading={saving} onClick={handleTriggerBackup}>
          {t('triggerBackupNow') || 'Trigger Backup Now'}
        </Button>
        <Button icon={<DownloadOutlined />} onClick={() => handleDownload('latest')}>
          {t('downloadBackup')}
        </Button>
        <Button icon={<ReloadOutlined />}>{t('restoreFromBackup') || 'Restore From Backup'}</Button>
      </div>
    </Form>
  );
}
