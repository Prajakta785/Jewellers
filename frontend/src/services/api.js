// src/services/api.js
import axios from 'axios';

// Use relative path '/api' so it works dynamically with any port (38080 in production)
const BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

// Reject HTML responses (e.g. Vercel SPA rewrite returning index.html for /api/*)
api.interceptors.response.use(
  (res) => {
    if (typeof res.data === 'string' && res.data.trim().startsWith('<')) {
      return Promise.reject(new Error('API unavailable (received HTML instead of JSON)'));
    }
    return res;
  },
  (err) => Promise.reject(err)
);

// ── WARN FIX: Proactive token refresh ─────────────────────────────────────────
// Parse JWT expiry from token payload (no library needed — base64 decode)
function getTokenExpiry(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.exp ? payload.exp * 1000 : null; // exp is in seconds, Date uses ms
  } catch {
    return null;
  }
}

// Returns true if token expires within the next `thresholdMs` milliseconds
function isTokenExpiringSoon(token, thresholdMs = 5 * 60 * 1000) {
  const exp = getTokenExpiry(token);
  if (!exp) return false;
  return Date.now() > exp - thresholdMs;
}

// Returns true if token is already expired
function isTokenExpired(token) {
  const exp = getTokenExpiry(token);
  if (!exp) return false;
  return Date.now() > exp;
}

let _refreshPromise = null; // deduplicate concurrent refresh calls

async function refreshToken() {
  // If a refresh is already in flight, wait for it
  if (_refreshPromise) return _refreshPromise;
  _refreshPromise = (async () => {
    try {
      const current = localStorage.getItem('jw_token');
      if (!current) throw new Error('No token');
      // POST /api/auth/refresh — sends current token, receives new one
      const res = await axios.post(`${BASE_URL}/auth/refresh`, {}, {
        headers: { Authorization: `Bearer ${current}` },
      });
      const newToken = res.data?.token;
      if (newToken) {
        localStorage.setItem('jw_token', newToken);
        return newToken;
      }
      throw new Error('No token in refresh response');
    } catch (err) {
      // Refresh failed — clear session and redirect
      localStorage.removeItem('jw_token');
      window.location.href = '/login';
      throw err;
    } finally {
      _refreshPromise = null;
    }
  })();
  return _refreshPromise;
}

// Attach JWT token — refresh proactively if expiring soon
api.interceptors.request.use(async (config) => {
    let token = localStorage.getItem('jw_token');
    if (token) {
      if (isTokenExpired(token)) {
        // Already expired ?" redirect immediately (no point calling API)
        localStorage.removeItem('jw_token');
        window.location.href = '/login';
        return Promise.reject(new Error('Token expired'));
      }
      if (isTokenExpiringSoon(token)) {
        // Expiring in <5 min ?" refresh silently before this request goes out
        try { token = await refreshToken(); } catch { /* redirect handled inside */ }
      }
      if (token) config.headers.Authorization = `Bearer ${token}`;
    }
    
    // Anti-caching for GET requests to prevent stale data ping-pong
    if (config.method && config.method.toLowerCase() === 'get') {
      config.headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
      config.headers['Pragma'] = 'no-cache';
      config.headers['Expires'] = '0';
      config.params = { ...config.params, _t: Date.now() };
    }
    
    return config;
  });

// Handle 401 — attempt one refresh then retry; on second 401 redirect to login
api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const originalRequest = err.config;
    if (err.response?.status === 401 && !originalRequest._retried) {
      originalRequest._retried = true;
      try {
        const newToken = await refreshToken();
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return api(originalRequest); // retry original request with new token
      } catch {
        // refreshToken already handled redirect
      }
    }
    return Promise.reject(err);
  }
);

// ─── Auth ─────────────────────────────────────────────────────────────────────
export const authApi = {
  login: (credentials) => api.post('/auth/login', credentials),
  me:    ()            => api.get('/auth/me'),
};

