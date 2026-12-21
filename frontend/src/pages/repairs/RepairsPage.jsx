import React, { useEffect, useState } from 'react';
import {
  Card, Table, Button, Modal, Form, Input, InputNumber,
  Select, Tag, message, Typography, Row, Col
} from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';

const { Title } = Typography;
const { Option } = Select;

const STATUS_COLOR = {
  IN_PROGRESS: 'orange', COMPLETED: 'green', DELIVERED: 'default', PENDING: 'blue'
};

export default function RepairsPage() {
  const { t } = useTranslation();
  const [jobs,    setJobs]    = useState([]);
  const [modal,   setModal]   = useState(false);
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();

  const STATUS_LABEL = () => ({
    IN_PROGRESS: t('inProgress2'), COMPLETED: t('completed'),
    DELIVERED: t('delivered'), PENDING: t('booked')
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/repairs/active');
      setJobs(res.data);
    } catch { message.error(t('errRepairsLoad')); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const handleCreate = async (values) => {
    try {
      await api.post('/repairs', values);
      message.success(t('repairBooked'));
      setModal(false); form.resetFields(); load();
    } catch { message.error(t('error')); }
  };

  const updateStatus = async (id, status) => {
    try {
      await api.put(`/repairs/${id}/status?status=${status}`);
      message.success(t('statusUpdated'));
      load();
    } catch { message.error(t('error')); }
  };

  const columns = [
    { title: t('repairNo'), dataIndex: 'repairNumber', key: 'no', width: 120 },
    { title: t('customerName'), dataIndex: 'customerName', key: 'cust' },
    { title: t('mobile'), dataIndex: 'customerMobile', key: 'mob', width: 110 },
    { title: t('itemDesc'), dataIndex: 'itemDescription', key: 'item' },
    { title: t('repairDesc'), dataIndex: 'repairDescription', key: 'repair', ellipsis: true },
    { title: t('estimatedCost'), dataIndex: 'estimatedCost', key: 'cost',
      render: v => v ? `₹${Number(v).toLocaleString('en-IN')}` : '—' },
    { title: t('deliveryDate'), dataIndex: 'expectedDeliveryDate', key: 'del', width: 110 },
    {
      title: t('status'), dataIndex: 'status', key: 'status', width: 110,
      render: (v, rec) => (
        <Select value={v} size="small" style={{ width: 120 }}
          onChange={s => updateStatus(rec.id, s)}>
          {Object.entries(STATUS_LABEL()).map(([k, label]) => (
            <Option key={k} value={k}>
              <Tag color={STATUS_COLOR[k]} style={{ margin: 0 }}>{label}</Tag>
            </Option>
          ))}
        </Select>
      )
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <Title level={4} style={{ margin: 0 }}>🔧 {t('repairs')}</Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setModal(true)}
          style={{ background: '#37474F', borderColor: '#37474F' }}>
          {t('newRepairJob')}
        </Button>
      </div>

      <Card>
        <Table dataSource={jobs} columns={columns} rowKey="id" scroll={{ x: true }}
          loading={loading} size="small" pagination={{ pageSize: 15 }} />
      </Card>

      <Modal open={modal} title={t('newRepairJob')} onCancel={() => setModal(false)}
        onOk={() => form.submit()} okText={t('save')}
        okButtonProps={{ style: { background: '#37474F', borderColor: '#37474F' } }}>
        <Form form={form} layout="vertical" onFinish={handleCreate}>
          <Row gutter={8}>
            <Col xs={24} sm={12}>
              <Form.Item name="customerName" label={t('customerName')} rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="customerMobile" label={t('mobile')}>
                <Input maxLength={10} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="itemDescription" label={t('itemDesc')} rules={[{ required: true }]}>
                <Input placeholder={t('phExGoldNecklace2')} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="repairDescription" label={t('repairDesc')} rules={[{ required: true }]}>
                <Input.TextArea rows={2} placeholder={t('phRepairDesc')} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="estimatedCost" label={t('estimatedCost')}>
                <InputNumber min={0} style={{ width: '100%' }} prefix="₹" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="expectedDeliveryDate" label={t('deliveryDate')}>
                <Input placeholder={t('phDateFormat')} />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
}
