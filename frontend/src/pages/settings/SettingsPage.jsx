// src/pages/settings/SettingsPage.jsx
import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

import CompanySetupTab  from './tabs/CompanySetupTab';
import UserAccessTab    from './tabs/UserAccessTab';
import MetalRatesTab    from './tabs/MetalRatesTab';
import FinancialYearTab from './tabs/FinancialYearTab';
import BackupTab        from './tabs/BackupTab';
// NotificationsTab accessed from Dashboard → Alert Rules button

export default function SettingsPage() {
  return (
    <Routes>
      <Route index element={<Navigate to="company" replace />} />
      <Route path="company" element={<CompanySetupTab />} />
      <Route path="users"   element={<UserAccessTab />} />
      <Route path="rates"   element={<MetalRatesTab />} />
      <Route path="fy"      element={<FinancialYearTab />} />
      <Route path="backup"  element={<BackupTab />} />
      {/* alerts route — still accessible via direct link from Dashboard */}
      <Route path="alerts"  element={<React.Suspense fallback={null}>
        {React.createElement(React.lazy(() => import('./tabs/NotificationsTab')))}
      </React.Suspense>} />
    </Routes>
  );
}