// ─── Metal Rates ──────────────────────────────────────────────────────────────
export const ratesApi = {
  // Today's current rate (latest entry)
  getGoldToday:      ()           => api.get('/rates/gold/today'),
  getSilverToday:    ()           => api.get('/rates/silver/today'),
  getTodayByType:    (type)       => api.get(`/rates/today/${type}`),
  // Save rate — every call creates new intraday record
  setGoldRate:       (data)       => api.post('/rates', { ...data, metalType: 'GOLD' }),
  setSilverRate:     (data)       => api.post('/rates', { ...data, metalType: 'SILVER' }),
  // Intraday history — all rate changes for a date (default: today)
  getIntradayHistory:(type, date) => api.get('/rates/intraday', { params: { metalType: type, date } }),
  // Rate effective at a specific datetime (used by billing reconciliation)
  getEffectiveAt:    (type, at)   => api.get('/rates/effective', { params: { metalType: type, at } }),
  // Multi-day history
  getHistory:        (params)     => api.get('/rates/history', { params }),
  getHistoryByType:  (type)       => api.get(`/rates/history/${type}`),
};

// ─── Inventory ────────────────────────────────────────────────────────────────
export const inventoryApi = {
  // Stock CRUD
  add:         (item)          => api.post('/inventory/items', item),
  update:      (id, item)      => api.put(`/inventory/items/${id}`, item),
  delete:      (id)            => api.delete(`/inventory/items/${id}`),
  getById:     (id)            => api.get(`/inventory/items/${id}`),
  getByCode:   (code)          => api.get(`/inventory/items/code/${code}`),
  getByHuid:   (huid)          => api.get(`/inventory/items/huid/${huid}`),
  getByTag:    (tag)           => api.get(`/inventory/items/tag/${tag}`),

  // Search with full filters
  search:      (params)        => api.get('/inventory/items', { params }),

  // Summary stats
  getSummary:  ()              => api.get('/inventory/summary'),

  // Legacy aliases — BillingService compatibility
  createItem:  (item)          => api.post('/inventory/items', item),
  updateItem:  (id, item)      => api.put(`/inventory/items/${id}`, item),
  deleteItem:  (id)            => api.delete(`/inventory/items/${id}`),
  getItem:     (id)            => api.get(`/inventory/items/${id}`),

  // Quantity adjust — delta: +N (add) or -N (reduce), reason: SALE|PURCHASE|MANUAL_ADD|MANUAL_REDUCE
  adjustQuantity: (id, delta, reason) => api.patch(`/inventory/items/${id}/adjust-quantity`, { delta, reason }),

  // Update status by tag number (used by SalesReturn to restore stock)
  updateStatus: (tagNumber, payload) => api.patch(`/inventory/items/tag/${tagNumber}/status`, payload),
};

// ─── Billing ──────────────────────────────────────────────────────────────────
export const billingApi = {
  createInvoice:       (invoice)            => api.post('/billing/invoices', invoice),
  getInvoice:          (id)                 => api.get(`/billing/invoices/${id}`),
  searchInvoices:      (params)             => api.get('/billing/invoices', { params: { sort: 'id,desc', ...params } }),
  getByMobile:         (mobile)             => api.get('/billing/invoices', { params: { mobile } }),
  getCustomerInvoices: (customerId, params) => api.get(`/billing/invoices/customer/${customerId}`, { params }),
  getDayBook:          (params)             => api.get('/billing/daybook', { params }),
  cancelInvoice:       (id)                 => api.put(`/billing/invoices/${id}/cancel`),
  calculate:           (invoice)            => api.post('/billing/calculate', invoice),
  // Payment against existing invoice (partial/balance payment)
  addPayment:          (payload)            => api.post('/billing/invoices/payment', payload),
  addRefundPayment:    (payload)            => api.post('/billing/invoices/refund-payment', payload),
  // PDF endpoints — returns blob
  printPdf:    (id) => api.get(`/billing/invoices/${id}/pdf`,     { responseType: 'blob' }),
  printThermal:(id) => api.get(`/billing/invoices/${id}/thermal`, { responseType: 'blob' }),
  // Girvi receipt
  girviReceipt:(id) => api.get(`/girvi/${id}/pdf`,                { responseType: 'blob' }),
};

