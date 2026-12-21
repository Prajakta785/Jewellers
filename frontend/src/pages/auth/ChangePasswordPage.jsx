import { useTranslation } from 'react-i18next';
// src/pages/auth/ChangePasswordPage.jsx
// WARN FIX: Mandatory password change page for first-login users (mustChangePassword = true)
import React, { useState } from 'react';
import { Form, Input, Button, Card, Typography, message, Alert } from 'antd';
import { LockOutlined, SafetyOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { logout } from '../../store/slices/authSlice';
import api from '../../services/api';

const { Title, Text } = Typography;

export default function ChangePasswordPage() {
  const { t } = useTranslation();

  const [loading, setLoading]   = useState(false);
  const [form]                   = Form.useForm();
  const navigate                 = useNavigate();
  const dispatch                 = useDispatch();

  const onFinish = async (values) => {
    setLoading(true);
    try {
      await api.post('/auth/change-password', {
        currentPassword: values.currentPassword,
        newPassword:     values.newPassword,
      });
      message.success('Password changed successfully! Please log in with your new password.');
      // Log out and redirect to login — user logs in fresh with new password
      dispatch(logout());
      navigate('/login', { replace: true });
    } catch (err) {
      const errMsg = err.response?.data?.error || 'Password change failed. Please try again.';
      message.error(errMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)',
    }}>
      <Card style={{ width: '100%', maxWidth: 420, borderRadius: 12, boxShadow: '0 8px 32px rgba(0,0,0,0.3)' }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div style={{
            width: 56, height: 56, borderRadius: '50%',
            background: '#fff3cd', display: 'inline-flex',
            alignItems: 'center', justifyContent: 'center', marginBottom: 12,
          }}>
            <SafetyOutlined style={{ fontSize: 28, color: '#B8860B' }} />
          </div>
          <Title level={3} style={{ margin: 0 }}>{t('passwordChangeRequired')}</Title>
          <Text type="secondary">आपण default password वापरत आहात. Security साठी आत्ता नवीन password set करा.</Text>
        </div>

        <Alert
          type="warning"
          showIcon
          message="Default password detected"
          description="You are using a temporary default password. You must set a personal password to continue."
          style={{ marginBottom: 20 }}
        />

        <Form form={form} layout="vertical" onFinish={onFinish} requiredMark={false}>
          <Form.Item
            label="Current Password (default)"
            name="currentPassword"
            rules={[{ required: true, message: 'Current password is required' }]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="Enter current / default password" />
          </Form.Item>

          <Form.Item
            label="New Password"
            name="newPassword"
            rules={[
              { required: true, message: 'New password is required' },
              { min: 8, message: 'Password must be at least 8 characters' },
              {
                pattern: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
                message: 'Must include uppercase, lowercase and a number',
              },
            ]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="Minimum 8 characters" />
          </Form.Item>

          <Form.Item
            label="Confirm New Password"
            name="confirmPassword"
            dependencies={['newPassword']}
            rules={[
              { required: true, message: 'Please confirm your password' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('newPassword') === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('Passwords do not match'));
                },
              }),
            ]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="Repeat new password" />
          </Form.Item>

          <Button
            type="primary"
            htmlType="submit"
            loading={loading}
            block
            size="large"
            style={{ background: '#B8860B', borderColor: '#B8860B', marginTop: 8 }}
          >
            Set New Password
          </Button>
        </Form>
      </Card>
    </div>
  );
}
