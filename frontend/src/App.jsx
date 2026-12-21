// src/App.jsx
import './PrintLayout.css';
import './global.css';
import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Provider, useSelector, useDispatch } from 'react-redux';
import { ConfigProvider, Spin, Typography, App as AntApp } from 'antd';
import { store }            from './store';
import { fetchTodaysRates } from './store/slices/ratesSlice';
import { verifyToken }      from './store/slices/authSlice';
import MainLayout           from './components/layout/MainLayout';
import LoginPage            from './pages/auth/LoginPage';
import ChangePasswordPage   from './pages/auth/ChangePasswordPage'; // WARN FIX: mandatory first-login

// Module 1 — Dashboard
import DashboardPage        from './pages/dashboard/DashboardPage';

// Module 2 — Sales sub-pages
import SalesInvoicePage     from './pages/sales/SalesInvoicePage';
import SalesReturnPage      from './pages/sales/SalesReturnPage';
import EstimatePage         from './pages/sales/EstimatePage';

// Module 3 — Purchase sub-pages
import PurchaseInvoicePage  from './pages/purchase/PurchaseInvoicePage';
import PurchaseReturnPage   from './pages/purchase/PurchaseReturnPage';
import SupplierMasterPage   from './pages/purchase/SupplierMasterPage';
import PurchaseOrderPage    from './pages/purchase/PurchaseOrderPage';

// Module 4 — Inventory sub-pages
import StockListPage        from './pages/inventory/StockListPage';


// Module 5 — CRM sub-pages
import CustomerMasterTab    from './pages/crm/tabs/CustomerMasterTab';
import LedgerTab            from './pages/crm/tabs/LedgerTab';

// Other Modules
// Reports Modules
import SalesReportTab         from './pages/reports/tabs/SalesReportTab';
import StockReportTab         from './pages/reports/tabs/StockReportTab';
import PurchaseReportTab      from './pages/reports/tabs/PurchaseReportTab';
import CustomerOutstandingTab from './pages/reports/tabs/CustomerOutstandingTab';
import KarigarPendingTab      from './pages/reports/tabs/KarigarPendingTab';
import GirviOverdueTab        from './pages/reports/tabs/GirviOverdueTab';
import GstSummaryTab          from './pages/reports/tabs/GstSummaryTab';
import CashFlowTab            from './pages/reports/tabs/CashFlowTab';
import AuditTrailTab          from './pages/reports/tabs/AuditTrailTab';
import AccountsPage         from './pages/accounts/AccountsPage';
import GirviPage            from './pages/girvi/GirviPage';
import OldGoldPage          from './pages/oldgold/OldGoldPage';

import KarigarPage          from './pages/karigar/KarigarPage';
import OrdersPage           from './pages/orders/OrdersPage';
import RepairsPage          from './pages/repairs/RepairsPage';
import SettingsPage         from './pages/settings/SettingsPage';

import i18next              from 'i18next';
import { initReactI18next } from 'react-i18next';
import hi                   from './i18n/hi';
import en                   from './i18n/en';
import mr                   from './i18n/mr';