// ─── Customers (DEPRECATED — use crmApi instead) ──────────────────────────────
// All customer operations now go through CRM module (/api/crm/customers)
// This is kept only for backward compatibility during migration
// export const customerApi = { ... }  ← removed

// ─── Reports ──────────────────────────────────────────────────────────────────
export const reportsApi = {
  exportSalesCsv: (params) => api.get('/reports/sales/export/csv', { params, responseType: 'blob' }),
  exportGstCsv:   (params) => api.get('/reports/gst/export/csv',   { params, responseType: 'blob' }),
  getDayBook:    (params) => api.get('/reports/daybook', { params }),
  getSales:      (params) => api.get('/reports/sales', { params }),
  getGst:        (params) => api.get('/reports/gst', { params }),
  getStock:      (params) => api.get('/reports/stock', { params }),
  getOrders:     (params) => api.get('/reports/orders', { params }),
  getReturns:    (params) => api.get('/reports/returns', { params }),
  getEstimates:  (params) => api.get('/reports/estimates', { params }),
  getWeeklySales: ()      => api.get('/reports/sales-weekly'),
  getCashFlow:   (params) => api.get('/reports/cash-flow', { params }),
  getGstHsn:     (params) => api.get('/reports/gst-hsn', { params }),
  getAuditLog:   (params) => api.get('/reports/audit-log', { params }),
  getPurchases:  (params) => api.get('/reports/purchases', { params }),
  getCustomerOutstanding: () => api.get('/reports/customer-outstanding'),
  getKarigarPending:      () => api.get('/reports/karigar-pending'),
  getGirviOverdue:        () => api.get('/reports/girvi-overdue'),
};

// ─── Sales Return ─────────────────────────────────────────────────────────────
export const salesReturnApi = {
  create:   (data)   => api.post('/returns', data),
  getAll:   (params) => api.get('/returns', { params: { sort: 'id,desc', ...params } }),
  getById:  (id)     => api.get(`/returns/${id}`),
};

// ─── Estimates ────────────────────────────────────────────────────────────────
export const estimateApi = {
  // Estimates are stored as invoices with type ESTIMATE
  create:    (data)   => api.post('/billing/invoices', { ...data, invoiceType: 'ESTIMATE' }),
  getAll:    (params) => api.get('/billing/invoices', { params: { sort: 'id,desc', ...params, invoiceType: 'ESTIMATE' } }),
  convert:   (id)     => api.put(`/billing/invoices/${id}/convert-to-sale`),
};

// ─── Payment Receipt ──────────────────────────────────────────────────────────
export const paymentApi = {
  create:   (data)   => api.post('/accounts', data),
  getAll:   (params) => api.get('/accounts/cashbook', { params }),
};

export default api;

// ─── Girvi (Jewellery Mortgage) ───────────────────────────────────────────────
export const girviApi = {
  // CRUD
  createLoan:          (data)       => api.post('/girvi', data),
  getAll:              (status)     => status && status !== 'ALL'
                                         ? api.get(`/girvi/${status.toLowerCase()}`, { params: { sort: 'id,desc' } })
                                         : api.get('/girvi', { params: { sort: 'id,desc' } }),
  getById:             (id)         => api.get(`/girvi/${id}`),
  getByLoanNumber:     (loanNo)     => api.get(`/girvi/by-number/${loanNo}`),
  deleteLoan:          (id)         => api.delete(`/girvi/${id}`),

  // Interest
  calculateInterestById: (id)       => api.get(`/girvi/${id}/interest`),
  calculateInterest:     (loanNo)   => api.get(`/girvi/by-number/${loanNo}/interest`),

  // Jama (payment)
  recordJama:          (id, data)   => api.post(`/girvi/${id}/payment`, data),

  // Release
  releaseLoan:         (id, data)   => api.put(`/girvi/${id}/release`, data),

  // Transfer
  transferLoan:        (id, data)   => api.post(`/girvi/${id}/transfer`, data),

  // Filters
  getActive:           ()           => api.get('/girvi/active'),
  getOverdue:          ()           => api.get('/girvi/overdue'),

  // Report
  getReport:           (params)     => api.get('/girvi/report', { params }),
  getMonthlyStats:     (params)     => api.get('/girvi/stats/monthly', { params }),
};

