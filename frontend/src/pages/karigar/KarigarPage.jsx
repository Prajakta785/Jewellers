// src/pages/karigar/KarigarPage.jsx
import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Typography, Tag } from 'antd';
import { ReconciliationOutlined } from '@ant-design/icons';

import KarigarMasterTab  from './tabs/KarigarMasterTab';
import JobIssueTab       from './tabs/JobIssueTab';
import JobReceiptTab     from './tabs/JobReceiptTab';
import KarigarPaymentTab from './tabs/KarigarPaymentTab';
import { useTranslation } from 'react-i18next';

const { Title } = Typography;

export default function KarigarPage() {
  const { t } = useTranslation();
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <div style={{
          width: 40, height: 40, borderRadius: 8, background: '#BA7517',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: '#fff', fontSize: 18, fontWeight: 600,
        }}>K</div>
        <div>
          <Title level={4} style={{ margin: 0, color: '#3d2b0a' }}>
            Module 7 — Karigar (कारागीर)
          </Title>
          <div style={{ fontSize: 12, color: '#888' }}>
            Karigar Master · Job Issue · Job Receipt · Payment
          </div>
        </div>
        <Tag color="orange" style={{ marginLeft: 'auto' }}>4 Sub-modules</Tag>
      </div>
      <Routes>
        <Route index element={<Navigate to="master" replace />} />
        <Route path="master"       element={<KarigarMasterTab />} />
        <Route path="job-issue"    element={<JobIssueTab />} />
        <Route path="job-receipt"  element={<JobReceiptTab />} />
        <Route path="payment"      element={<KarigarPaymentTab />} />
      </Routes>
    </div>
  );
}