i18next.use(initReactI18next).init({
  resources: { en, hi, mr },
  lng: localStorage.getItem('erp_lang') || 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

function PrivateRoute({ children }) {
  const token    = useSelector((s) => s.auth.token);
  const verified = useSelector((s) => s.auth.verified);
  const dispatch = useDispatch();
  const [checking, setChecking] = React.useState(!verified && !!token);

  React.useEffect(() => {
    if (token && !verified) {
      dispatch(verifyToken()).finally(() => setChecking(false));
    } else {
      setChecking(false);
    }
  }, [token, verified]);

  if (checking) return <div style={{ display:'flex', justifyContent:'center', alignItems:'center', height:'100vh' }}><Spin size="large" /></div>;
  return token ? children : <Navigate to="/login" replace />;
}

// AdminRoute — फक्त ADMIN/OWNER ला access, बाकी Dashboard वर redirect
function AdminRoute({ children }) {
  const user = useSelector((s) => s.auth.user);
  const isAdmin = user?.roles?.some(r => ['OWNER'].includes(r));
  return isAdmin ? children : <Navigate to="/" replace />;
}

// ManagerRoute — ADMIN/OWNER/MANAGER ला access
function ManagerRoute({ children }) {
  const user = useSelector((s) => s.auth.user);
  const isManager = user?.roles?.some(r => ['OWNER','MANAGER'].includes(r));
  return isManager ? children : <Navigate to="/" replace />;
}

function ReportPageWrapper({ title, children }) {
  return (
    <div style={{ padding: 24 }}>
      <Typography.Title level={3} style={{ color: '#2E7D32', marginBottom: 24 }} className="no-print">
        {title}
      </Typography.Title>
      {children}
    </div>
  );
}

function AppInner() {
  const dispatch = useDispatch();
  const token    = useSelector((s) => s.auth.token);

  useEffect(() => {
    if (token) dispatch(fetchTodaysRates());
  }, [token]);

  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        {/* WARN FIX: public route — user is authenticated but must change password before reaching app */}
        <Route path="/change-password" element={<ChangePasswordPage />} />
        <Route
          path="/"
          element={
            <PrivateRoute>
              <MainLayout />
            </PrivateRoute>
          }
        >
          {/* 1 — Dashboard */}
          <Route index element={<DashboardPage />} />

          {/* 2 — Sales (प्रत्येक sub-module ला direct route) */}
          <Route path="sales/billing"         element={<SalesInvoicePage />} />
          <Route path="sales/sales-return"    element={<SalesReturnPage />} />
          <Route path="sales/estimate"        element={<EstimatePage />} />
          <Route path="sales/orders"          element={<OrdersPage />} />
          <Route path="sales/old-gold"        element={<OldGoldPage />} />
          {/* Default redirect */}
          <Route path="sales" element={<Navigate to="sales/billing" replace />} />

          {/* 3 — Purchase */}
          <Route path="purchase/invoice"  element={<PurchaseInvoicePage />} />
          <Route path="purchase/return"   element={<PurchaseReturnPage />} />
          <Route path="purchase/supplier" element={<SupplierMasterPage />} />
          <Route path="purchase/po"       element={<PurchaseOrderPage />} />
          <Route path="purchase" element={<Navigate to="purchase/invoice" replace />} />

          {/* 4 — Inventory */}
          <Route path="inventory/stock"    element={<StockListPage />} />

          <Route path="inventory" element={<Navigate to="inventory/stock" replace />} />

          {/* 5 — CRM */}
          <Route path="crm/customer" element={<CustomerMasterTab />} />
          <Route path="crm/ledger"   element={<LedgerTab />} />
          <Route path="crm" element={<Navigate to="crm/customer" replace />} />

          {/* 7 — Girvi — OWNER फक्त */}
          <Route path="girvi/*" element={<AdminRoute><GirviPage /></AdminRoute>} />

          {/* Other Modules */}
          <Route path="accounts/*"     element={<ManagerRoute><AccountsPage /></ManagerRoute>} />
          {/* 6 — Reports */}
          <Route path="reports/sales"       element={<ManagerRoute><ReportPageWrapper title="Sales Report"><SalesReportTab /></ReportPageWrapper></ManagerRoute>} />
          <Route path="reports/stock"       element={<ManagerRoute><ReportPageWrapper title="Stock Report"><StockReportTab /></ReportPageWrapper></ManagerRoute>} />
          <Route path="reports/purchase"    element={<ManagerRoute><ReportPageWrapper title="Purchase Report"><PurchaseReportTab /></ReportPageWrapper></ManagerRoute>} />
          <Route path="reports/outstanding" element={<ManagerRoute><ReportPageWrapper title="Customer Outstanding"><CustomerOutstandingTab /></ReportPageWrapper></ManagerRoute>} />
          <Route path="reports/karigar"     element={<ManagerRoute><ReportPageWrapper title="Karigar Pending"><KarigarPendingTab /></ReportPageWrapper></ManagerRoute>} />
          <Route path="reports/girvi"       element={<ManagerRoute><ReportPageWrapper title="Girvi Overdue"><GirviOverdueTab /></ReportPageWrapper></ManagerRoute>} />
          <Route path="reports/gst"         element={<ManagerRoute><ReportPageWrapper title="GST Summary"><GstSummaryTab /></ReportPageWrapper></ManagerRoute>} />
          <Route path="reports/cashflow"    element={<ManagerRoute><ReportPageWrapper title="Cash Flow"><CashFlowTab /></ReportPageWrapper></ManagerRoute>} />
          <Route path="reports/audit"       element={<ManagerRoute><ReportPageWrapper title="Audit Trail"><AuditTrailTab /></ReportPageWrapper></ManagerRoute>} />
          <Route path="reports"             element={<Navigate to="reports/sales" replace />} />
          <Route path="repairs"        element={<RepairsPage />} />
          <Route path="karigar/*"      element={<ManagerRoute><KarigarPage /></ManagerRoute>} />
          <Route path="settings/*" element={<AdminRoute><SettingsPage /></AdminRoute>} />
          {/* Legacy redirects — old bookmarks */}
          <Route path="orders"   element={<Navigate to="/sales/orders"   replace />} />
          <Route path="old-gold" element={<Navigate to="/sales/old-gold" replace />} />
          <Route path="rates"    element={<Navigate to="/settings"        replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default function App() {
  return (
    <Provider store={store}>
      <ConfigProvider
        theme={{
          token: {
            colorPrimary:   '#000000',
            colorSuccess:   '#52c41a',
            colorWarning:   '#faad14',
            colorError:     '#ff4d4f',
            fontFamily:     "'Inter', 'Outfit', 'Noto Sans Devanagari', sans-serif",
            borderRadius:   4,
            colorBgContainer: '#ffffff',
            colorBgElevated: '#ffffff',
            colorText: '#1a1a1a',
            colorTextHeading: '#000000',
            controlItemBgActive: '#f5f5f5',
          },
          components: {
            Button: {
              borderRadius: 4,
              controlHeight: 40,
            },
            Input: {
              borderRadius: 4,
              controlHeight: 40,
            },
            Select: {
              borderRadius: 4,
              controlHeight: 40,
            },
            Card: {
              borderRadius: 8,
              boxShadowTertiary: '0 4px 20px rgba(0,0,0,0.05)',
            }
          }
        }}
      >
        <AntApp>
          <AppInner />
        </AntApp>
      </ConfigProvider>
    </Provider>
  );
}