// ─── CRM ──────────────────────────────────────────────────────────────────────
export const crmApi = {
  // Customer Master
  createCustomer:    (data)           => api.post('/crm/customers', data),
  updateCustomer:    (id, data)       => api.put(`/crm/customers/${id}`, data),
  getCustomer:       (id)             => api.get(`/crm/customers/${id}`),
  deleteCustomer:    (id)             => api.delete(`/crm/customers/${id}`),
  findByMobile:      (mobile)         => api.get(`/crm/customers/mobile/${mobile}`),
  searchCustomers:   (q, page = 0, size = 50) => api.get('/crm/customers/search', { params: { q, page, size, sort: 'id,desc' } }),
  getStats:          ()               => api.get('/crm/customers/stats'),

  // Ledger
  getLedger:         (custId, params) => api.get(`/crm/ledger/${custId}`, { params }),
};

// ─── Accounts (Module 8) ──────────────────────────────────────────────────────
export const accountsApi = {
  // CRUD
  create:          (data)          => api.post('/accounts', data),
  delete:          (id)            => api.delete(`/accounts/${id}`),
  getAll:          (params)        => api.get('/accounts', { params }),

  // Books
  getCashBook:     (params)        => api.get('/accounts/cashbook', { params }),
  getBankBook:     (params)        => api.get('/accounts/bankbook', { params }),
  getExpenses:     (params)        => api.get('/accounts/expenses', { params }),
  getLedger:       (params)        => api.get('/accounts/ledger', { params }),

  // Summaries
  getCashSummary:     (params)     => api.get('/accounts/cash-summary', { params }),
  getExpenseSummary:  (params)     => api.get('/accounts/expense-summary', { params }),

  // Opening Balance (FY start)
  saveOpeningBalance:  (data)      => api.post('/accounts/opening-balance', data),
  getOpeningBalances:  (fy)        => api.get(`/accounts/opening-balance/${fy}`),
  getByReference:      (ref)       => api.get(`/accounts/by-reference/${ref}`),
};

export const ledgerMasterApi = {
  getAll:  (params)   => api.get('/ledger-masters', { params }),
  create:  (data)     => api.post('/ledger-masters', data),
  update:  (id, data) => api.put(`/ledger-masters/${id}`, data),
  delete:  (id)       => api.delete(`/ledger-masters/${id}`),
};


// ─── Karigar Module (6 — full 7 sub-modules) ─────────────────────────────────
export const karigarModuleApi = {
  // Master CRUD
  createMaster:    (data)       => api.post('/karigar-module/masters', data),
  updateMaster:    (id, data)   => api.put(`/karigar-module/masters/${id}`, data),
  deleteMaster:    (id)         => api.delete(`/karigar-module/masters/${id}`),
  getMasters:      (params)     => api.get('/karigar-module/masters', { params }),
  getMaster:       (id)         => api.get(`/karigar-module/masters/${id}`),

  // Job Issue
  createIssue:     (data)       => api.post('/karigar-module/issues', data),
  getIssues:       (params)     => api.get('/karigar-module/issues', { params }),
  getIssue:        (id)         => api.get(`/karigar-module/issues/${id}`),
  updateIssue:     (id, data)   => api.put(`/karigar-module/issues/${id}`, data),
  updateOrderStatus:(id, data)  => api.put(`/karigar-module/issues/${id}/status`, data),

  // Job Receipt
  createReceipt:   (data)       => api.post('/karigar-module/receipts', data),
  getReceipts:     (params)     => api.get('/karigar-module/receipts', { params }),
  getReceipt:      (id)         => api.get(`/karigar-module/receipts/${id}`),

  // Payment
  createPayment:   (data)       => api.post('/karigar-module/payments', data),
  getPayments:     (params)     => api.get('/karigar-module/payments', { params }),

  // Ledger
  getLedger:       (karigarId)  => api.get(`/karigar-module/ledger/${karigarId}`),
};

