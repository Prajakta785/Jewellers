// src/components/layout/MainLayout.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useSelector, useDispatch }         from 'react-redux';
import { useTranslation }                   from 'react-i18next';
import { logout }                           from '../../store/slices/authSlice';
import { loadSettings, loadFinancialYear }  from '../../store/slices/settingsSlice';
import { alertsApi }                        from '../../services/api';
import PrintHeader                          from '../print/PrintHeader';
import {
  Layout, Menu, Typography, Space, Tag, Avatar, Dropdown, Button, Segmented,
  Badge, Popover, List, Empty, Tooltip, Drawer, Grid
} from 'antd';
import {
  // Main module icons
  DashboardOutlined,
  ShoppingCartOutlined,    // Sales
  ShoppingOutlined,        // Purchase
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  InboxOutlined,           // Inventory
  HeartOutlined,           // CRM
  ClockCircleOutlined,     // Orders
  LockOutlined,            // Girvi
  SwapOutlined,            // Old Gold / URD
  RetweetOutlined,         // Returns
  BankOutlined,            // Accounts
  LineChartOutlined,       // Rates
  FileTextOutlined,        // Reports
  ToolOutlined,            // Repairs
  ReconciliationOutlined,  // Karigar
  SettingOutlined,         // Settings
  ShopOutlined,            // App logo / Supplier

  // Sub-module icons — Sales
  FileDoneOutlined,        // Estimate
  WalletOutlined,          // Payment Receipt

  // Sub-module icons — Purchase
  RollbackOutlined,        // Purchase Return
  GoldOutlined,            // Metal Purchase

  // Sub-module icons — Inventory
  UnorderedListOutlined,   // Stock List

  // Sub-module icons — CRM
  UserOutlined,            // Customer Master
  SafetyOutlined,          // KYC
  GiftOutlined,            // Loyalty
  BellOutlined,            // Reminders
  AccountBookOutlined,     // Ledger

  // Girvi sub-module icons
  PlusCircleOutlined,
  UnlockOutlined,
  CalculatorOutlined,

  // Layout
  LogoutOutlined,

  // Accounts sub-module icons
  CalendarOutlined,
  FundOutlined,
  RiseOutlined,
  ExclamationCircleOutlined,
  SendOutlined,
  CheckCircleOutlined,
  AuditOutlined,            // GST Reports

  // Settings sub-module icons
  PrinterOutlined,
  ApiOutlined,
  CloudUploadOutlined,
} from '@ant-design/icons';

const { Header, Sider, Content } = Layout;
const { Text } = Typography;
const { useBreakpoint } = Grid;

