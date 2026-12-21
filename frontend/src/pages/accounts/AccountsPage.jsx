// src/pages/accounts/AccountsPage.jsx
import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

import LedgerMasterTab from './tabs/LedgerMasterTab';
import DayBookTab      from './tabs/DayBookTab';
import GstReportsTab   from './tabs/GstReportsTab';
import OutstandingTab  from './tabs/OutstandingTab';
import ExpenseEntryTab from './tabs/ExpenseEntryTab';
import ProfitLossTab   from './tabs/ProfitLossTab';

export default function AccountsPage() {
  return (
    <Routes>
      <Route index element={<Navigate to="ledger" replace />} />
      <Route path="ledger"      element={<LedgerMasterTab />} />
      <Route path="daybook"     element={<DayBookTab />} />
      <Route path="gst"         element={<GstReportsTab />} />
      <Route path="outstanding" element={<OutstandingTab />} />
      <Route path="expense"     element={<ExpenseEntryTab />} />
      <Route path="pl"          element={<ProfitLossTab />} />
    </Routes>
  );
}