// ─── Settings (Module 10) ─────────────────────────────────────────────────────
export const settingsApi = {
  testSms:                (data)   => api.post('/settings/test-sms', data || {}),
  testConnections:        ()       => api.post('/settings/test-connections'),
  lockFy:                 (fy)     => api.post('/settings/lock-fy', { fy }),
  printPreview:           ()       => api.post('/settings/print/preview', {}, { responseType: 'blob' }),
  resetPrintDefaults:     ()       => api.put('/settings/print/reset-defaults'),
  getBackupLog:           ()     => api.get('/settings/backup/logs'),   // alias fix
  getBackupStats:         ()     => api.get('/settings/backup/stats'),
  triggerBackup:          ()     => api.post('/settings/backup/trigger'),
  downloadBackup:         (file) => api.get(`/settings/backup/download/${file}`, { responseType: 'blob' }),
  getFinancialYears:      ()     => api.get('/settings/financial-years'),
  getFyChecklist:         ()     => api.get('/settings/financial-years/checklist'),
  getNotifLog:            ()     => api.get('/settings/notifications/log'),
  get:                ()       => api.get('/settings'),
  save:               (data)   => api.put('/settings', data),
  saveCompany:        (data)   => api.put('/settings/company', data),
  saveSecurity:       (data)   => api.put('/settings/security', data),
  saveNotifications:  (data)   => api.put('/settings/notifications', data),

  // User Management
  listUsers:          ()         => api.get('/settings/users'),
  createUser:         (data)     => api.post('/settings/users', data),
  updateUser:         (id, data) => api.put(`/settings/users/${id}`, data),
  toggleUser:         (id)       => api.put(`/settings/users/${id}/toggle`),
  deleteUser:         (id)       => api.delete(`/settings/users/${id}`),
  changePassword:     (id, pwd)  => api.put(`/settings/users/${id}/change-password`, { newPassword: pwd }),
};


// ─── Purchase (full module) ───────────────────────────────────────────────────
export const purchaseApi = {
  getAll:       (params) => api.get('/purchases', { params }),
  getById:      (id)     => api.get(`/purchases/${id}`),
  create:       (data)   => api.post('/purchases', data),
  update:       (id, d)  => api.put(`/purchases/${id}`, d),
  getSuppliers: ()       => api.get('/purchases/suppliers'),
  getReturns:   ()       => api.get('/purchases/returns'),
  createReturn: (data)   => api.post('/purchases/returns', data),
};

// ─── Orders ──────────────────────────────────────────────────────────────────
export const ordersApi = {
  getAll:      (params) => api.get('/orders', { params: { sort: 'id,desc', ...params } }),
  getById:     (id)     => api.get(`/orders/${id}`),
  create:      (data)   => api.post('/orders', data),
  update:      (id, d)  => api.put(`/orders/${id}`, d),
  updateStatus:(id, s)  => api.put(`/orders/${id}/status?status=${s}`),
  getPending:  ()       => api.get('/orders/pending'),
};

// ─── Barcode ──────────────────────────────────────────────────────────────────
export const barcodeApi = {
  generate:  (data)     => api.post('/barcode/generate', data),
  getItem:   (barcode)  => api.get(`/barcode/${barcode}`),
  printBulk: (data)     => api.post('/barcode/print-bulk', data),
};

// ─── Smart Alerts ─────────────────────────────────────────────────────────────
export const alertsApi = {
  getAll:      ()       => api.get('/alerts'),
  getCount:    ()       => api.get('/alerts/count'),
  create:      (data)   => api.post('/alerts', data),
  markRead:    (id)     => api.put(`/alerts/${id}/read`),
  markAllRead: ()       => api.put('/alerts/read-all'),
  dismiss:     (id)     => api.put(`/alerts/${id}/dismiss`),
};


