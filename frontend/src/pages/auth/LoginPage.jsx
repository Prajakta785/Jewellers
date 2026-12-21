// src/pages/auth/LoginPage.jsx
import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate }              from 'react-router-dom';
import { loginUser }                from '../../store/slices/authSlice';
import { useTranslation }           from 'react-i18next';
import { Form, Input, Button, Typography, Alert, Segmented } from 'antd';
import { LockOutlined, UserOutlined, ShopOutlined } from '@ant-design/icons';

const { Title, Text } = Typography;

export default function LoginPage() {
  const dispatch  = useDispatch();
  const navigate  = useNavigate();
  const { t, i18n } = useTranslation();
  const { loading, error } = useSelector((s) => s.auth);
  const [lang, setLang] = useState(i18n.language || 'en');

  const onFinish = async (values) => {
    const result = await dispatch(loginUser(values));
    if (loginUser.fulfilled.match(result)) {
      if (result.payload?.mustChangePassword) {
        navigate('/change-password', { replace: true });
      } else {
        navigate('/');
      }
    }
  };

  const handleLangChange = (val) => {
    setLang(val);
    i18n.changeLanguage(val);
    localStorage.setItem('erp_lang', val);
  };

  return (
    <div style={{ minHeight: '100dvh', background: '#f5efe6', fontFamily: "'Outfit', sans-serif", display: 'flex', flexDirection: 'column' }}>
      {/* Top Maroon Banner */}
      <div className="login-top-banner" style={{
        background: 'linear-gradient(135deg, #4a0e17 0%, #2d070d 100%)',
        padding: '24px 20px 96px',
        position: 'relative',
        overflow: 'hidden',
        textAlign: 'center',
        borderBottom: '2px solid rgba(212, 175, 55, 0.35)',
      }}>
        {/* Subtle Gold Sunburst Rays */}
        <div className="login-card-box" style={{
          position: 'absolute', inset: 0, pointerEvents: 'none',
          background: 'repeating-conic-gradient(from 0deg at 50% 42%, rgba(212, 175, 55, 0.07) 0deg 6deg, transparent 6deg 18deg)',
          maskImage: 'radial-gradient(circle at 50% 42%, rgba(0,0,0,0.9) 0%, transparent 72%)',
          WebkitMaskImage: 'radial-gradient(circle at 50% 42%, rgba(0,0,0,0.9) 0%, transparent 72%)',
        }} />
        {/* Subtle Gold Geometric Grid */}
        <div className="login-card-box" style={{
          position: 'absolute', inset: 0, pointerEvents: 'none',
          backgroundImage: 'linear-gradient(rgba(212, 175, 55, 0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(212, 175, 55, 0.06) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }} />
        {/* Left & Right Dark Gold Art-Deco Diamond Lines */}
        <div className="login-card-box" style={{
          position: 'absolute', top: '-40px', left: '-40px', width: 220, height: 220, pointerEvents: 'none',
          border: '2px solid rgba(184, 134, 11, 0.55)', transform: 'rotate(45deg)',
        }} />
        <div className="login-card-box" style={{
          position: 'absolute', top: '-10px', left: '-10px', width: 160, height: 160, pointerEvents: 'none',
          border: '2px solid rgba(154, 114, 21, 0.45)', transform: 'rotate(45deg)',
        }} />
        <div className="login-card-box" style={{
          position: 'absolute', top: '-40px', right: '-40px', width: 220, height: 220, pointerEvents: 'none',
          border: '2px solid rgba(184, 134, 11, 0.55)', transform: 'rotate(45deg)',
        }} />
        <div className="login-card-box" style={{
          position: 'absolute', top: '-10px', right: '-10px', width: 160, height: 160, pointerEvents: 'none',
          border: '2px solid rgba(154, 114, 21, 0.45)', transform: 'rotate(45deg)',
        }} />

        {/* Language Switcher Top-Right */}
        <div className="login-card-box" style={{ position: 'relative', zIndex: 2, display: 'flex', justifyContent: 'flex-end', maxWidth: 1100, margin: '0 auto 12px' }}>
          <Segmented
            size="small"
            value={lang}
            onChange={handleLangChange}
            options={[
              { label: 'EN', value: 'en' },
              { label: 'हि', value: 'hi' },
              { label: 'म',  value: 'mr' },
            ]}
          />
        </div>

        {/* Brand Logo & Title */}
        <div className="login-banner-content" style={{ position: 'relative', zIndex: 2 }}>
          <div className="login-logo-float" style={{
            width: 58, height: 58, borderRadius: 14,
            background: 'rgba(212, 175, 55, 0.14)',
            border: '1px solid rgba(212, 175, 55, 0.5)',
            boxShadow: '0 0 24px rgba(212, 175, 55, 0.2)',
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            marginBottom: 12,
          }}>
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#d4af37" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 3h12l4 6-10 13L2 9z" />
              <path d="M2 9h20" />
              <path d="M12 22L8 9l4-6 4 6-4 13z" />
            </svg>
          </div>
          <Title level={2} style={{ color: '#d4af37', margin: 0, fontFamily: 'Outfit, sans-serif', fontWeight: 700, letterSpacing: 1 }}>
            SUVARNA JEWELLERS
          </Title>
          <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 13, letterSpacing: 2, textTransform: 'uppercase' }}>
            Jewellery ERP
          </Text>
        </div>
      </div>

      {/* Floating Login Card */}
      <div className="login-card-anim" style={{ padding: '0 16px 40px', marginTop: -68, position: 'relative', zIndex: 3, flex: 1, overflow: 'hidden' }}>
        {/* Bottom-Left & Bottom-Right Subtle Dark Gold Geometric Accents */}
        <div className="login-card-box" style={{
          position: 'absolute', bottom: '-60px', left: '-60px', width: 220, height: 220, pointerEvents: 'none',
          border: '1.5px solid rgba(154, 114, 21, 0.22)', transform: 'rotate(45deg)',
        }} />
        <div className="login-card-box" style={{
          position: 'absolute', bottom: '-30px', left: '-30px', width: 150, height: 150, pointerEvents: 'none',
          border: '1.5px solid rgba(184, 134, 11, 0.16)', transform: 'rotate(45deg)',
        }} />
        <div className="login-card-box" style={{
          position: 'absolute', bottom: '-60px', right: '-60px', width: 220, height: 220, pointerEvents: 'none',
          border: '1.5px solid rgba(154, 114, 21, 0.22)', transform: 'rotate(45deg)',
        }} />
        <div className="login-card-box" style={{
          position: 'absolute', bottom: '-30px', right: '-30px', width: 150, height: 150, pointerEvents: 'none',
          border: '1.5px solid rgba(184, 134, 11, 0.16)', transform: 'rotate(45deg)',
        }} />
        <div className="login-card-box" style={{
          maxWidth: 420,
          margin: '0 auto',
          position: 'relative',
          zIndex: 2,
          background: '#ffffff',
          borderRadius: 14,
          borderTop: '4px solid #c59b38',
          boxShadow: '0 16px 40px rgba(74, 14, 23, 0.14)',
          padding: '28px 24px',
        }}>
          <div className="login-card-box" style={{ textAlign: 'center', marginBottom: 24 }}>
            <Title level={3} style={{ margin: '0 0 4px', color: '#4a0e17', fontFamily: 'Outfit, sans-serif', fontWeight: 700 }}>
              Welcome Back
            </Title>
            <Text style={{ color: '#64748b', fontSize: 13 }}>
              Please enter your credentials to access your dashboard.
            </Text>
          </div>

          {error && (
            <Alert
              message={error === 'invalidCredentials' ? 'Invalid username or password.' : (t(error) || error)}
              type="error"
              showIcon
              style={{ marginBottom: 20, borderRadius: 8 }}
            />
          )}

          <Form layout="vertical" onFinish={onFinish} size="large" requiredMark={false}>
            <Form.Item
              name="username"
              label={<span style={{ fontWeight: 600, color: '#1e293b' }}>{t('username')}</span>}
              rules={[{ required: true, message: t('usernameRequired') || 'Please enter your username' }]}
            >
              <Input
                prefix={<UserOutlined style={{ color: '#94a3b8' }} />}
                placeholder="Enter your username"
                style={{ borderRadius: 8 }}
              />
            </Form.Item>

            <Form.Item
              name="password"
              label={<span style={{ fontWeight: 600, color: '#1e293b' }}>{t('password')}</span>}
              rules={[{ required: true, message: 'Please enter your password' }]}
            >
              <Input.Password
                prefix={<LockOutlined style={{ color: '#94a3b8' }} />}
                placeholder="Enter your password"
                style={{ borderRadius: 8 }}
              />
            </Form.Item>

            <Form.Item style={{ marginBottom: 12, marginTop: 8 }}>
              <Button
                type="primary"
                htmlType="submit"
                loading={loading}
                block
                style={{ height: 46, borderRadius: 8, fontWeight: 600, fontSize: 15 }}
              >
                {t('login')}
              </Button>
            </Form.Item>
          </Form>

          <div className="login-card-box" style={{ textAlign: 'center', marginTop: 12 }}>
            <Text style={{ color: '#94a3b8', fontSize: 12 }}>
              Secure connection powered by Jewellery ERP
            </Text>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes loginFadeDown {
          from { opacity: 0; transform: translateY(-16px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes loginSlideUp {
          from { opacity: 0; transform: translateY(24px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes loginFloat {
          0%, 100% { transform: translateY(0); }
          50%      { transform: translateY(-5px); }
        }
        .login-banner-content {
          animation: loginFadeDown 0.6s ease-out both;
        }
        .login-logo-float {
          animation: loginFloat 3.2s ease-in-out infinite;
        }
        .login-card-anim {
          animation: loginSlideUp 0.65s ease-out 0.1s both;
        }
        @media (max-width: 576px) {
          .login-top-banner {
            padding: 18px 14px 74px !important;
          }
          .login-card-anim {
            margin-top: -52px !important;
            padding: 0 12px 24px !important;
          }
          .login-card-box {
            padding: 22px 16px !important;
          }
        }
      `}</style>
    </div>
  );
}