export default function MainLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const screens     = useBreakpoint();
  const isMobile    = screens.lg === undefined
    ? (typeof window !== 'undefined' && window.innerWidth < 992)
    : !screens.lg;
  const navigate    = useNavigate();
  const location    = useLocation();
  const dispatch    = useDispatch();
  const { t, i18n } = useTranslation();
  const user        = useSelector((s) => s.auth.user);
  const goldRate22kPerG = useSelector((s) => s.rates.gold?.rate22K);   // per gram
  const silverRate  = useSelector((s) => s.rates.silver?.silverRatePerKg);
  const settingsLoaded = useSelector((s) => s.settings.loaded);
  const [lang, setLang] = useState(i18n.language?.substring(0, 2) || 'en');

  // Load company settings on startup — PrintHeader सगळीकडे वापरतो
  useEffect(() => {
    if (!settingsLoaded) {
      dispatch(loadSettings());
      dispatch(loadFinancialYear());
    }
  }, [settingsLoaded]);

  // ── Smart Alerts state ────────────────────────────────────────────────────
  const [alerts,       setAlerts]       = useState([]);
  const [alertCount,   setAlertCount]   = useState(0);
  const [alertsOpen,   setAlertsOpen]   = useState(false);

  const fetchAlerts = useCallback(async () => {
    try {
      const res = await alertsApi.getAll();
      const data = res.data || [];
      setAlerts(data.slice(0, 10));
      setAlertCount(data.length);
    } catch { /* silent */ }
  }, []);

  useEffect(() => {
    fetchAlerts();
    const interval = setInterval(fetchAlerts, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [fetchAlerts]);

  useEffect(() => {
    document.body.setAttribute('data-lang', i18n.language === 'en' ? 'English' : i18n.language === 'mr' ? 'मराठी' : 'हिंदी');
  }, [i18n.language]);

  const handleDismissAlert = async (alertId) => {
    try {
      await alertsApi.dismiss(alertId);
      setAlerts(prev => prev.filter(a => a.id !== alertId));
      setAlertCount(prev => Math.max(0, prev - 1));
    } catch { /* silent */ }
  };

  const handleMarkAllRead = async () => {
    try {
      await alertsApi.markAllRead();
      setAlerts([]);
      setAlertCount(0);
    } catch { /* silent */ }
  };

  const severityColor = (s) => ({ CRITICAL: 'red', WARNING: 'orange', INFO: 'blue' }[s] || 'blue');
  const alertTypeIcon = (type) => ({
    LOW_STOCK: '📦', GOLD_RATE_CHANGE: '🥇', GIRVI_DUE: '🔐',
    OVERDUE_PAYMENT: '💰', ORDER_READY: '✅', SCHEME_INSTALMENT: '🎯'
  }[type] || '🔔');

  const alertsContent = (
    <div style={{ width: 'min(360px, calc(100vw - 32px))' }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom: 8 }}>
        <Text strong>{t('smartAlerts') || 'Smart Alerts'}</Text>
        {alerts.length > 0 && (
          <Button size="small" type="link" onClick={handleMarkAllRead}>
            {t('markAllRead') || 'Mark all read'}
          </Button>
        )}
      </div>
      {alerts.length === 0
        ? <Empty description={t('noAlerts') || 'No new alerts'} image={Empty.PRESENTED_IMAGE_SIMPLE} />
        : <List size="small" dataSource={alerts} renderItem={alert => {
            const lang2 = lang === 'mr' ? 'Mr' : lang === 'hi' ? 'Hi' : 'En';
            const title   = alert[`title${lang2}`]   || alert.titleEn   || alert.alertType;
            const msgText = alert[`message${lang2}`] || alert.messageEn || '';
            return (
              <List.Item
                style={{ padding:'8px 0', borderBottom:'1px solid #f5f5f5' }}
                actions={[
                  <Button size="small" type="text" danger
                    onClick={() => handleDismissAlert(alert.id)}>✕</Button>
                ]}>
                <List.Item.Meta
                  avatar={<span style={{ fontSize: 20 }}>{alertTypeIcon(alert.alertType)}</span>}
                  title={
                    <Space size={4}>
                      <Tag color={severityColor(alert.severity)} style={{ fontSize:10, padding:'0 4px' }}>
                        {alert.severity}
                      </Tag>
                      <Text style={{ fontSize: 12, fontWeight: 500 }}>{title}</Text>
                    </Space>
                  }
                  description={<Text style={{ fontSize: 11, color: '#666' }}>{msgText}</Text>}
                />
              </List.Item>
            );
          }} />
      }
    </div>
  );

  const handleLangChange = (val) => {
    setLang(val);
    i18n.changeLanguage(val);
    localStorage.setItem('erp_lang', val);
  };

  // selectedKey = full pathname (e.g. /girvi/new-loan or /settings/rates)
  const selectedKey = location.pathname;
  // activeGroup = which group to auto-open based on first path segment
  const firstSegment = '/' + (location.pathname.split('/')[1] || '');
  const groupMap = {
    "/sales": "sales-group", "/purchase": "purchase-group",
    "/inventory": "inventory-group", "/crm": "crm-group",
    "/girvi": "girvi-group", "/karigar": "karigar-group",
    "/accounts": "accounts-group", "/settings": "settings-group",
  };
  const activeGroup = groupMap[firstSegment] || null;


  // ── Role helpers ──────────────────────────────────────────────────────────
  const isAdmin    = user?.roles?.some(r => ['OWNER'].includes(r));
  const isManager  = user?.roles?.some(r => ['OWNER','MANAGER'].includes(r));

  const menuItems = [
    { key: '/', icon: <DashboardOutlined />, label: `1. ${t('dashboard')}` },

    {
      key: 'sales-group', icon: <ShoppingCartOutlined />, label: `2. ${t('salesMenu')}`,
      children: [
        { key: '/sales/billing',         icon: <ShoppingCartOutlined />, label: `2.1 ${t('billing')}` },
        { key: '/sales/sales-return',    icon: <RetweetOutlined />,      label: `2.2 ${t('salesReturnMenu')}` },
        { key: '/sales/estimate',        icon: <FileDoneOutlined />,     label: `2.3 ${t('estimateMenu')}` },
        { key: '/sales/orders',          icon: <ClockCircleOutlined />,  label: `2.4 ${t('orderBooking')}` },
        { key: '/sales/old-gold',        icon: <GoldOutlined />,         label: `2.5 ${t('oldGoldMenu')}` },
      ],
    },

    ...(isManager ? [{
      key: 'purchase-group', icon: <ShoppingOutlined />, label: `3. ${t('purchase')}`,
      children: [
        { key: '/purchase/invoice',  icon: <FileTextOutlined />,     label: `3.1 ${t('purchaseTitle')}` },
        { key: '/purchase/return',   icon: <RollbackOutlined />,     label: `3.2 ${t('purchaseReturnTitle')}` },
        { key: '/purchase/supplier', icon: <ShopOutlined />,         label: `3.3 ${t('supplier')}` },
        { key: '/purchase/po',       icon: <ShoppingCartOutlined />, label: `3.4 ${t('purchaseOrderTitle')}` },
      ],
    }] : []),

    ...(isManager ? [{
      key: 'inventory-group', icon: <InboxOutlined />, label: `4. ${t('inventory')}`,
      children: [
        { key: '/inventory/stock', icon: <UnorderedListOutlined />, label: `4.1 ${t('stock')}` },
      ],
    }] : []),

    {
      key: 'crm-group', icon: <HeartOutlined />, label: `5. ${t('customers')}`,
      children: [
        { key: '/crm/customer', icon: <UserOutlined />,        label: `5.1 ${t('customers')}` },
        { key: '/crm/ledger',   icon: <AccountBookOutlined />, label: `5.2 ${t('accountsMenu')}` },
      ],
    },

    // Girvi — OWNER फक्त
    ...(isAdmin ? [{
      key: '/girvi', icon: <LockOutlined />, label: `6. ${t('girviMenu')}`,
    }] : []),

    {
      key: 'karigar-group', icon: <ReconciliationOutlined />, label: `7. ${t('karigarMenu')}`,
      children: [
        { key: '/karigar/master',      icon: <UserOutlined />,        label: `7.1 ${t('karigarMaster')}` },
        { key: '/karigar/job-issue',   icon: <SendOutlined />,        label: `7.2 ${t('jobIssue')}` },
        { key: '/karigar/job-receipt', icon: <CheckCircleOutlined />, label: `7.3 ${t('jobReceipt')}` },
        { key: '/karigar/payment',     icon: <WalletOutlined />,      label: `7.4 ${t('karigarPayment')}` },
      ],
    },

    {
      key: 'accounts-group', icon: <BankOutlined />, label: `8. ${t('accountsMenu')}`,
      children: [
        { key: '/accounts/ledger',      icon: <AccountBookOutlined />,       label: `8.1 ${t('ledgerMaster')}` },
        { key: '/accounts/daybook',     icon: <CalendarOutlined />,          label: `8.2 ${t('dayBook2')}` },
        { key: '/accounts/gst',         icon: <AuditOutlined />,             label: `8.3 ${t('gstReports')}` },
        { key: '/accounts/outstanding', icon: <ExclamationCircleOutlined />, label: `8.4 ${t('outstanding')}` },
        { key: '/accounts/expense',     icon: <WalletOutlined />,            label: `8.5 ${t('expense')}` },
        { key: '/accounts/pl',          icon: <RiseOutlined />,              label: `8.6 ${t('profitLoss')}` },
      ],
    },

    {
      key: '/reports', icon: <FileTextOutlined />, label: `9. ${t('reports')}`,
      children: [
        { key: '/reports/sales',       label: t('tab91SalesReport', '9.1 Sales Report') },
        { key: '/reports/stock',       label: t('tab92StockReport', '9.2 Stock Report') },
        { key: '/reports/purchase',    label: t('tab93PurchaseReport', '9.3 Purchase Report') },
        { key: '/reports/outstanding', label: t('tab94CustomerOutstanding', '9.4 Customer Outstanding') },
        { key: '/reports/karigar',     label: t('tab95KarigarPending', '9.5 Karigar Pending') },
        { key: '/reports/girvi',       label: t('tab96GirviOverdue', '9.6 Girvi Overdue') },
        { key: '/reports/gst',         label: t('tab97GstSummary', '9.7 GST Summary') },
        { key: '/reports/cashflow',    label: t('tab98CashFlow', '9.8 Cash Flow') },
        { key: '/reports/audit',       label: t('tab99AuditTrail', '9.9 Audit Trail') },
      ],
    },
    { key: '/repairs', icon: <ToolOutlined />,     label: `10. ${t('repairsMenu')}` },

    // Settings — ADMIN/OWNER ला सगळं, MANAGER ला फक्त Metal Rates
    ...(isAdmin ? [{
      key: 'settings-group', icon: <SettingOutlined />, label: `11. ${t('settings')}`,
      children: [
        { key: '/settings/company', icon: <ShopOutlined />,        label: `11.1 ${t('companySetup')}` },
        { key: '/settings/users',   icon: <UserOutlined />,        label: `11.2 ${t('userAccess')}` },
        { key: '/settings/rates',   icon: <GoldOutlined />,        label: `11.3 ${t('metalRates')}` },
        { key: '/settings/fy',      icon: <CalendarOutlined />,    label: `11.4 ${t('financialYr')}` },
        { key: '/settings/backup',  icon: <CloudUploadOutlined />, label: `11.5 ${t('backup')}` },
      ],
    }] : isManager ? [{
      key: 'settings-group', icon: <SettingOutlined />, label: `11. ${t('settings')}`,
      children: [
        { key: '/settings/rates', icon: <GoldOutlined />, label: `11.3 ${t('metalRates')}` },
      ],
    }] : []),
  ];

  const routeToGroup = {
    "/sales":     "sales-group",
    "/purchase":  "purchase-group",
    "/inventory": "inventory-group",
    "/crm":       "crm-group",
    "/girvi":     "girvi-group",
    "/karigar":   "karigar-group",
    "/accounts":  "accounts-group",
    "/settings":  "settings-group",
  };

  const [openKeys, setOpenKeys] = React.useState(activeGroup ? [activeGroup] : []);

  // When route changes (e.g. user navigates), update openKeys
  React.useEffect(() => {
    if (activeGroup) setOpenKeys([activeGroup]);
  }, [location.pathname]);
  const userMenu = {
    items: [
      {
        key: 'logout',
        icon: <LogoutOutlined />,
        label: t('logout'),
        onClick: () => { dispatch(logout()); navigate('/login'); },
      }
    ]
  };

  const handleMenuClick = ({ key }) => {
    // Only navigate for leaf items (items with / prefix that aren't group keys)
    if (key.startsWith('/')) {
      navigate(key);
      if (isMobile) setMobileMenuOpen(false);
    }
  };

  const sidebarContent = (
    <div style={{ position: 'relative', height: '100%' }}>
      {/* Logo */}
      <div style={{
        padding: '16px 12px', textAlign: 'center',
        borderBottom: '1px solid #3d2b0a',
      }}>
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#d4af37" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 3h12l4 6-10 13L2 9z" />
          <path d="M2 9h20" />
          <path d="M12 22L8 9l4-6 4 6-4 13z" />
        </svg>
        {(!collapsed || isMobile) && (
          <div style={{ color: '#B8860B', fontWeight: 700, fontSize: 14, marginTop: 4 }}>
            {t('appName')}
          </div>
        )}
      </div>

      {/* Scrollable menu — full height minus logo */}
      <div style={{
        height: 'calc(100% - 73px)',
        overflowY: 'auto',
        overflowX: 'hidden',
      }}>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selectedKey]}
          openKeys={openKeys}
          onOpenChange={(keys) => {
            // Only keep the last opened group (accordion behaviour)
            const groups = ['sales-group','purchase-group','inventory-group','crm-group','girvi-group','karigar-group','accounts-group','settings-group'];
            const latestOpen = keys.filter(k => !openKeys.includes(k));
            if (latestOpen.length && groups.includes(latestOpen[0])) {
              setOpenKeys([latestOpen[0]]);
            } else {
              setOpenKeys(keys.filter(k => !groups.includes(k)));
            }
          }}
          onClick={handleMenuClick}
          items={menuItems}
          style={{ background: '#1a1008', borderRight: 0 }}
        />
      </div>
    </div>
  );

  return (
    <Layout style={{ minHeight: '100vh' }}>
      {/* ── Sidebar (Desktop Sider / Mobile Drawer) ───────────────── */}
      {isMobile ? (
        <Drawer
          placement="left"
          open={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          width={240}
          styles={{ body: { padding: 0, background: '#1a1008', height: '100vh' } }}
          closable={false}
        >
          {sidebarContent}
        </Drawer>
      ) : (
        <Sider
          collapsed={collapsed}
          breakpoint="lg"
          collapsedWidth={80}
          onCollapse={(c) => setCollapsed(c)}
          trigger={null}
          style={{
            background: '#1a1008',
            overflow: 'hidden',
            height: '100vh',
            position: 'sticky',
            top: 0,
            left: 0,
          }}
          width={230}
        >
          {sidebarContent}
        </Sider>
      )}

      <Layout style={{ height: '100dvh', overflow: 'hidden' }}>
        {/* ── Header ──────────────────────────────────────────────── */}
        <Header
          className={isMobile ? 'mobile-maroon-header' : ''}
          style={{
            background: isMobile ? '#4a0e17' : '#fff',
            padding: '0 12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: isMobile ? '1px solid rgba(212, 175, 55, 0.35)' : '1px solid #f0e0c0',
            height: 56,
            flexShrink: 0,
          }}
        >
          <Space size={8}>
            <Button
              type="text"
              icon={isMobile ? <MenuUnfoldOutlined /> : (collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />)}
              onClick={() => isMobile ? setMobileMenuOpen(true) : setCollapsed(!collapsed)}
              style={{
                fontSize: '16px',
                width: 36,
                height: 36,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: isMobile ? '#fff' : undefined,
              }}
            />
            {isMobile && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#d4af37', fontWeight: 700, fontSize: 13, letterSpacing: 0.3, whiteSpace: 'nowrap' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#d4af37" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 3h12l4 6-10 13L2 9z" />
                  <path d="M2 9h20" />
                  <path d="M12 22L8 9l4-6 4 6-4 13z" />
                </svg>
                <span>JEWELLERY ERP</span>
              </span>
            )}
            <span className="header-rates">
              {goldRate22kPerG && (
                <Tag color="gold" style={{ fontSize: 13, padding: '2px 10px' }}>
                  🥇 {t('gold')} 22K: ₹{(Number(goldRate22kPerG) * 10).toLocaleString('en-IN')}/10g
                </Tag>
              )}
              {silverRate && (
                <Tag color="default" style={{ fontSize: 13, padding: '2px 10px' }}>
                  🥈 {t('silver')}: ₹{Number(silverRate).toLocaleString('en-IN')}/kg
                </Tag>
              )}
            </span>
          </Space>

          <Space size={isMobile ? 8 : 16}>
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
            <Popover
              content={alertsContent}
              trigger="click"
              open={alertsOpen}
              onOpenChange={setAlertsOpen}
              placement="bottomRight"
            >
              <Tooltip title={t('smartAlerts') || 'Smart Alerts'}>
                <Badge count={alertCount} size="small" offset={[-2, 2]}>
                  <Button
                    type="text"
                    icon={<BellOutlined style={{ fontSize: 18 }} />}
                    style={{ color: alertCount > 0 ? '#d48806' : '#666' }}
                  />
                </Badge>
              </Tooltip>
            </Popover>
            <Dropdown menu={userMenu} placement="bottomRight">
              <Button type="text">
                <Space>
                  <Avatar size="small" icon={<UserOutlined />} style={{ background: '#B8860B' }} />
                  <Text className="header-username">{user?.username}</Text>
                </Space>
              </Button>
            </Dropdown>
          </Space>
        </Header>

        {/* ── Content ─────────────────────────────────────────────── */}
        <Content style={{ margin: 16, overflowY: 'auto', height: 'calc(100vh - 56px - 32px)' }}>
          <div className="global-print-only">
            <PrintHeader />
          </div>
          <Outlet />
          <div className="global-print-only global-print-footer">
            <div>Prepared By ___________</div>
            <div>Authorized Signatory ___________</div>
          </div>
        </Content>
      </Layout>
    </Layout>
  );
}
