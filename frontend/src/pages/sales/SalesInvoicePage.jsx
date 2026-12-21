// src/pages/sales/SalesInvoicePage.jsx
import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Card, Table, Button, Modal, Form, Input, InputNumber, Select,
  DatePicker, Tag, message, Typography, Row, Col, Space,
  Divider, Statistic, Empty, Radio, Switch
} from 'antd';
import {
  PlusOutlined, FileTextOutlined, ReloadOutlined,
  CheckCircleOutlined, DeleteOutlined, ShoppingCartOutlined,
  DollarOutlined, PrinterOutlined,
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';

import { formatNumber, formatCurrency } from '../../utils/format';
import { useReactToPrint } from 'react-to-print';
import SalesInvoicePrint from '../../components/print/SalesInvoicePrint';
import dayjs from 'dayjs';
import api, { billingApi, crmApi, inventoryApi } from '../../services/api';
import { useSelector } from 'react-redux';
import { useCustomerName, useItemName, useLocalizedField } from '../../hooks/useLocalizedField';

const { Title, Text } = Typography;
const { Option } = Select;
const { RangePicker } = DatePicker;

const fmt  = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
const wt   = (v) => `${Number(v || 0).toFixed(3)}g`;

const statusColor = {
  CONFIRMED: 'green', PAID: 'green', PARTIAL: 'blue',
  DRAFT: 'orange', CANCELLED: 'red', REFUND_DUE: 'magenta',
  REFUND_PARTIAL: 'purple', REFUND_PAID: 'green'
};

const purityOptions = ['24K','23K','22K','20K','18K','15K','14K','10K','9K','Silver 999','Silver 925','Silver 800','Silver 750','Silver 700','Silver 650','950 Platinum'];

// Purity factor relative to 24K base
// Used ONLY when metalType=GOLD and we need to derive rate for non-22K purities
// from the 22K live rate
// rate24K/g = rate22K/g / 0.9167
// rate18K/g = rate22K/g × (0.7500/0.9167)
// etc.
const PURITY_RATIO_FROM_22K = {
  '24K':         1.0 / 0.9167,   // ÷ 0.9167 × 1.0   = 1.0911
  '23K':         0.9583 / 0.9167,// = 1.0454
  '22K':         1.0,            // exactly rate22K
  '20K':         0.8333 / 0.9167,// = 0.9090
  '18K':         0.75 / 0.9167,  // = 0.8182
  '15K':         0.6250 / 0.9167,// = 0.6818
  '14K':         0.5833 / 0.9167,// = 0.6362
  '10K':         0.4167 / 0.9167,// = 0.4545
  '9K':          0.3750 / 0.9167,// = 0.4090
  '925 Silver':  null,           // use silver rate
  '999 Silver':  null,
  '950 Platinum':null,
};

// Same purity→factor table used on the Old Gold page, kept identical here so
// Old Gold Exchange calculated inline on the invoice matches Old Gold page results.
// Includes both GOLD karats and SILVER finenesses — customers can exchange either metal.
const OLD_GOLD_PURITY_FACTOR = {
  '24K': 0.999, '23K': 0.958, '22K': 0.916, '20K': 0.833,
  '18K': 0.750, '15K': 0.625, '14K': 0.585, '10K': 0.417, '9K': 0.375,
  'SILVER_999': 0.999, 'SILVER_925': 0.925, 'SILVER_800': 0.800,
  'SILVER_750': 0.750, 'SILVER_700': 0.700, 'SILVER_650': 0.650,
};

export default function SalesInvoicePage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language || 'en';
  
  const getCustomerName = useCustomerName();
  const lf = useLocalizedField();
  const getItemName     = useItemName();

  // Redux live rates
  // rate22K is stored as ₹/gram in backend (MetalRate model stores per gram)
  const goldRateObj     = useSelector(s => s.rates?.gold   || {});
  const silverRateObj   = useSelector(s => s.rates?.silver || {});
  const settingsObj     = useSelector(s => s.settings?.data || {});

  const location = useLocation();
  const navigate = useNavigate();

  // rate22K from Redux = per gram (MetalRateService saves per gram directly)
  const gold22kPer1g    = goldRateObj?.rate22K ? Number(goldRateObj.rate22K) : 0;  // ₹/g
  const gold22kPer10g   = gold22kPer1g * 10;   // only used for display in label
  const silverPer1g     = silverRateObj?.silverRatePerGram ? Number(silverRateObj.silverRatePerGram) : 0;

  // Calculate rate per gram for given metal + purity using live rates
  const getMetalRate = (metalType, purity) => {
    if (!metalType) return 0;
    const isSilver   = metalType === 'SILVER' || purity?.includes('Silver') || purity?.includes('SILVER');
    const isPlatinum = metalType === 'PLATINUM';

    if (isSilver) {
      if (purity === 'SILVER_999') return (silverRateObj?.silverRate999PerKg / 1000) || 90;
      if (purity === 'SILVER_925') return (silverRateObj?.silverRate925PerKg / 1000) || 85;
      if (purity === 'SILVER_800') return (silverRateObj?.silverRate800PerKg / 1000) || 80;
      if (purity === 'SILVER_750') return (silverRateObj?.silverRate750PerKg / 1000) || 75;
      if (purity === 'SILVER_700') return (silverRateObj?.silverRate700PerKg / 1000) || 70;
      if (purity === 'SILVER_650') return (silverRateObj?.silverRate650PerKg / 1000) || 65;
      return silverPer1g > 0 ? parseFloat(silverPer1g.toFixed(2)) : (silverRateObj?.silverRate999PerKg / 1000 || 90);
    }
    
    if (isPlatinum) return 0; // platinum rate not in Redux — user must enter manually

    if (purity === '24K') return goldRateObj?.rate24K ? Number(goldRateObj.rate24K) : 7500;
    if (purity === '22K') return gold22kPer1g || 7000;
    if (purity === '18K') return goldRateObj?.rate18K ? Number(goldRateObj.rate18K) : 5800;
    if (purity === '14K') return goldRateObj?.rate14K ? Number(goldRateObj.rate14K) : 4800;

    // Fallback using ratio if purity doesn't have a direct field
    const ratio = PURITY_RATIO_FROM_22K[purity];
    if (ratio == null) return parseFloat((gold22kPer1g || 7000).toFixed(2)); // fallback
    return parseFloat(((gold22kPer1g || 7000) * ratio).toFixed(2));
  };

  // ── List state ────────────────────────────────────────────────
  const [invoices,     setInvoices]     = useState([]);
  const [loading,      setLoading]      = useState(false);
  // Default: from start of month to tomorrow (inclusive of today)
  const [dateRange,    setDateRange]    = useState([dayjs().startOf('month'), dayjs()]);
  const [savedInvoice, setSavedInvoice] = useState(null);
  const exchangeSummary = null; // NOTE: kept as-is — used only by the (pre-existing, currently inert) Pay Balance modal for past invoices; unrelated to the new Old Gold Exchange feature below.

  // ── Old Gold Exchange (new invoice — customer gives old gold + buys new) ──
  // ── Old Gold Exchange — supports MULTIPLE old gold/silver items in one invoice ──
  const [oldGoldItems, setOldGoldItems] = useState([]); // row placeholders: [{id}]
  const [oldGoldExchanges, setOldGoldExchanges] = useState([]); // computed: [{ itemDescription, metalType, grossWeight, stoneWeight, purity, purityFactor, meltingLossPercent, pureMetalWeight, goldRatePerGram, exchangeValue }]
  const oldGoldEnabled = oldGoldItems.length > 0;

  // ── Refund settlement (when Old Gold value exceeds new purchase) ──
  const [refundPaidNow,    setRefundPaidNow]    = useState(0);   // how much of the refund staff is giving right now
  const [refundPayModeVal, setRefundPayModeVal] = useState('CASH');

  // ── Invoice Modal ─────────────────────────────────────────────
  const [invModal,   setInvModal]   = useState(false);
  const [invItems,   setInvItems]   = useState([{ id: Date.now() }]);
  const [invForm]                   = Form.useForm();
  const [invType,    setInvType]    = useState('LOCAL');
  const [payMode,    setPayMode]    = useState('CASH');
  const [invSummary, setInvSummary] = useState({ subTotal: 0, cgst: 0, sgst: 0, igst: 0, grandTotal: 0 });
  const [saving,     setSaving]     = useState(false);
  const [convertingOrderId, setConvertingOrderId] = useState(null);
  const [convertingEstimateId, setConvertingEstimateId] = useState(null);

  // ── Client-side Printing ──
  const printRef = useRef();
  const [printInvoiceData, setPrintInvoiceData] = useState(null);
  const [printTrigger, setPrintTrigger] = useState(0);

  const handlePrint = useReactToPrint({
    content: () => printRef.current,
    documentTitle: printInvoiceData ? `Invoice-${printInvoiceData.invoiceNumber}` : 'Invoice',
  });

  useEffect(() => {
    if (printInvoiceData && printTrigger > 0) {
      const t = setTimeout(() => handlePrint(), 150);
      return () => clearTimeout(t);
    }
  }, [printInvoiceData, printTrigger]);

  const triggerPrint = (inv) => {
    const cust = customerLookup[inv.customerId] || customerLookup[inv.customerMobile];
    const printData = cust ? { ...inv, customer: cust } : inv;
    setPrintInvoiceData(printData);
    setPrintTrigger(prev => prev + 1);
  };

  // ── Customer & Inventory ──────────────────────────────────────
  const [customers,      setCustomers]      = useState([]);
  const [custLoading,    setCustLoading]    = useState(false);
  const [customerLookup, setCustomerLookup] = useState({});
  const [inventoryItems, setInventoryItems] = useState([]);
  const [invLoading,     setInvLoading]     = useState(false);

  // ── Quick Add Customer (in-place modal, invoice form untouched in background) ──
  const [addCustOpen,    setAddCustOpen]    = useState(false);
  const [addCustLoading, setAddCustLoading] = useState(false);
  const [addCustForm]    = Form.useForm();

  // ── Pay Modal ─────────────────────────────────────────────────
  const [payModal,   setPayModal]   = useState(null);
  const [payAmt,     setPayAmt]     = useState(0);
  const [payModeVal, setPayModeVal] = useState('CASH');
  const [payRef,     setPayRef]     = useState('');

  // ── Settle a pending Refund Due later (Old Gold value exceeded new purchase, not paid at invoice time) ──
  const [refundModal,    setRefundModal]    = useState(null);
  const [refundAmt,      setRefundAmt]      = useState(0);
  const [refundModeVal,  setRefundModeVal]  = useState('CASH');
  const [payLoading, setPayLoading] = useState(false);
  const [refundLoading, setRefundLoading] = useState(false);

  // ── Load invoices ─────────────────────────────────────────────
  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      // Use tomorrow as "to" so today's invoices are always included
      const from = dateRange[0].format('YYYY-MM-DD');
      const to   = dateRange[1].add(1, 'day').format('YYYY-MM-DD');
      const [invRes, custRes] = await Promise.all([
        billingApi.searchInvoices({ from, to, invoiceType: 'SALE' }),
        crmApi.searchCustomers('', 0, 1000).catch(() => ({ data: [] }))
      ]);
      const list = Array.isArray(invRes.data) ? invRes.data : (invRes.data?.content || []);
      setInvoices(list);
      
      const custs = custRes.data?.content || custRes.data || [];
      const map = {};
      custs.forEach(c => {
        if (c.mobile) map[c.mobile] = c;
        map[c.id] = c;
      });
      setCustomerLookup(map);
    } catch { message.error('Invoices लोड झाल्या नाहीत'); }
    finally { setLoading(false); }
  }, [dateRange]);

  const loadCustomers = useCallback(async (q = '') => {
    setCustLoading(true);
    try {
      const r = await crmApi.searchCustomers(q);
      setCustomers(r.data?.content || r.data || []);
    } catch { /* silent */ }
    finally { setCustLoading(false); }
  }, []);

  // Shared logic for whenever a customer gets selected on the invoice —
  // used both by the manual dropdown onChange AND right after Quick Add,
  // so behaviour (advance balance auto-apply) stays identical either way.
  const applyCustomerSelection = useCallback((cust) => {
    if (cust && cust.advanceBalance > 0) {
      setAdvanceAmount(cust.advanceBalance);
      message.info(`ग्राहकाचे जुने ₹${formatNumber(cust.advanceBalance, lang)} जमा आहेत. ते ॲडव्हान्स मध्ये ऍड केले आहेत.`);
      setTimeout(calcSummary, 100);
    } else {
      setAdvanceAmount(0);
      setTimeout(calcSummary, 100);
    }
  }, [lang]);

  // Quick Add Customer — opens in-place (no new tab), invoice form/state
  // in the background stays exactly as it was; only the customer dropdown
  // gets refreshed and the newly added customer is auto-selected.
  const handleQuickAddCustomer = async (vals) => {
    setAddCustLoading(true);
    try {
      const res = await crmApi.createCustomer({ ...vals, kycStatus: 'PENDING' });
      const newCust = res.data;

      // Refresh dropdown list + lookup map so the new customer shows up immediately
      setCustomers(prev => [newCust, ...prev]);
      setCustomerLookup(prev => ({
        ...prev,
        [newCust.id]: newCust,
        ...(newCust.mobile ? { [newCust.mobile]: newCust } : {}),
      }));

      // Auto-select the new customer in the invoice form — rest of the
      // invoice (items, dates, etc.) is untouched since form state never reset
      invForm.setFieldValue('customerId', newCust.id);
      applyCustomerSelection(newCust);

      message.success(t('quickCustomerAddedSuccess') || '✅ Customer add झाला!');
      setAddCustOpen(false);
      addCustForm.resetFields();
    } catch (e) {
      message.error(e.response?.data?.message || 'Customer add करताना error आला');
    } finally {
      setAddCustLoading(false);
    }
  };

  const loadInventory = useCallback(async (q = '') => {
    setInvLoading(true);
    try {
      // 'search' parameter वापरतो (backend 'search' किंवा 'q' दोन्ही accept करतो)
      const r = await inventoryApi.search({ search: q, status: 'IN_STOCK', size: 100 });
      const items = r.data?.content || r.data || [];
      // id field verify — debug साठी
      if (items.length > 0) {
        console.log('[Inventory] Loaded', items.length, 'items. First item id:', items[0]?.id, 'itemCode:', items[0]?.itemCode);
      }
      setInventoryItems(items);
    } catch (err) {
      console.error('[Inventory] Load error:', err);
    }
    finally { setInvLoading(false); }
  }, []);

  useEffect(() => { loadInvoices(); }, [loadInvoices]);

  const [orderAdvanceMsg, setOrderAdvanceMsg] = useState(null);
  const [advanceAmount, setAdvanceAmount] = useState(0);

  // ── Handle incoming Estimate to Convert ────────────────────────
  useEffect(() => {
    if (location.state?.estimateToConvert) {
      const est = location.state.estimateToConvert;
      setSavedInvoice(null);
      setInvType('LOCAL'); 
      setPayMode('CASH');
      setOldGoldItems([]);
      setOldGoldExchanges([]);
      setRefundPaidNow(0);
      setRefundPayModeVal('CASH');
      
      // Load customers and inventory just in case
      loadCustomers('');
      loadInventory('');

      const items = est.items || [];
      
      if (est.customerId) {
        setCustomers(prev => {
          if (prev.find(c => c.id === est.customerId)) return prev;
          return [{ id: est.customerId, name: est.customerName, mobile: est.customerMobile }, ...prev];
        });
      }

      if (items.length > 0) {
        setInvItems(items.map((it, i) => ({ 
          id: Date.now() + i,
          inventoryId: it.inventoryId,
          tagNumber: it.tagNumber
        })));
        
        const fieldVals = {
          invoiceDate: dayjs(),
          invoiceType: 'LOCAL',
          paymentMode: 'CASH',
          amountPaid: 0,
          customerId: est.customerId,
          originalEstimateId: est.id // save this to mark it as converted later
        };
        setConvertingEstimateId(est.id);
        
        items.forEach((it, idx) => {
          fieldVals[`desc_${idx}`] = it.productDescription || it.descriptionHindi || it.descriptionEnglish || '';
          fieldVals[`metalType_${idx}`] = it.metalType || 'GOLD';
          fieldVals[`purity_${idx}`] = it.purity || '22K';
          fieldVals[`grossWeight_${idx}`] = it.grossWeight || 0;
          fieldVals[`stoneWeight_${idx}`] = it.stoneWeight || 0;
          fieldVals[`making_${idx}`] = it.makingChargeValue || 0;
          fieldVals[`hsn_${idx}`] = it.hsnCode || '7113';
          fieldVals[`qty_${idx}`] = it.quantity || 1;
          fieldVals[`huid_${idx}`] = it.huid || '';
          
          let liveRate = getMetalRate(it.metalType || 'GOLD', it.purity || '22K');
          if (!liveRate || liveRate <= 0) {
            liveRate = it.metalRate || 7000;
          }
          fieldVals[`ratePerGram_${idx}`] = liveRate;
        });
        
        invForm.setFieldsValue(fieldVals);
        setTimeout(calcSummary, 200);
      }
      setInvModal(true);
      
      // Clear state so it doesn't reopen on refresh
      navigate('.', { replace: true, state: {} });
    } else if (location.state?.orderToConvert) {
      const ord = location.state.orderToConvert;
      const pendingItems = location.state.pendingItems || [];
      const tags = location.state.generatedTags || (location.state.generatedTag ? [location.state.generatedTag] : []);
      
      setSavedInvoice(null);
      setInvType('LOCAL'); 
      setPayMode('CASH');
      setOldGoldItems([]);
      setOldGoldExchanges([]);
      setRefundPaidNow(0);
      setRefundPayModeVal('CASH');
      loadCustomers('');
      loadInventory('');

      if (pendingItems.length > 0) {
        setInvItems(pendingItems.map((p, i) => ({ id: Date.now() + i, isFromOrder: true, pendingData: p })));
      } else {
        setInvItems(tags.map((t, i) => ({ id: Date.now() + i, inventoryId: t?.id, tagNumber: t?.tagNumber || t?.itemCode })));
      }
      
      const fieldVals = {
        invoiceDate: dayjs(),
        invoiceType: 'LOCAL',
        paymentMode: 'CASH',
        amountPaid: 0,
        customerId: ord.customerId,
        customerName: ord.customerName,
        customerMobile: ord.customerMobile,
        originalOrderId: ord.id
      };
      setConvertingOrderId(ord.id);
      
      if (pendingItems.length > 0) {
        pendingItems.forEach((p, idx) => {
          fieldVals[`desc_${idx}`] = p.descriptionHindi || p.descriptionEnglish || '';
          fieldVals[`metalType_${idx}`] = p.metalType || 'GOLD';
          fieldVals[`purity_${idx}`] = p.purity || '22K';
          fieldVals[`grossWeight_${idx}`] = p.grossWeight || 0;
          fieldVals[`stoneWeight_${idx}`] = p.stoneWeight || 0;
          fieldVals[`making_${idx}`] = p.makingCharges || 0;
          fieldVals[`hsn_${idx}`] = '7113';
          fieldVals[`huid_${idx}`] = p.huid || '';
          fieldVals[`qty_${idx}`] = p.quantity || 1;
          
          // User requested "chalu darane" (current live rate) for the invoice
          let liveRate = getMetalRate(p.metalType || 'GOLD', p.purity || '22K');
          if (!liveRate || liveRate <= 0) {
            liveRate = p.metalRate || ord.rateAtOrder || ord.metalRate || 7000;
          }
          fieldVals[`ratePerGram_${idx}`] = liveRate;
        });
      } else {
        tags.forEach((tag, idx) => {
          fieldVals[`desc_${idx}`] = tag?.descriptionHindi || tag?.descriptionEnglish || ord.descriptionHindi || ord.descriptionEnglish || '';
          fieldVals[`metalType_${idx}`] = tag?.metalType || ord.metalType || 'GOLD';
          fieldVals[`purity_${idx}`] = tag?.purity || ord.purity || '22K';
          fieldVals[`grossWeight_${idx}`] = tag?.grossWeight || 0;
          fieldVals[`stoneWeight_${idx}`] = tag?.stoneWeight || 0;
          fieldVals[`making_${idx}`] = tag?.makingChargePerGram || 0;
          fieldVals[`hsn_${idx}`] = tag?.hsnCode || '7113';
          fieldVals[`huid_${idx}`] = tag?.huid || '';
          fieldVals[`qty_${idx}`] = 1;
          
          let liveRate = getMetalRate(tag?.metalType || ord.metalType || 'GOLD', tag?.purity || ord.purity || '22K');
          if (!liveRate || liveRate <= 0) {
            liveRate = ord.rateAtOrder || ord.metalRate || 7000;
          }
          fieldVals[`ratePerGram_${idx}`] = liveRate;
        });
      }
      
      invForm.setFieldsValue(fieldVals);
      
      if (ord.advancePaid > 0 || ord.advanceAmount > 0) {
        const adv = ord.advancePaid || ord.advanceAmount;
        setOrderAdvanceMsg(adv);
        setAdvanceAmount(adv);
      }
      
      setTimeout(calcSummary, 200);
      setInvModal(true);
      navigate('.', { replace: true, state: {} });
    }
  }, [location.state, invForm, navigate]);


  // ── Open modal ────────────────────────────────────────────────
  const openModal = () => {
    setOrderAdvanceMsg(null);
    setAdvanceAmount(0);
    setOldGoldItems([]);
    setOldGoldExchanges([]);
    setRefundPaidNow(0);
    setRefundPayModeVal('CASH');
    setSavedInvoice(null);
    setInvItems([{ id: Date.now() }]);
    setInvSummary({ subTotal: 0, cgst: 0, sgst: 0, igst: 0, grandTotal: 0 });
    setInvType('LOCAL'); setPayMode('CASH');
    invForm.resetFields();
    invForm.setFieldsValue({
      invoiceDate: dayjs(), invoiceType: 'LOCAL',
      paymentMode: 'CASH', amountPaid: 0
    });
    loadCustomers('');
    loadInventory('');
    setInvModal(true);
  };

  const closeModal = () => {
    setOrderAdvanceMsg(null);
    setInvModal(false);
    invForm.resetFields();
    setInvItems([{ id: Date.now() }]);
    setInvSummary({ subTotal: 0, cgst: 0, sgst: 0, igst: 0, grandTotal: 0 });
    setAdvanceAmount(0);
    setOldGoldItems([]);
    setOldGoldExchanges([]);
    setRefundPaidNow(0);
    setRefundPayModeVal('CASH');
    setConvertingOrderId(null);
    setConvertingEstimateId(null);
    setInvType('LOCAL');
  };

  // ── Inventory select → auto-fill ──────────────────────────────
  const handleItemSelect = (idx, it) => {
    if (!it) return;

    // Fallback duplicate check for unique items (qty = 1)
    const isAlreadyAdded = invItems.some((item, i) => i !== idx && String(item.inventoryId) === String(it.id));
    const isUniqueItem = !it.quantity || it.quantity <= 1;
    if (isUniqueItem && isAlreadyAdded) {
      message.error(t('itemAlreadyAdded') || 'हा आयटम आधीच ऍड केला आहे!');
      invForm.setFieldsValue({ [`search_${idx}`]: undefined });
      return;
    }

    const rate = getMetalRate(it.metalType, it.purity);
    const name = getItemName(it);
    const canonicalTag = it.itemCode || it.tagNumber || '';

    console.log('[ItemSelect] idx:', idx, '| it.id:', it.id, '| itemCode:', it.itemCode, '| name:', name);
    // BUG FIX: inventoryId आणि tagNumber form.Item नसल्यामुळे
    // values मध्ये येत नव्हते — आता invItems state मध्ये store करतो
    // जेणेकरून handleSaveInvoice मध्ये directly वाचता येईल
    setInvItems(prev => prev.map((item, i) =>
      i === idx
        ? { ...item, inventoryId: it.id, tagNumber: canonicalTag, maxQty: it.quantity || 1 }
        : item
    ));

    invForm.setFieldsValue({
      [`desc_${idx}`]:         name,
      [`metalType_${idx}`]:    it.metalType  || 'GOLD',
      [`purity_${idx}`]:       it.purity     || '22K',
      [`grossWeight_${idx}`]:  it.grossWeight || 0,
      [`stoneWeight_${idx}`]:  it.stoneWeight || 0,
      [`ratePerGram_${idx}`]:  rate,
      [`making_${idx}`]:       it.makingChargeValue || (it.makingChargePerGram ? it.makingChargePerGram * (it.netWeight || it.grossWeight || 1) : 0) || ((it.metalType || 'GOLD') === 'SILVER' ? settingsObj.defaultSilverMakingPerGram || 0 : settingsObj.defaultGoldMakingPerGram || 0) * (it.netWeight || it.grossWeight || 0),
      [`hsn_${idx}`]:          it.hsnCode    || '7113',
      [`qty_${idx}`]:          1,
      [`huid_${idx}`]:         it.huid       || '',
    });
    setTimeout(calcSummary, 0);
  };

  // ── Purity / Metal change → recalc rate ──────────────────────
  const recalcRate = (idx) => {
    const metal  = invForm.getFieldValue(`metalType_${idx}`) || 'GOLD';
    const purity = invForm.getFieldValue(`purity_${idx}`)    || '22K';
    invForm.setFieldValue(`ratePerGram_${idx}`, getMetalRate(metal, purity));
    setTimeout(calcSummary, 0);
  };

  // ── Live summary ──────────────────────────────────────────────
  const calcSummary = () => {
    const vals = invForm.getFieldsValue();
    let sub = 0;
    invItems.forEach((_, i) => {
      const gross  = parseFloat(vals[`grossWeight_${i}`] || 0);
      const stone  = parseFloat(vals[`stoneWeight_${i}`] || 0);
      const rate   = parseFloat(vals[`ratePerGram_${i}`] || 0);
      const making = parseFloat(vals[`making_${i}`]      || 0);
      const disc   = parseFloat(vals[`discount_${i}`]    || 0);
      const qty    = parseFloat(vals[`qty_${i}`]         || 1);
      sub += ((Math.max(gross - stone, 0) * rate) + making - disc) * qty;
    });
    sub = Math.max(sub, 0);
    const applyGst = vals.applyGst !== false;
    const isIGST = invType === 'INTERSTATE';
    const cgst   = (applyGst && !isIGST) ? sub * 0.015 : 0;
    const sgst   = (applyGst && !isIGST) ? sub * 0.015 : 0;
    const igst   = (applyGst && isIGST) ? sub * 0.03 : 0;
    const grand  = sub + cgst + sgst + igst;

    // ── Old Gold Exchange — same "melt value" formula as backend (BillingEngineService) ──
    // exchangeValue = (grossWeight - stoneWeight) × purityFactor × (1 - meltingLoss/100) × PURE-metal-rate
    // Works for both GOLD (pure = 24K) and SILVER (pure = 999) — purityFactor does the fineness conversion,
    // so the rate must always be the PURE reference rate, never a fineness-specific market rate (else the
    // purity discount gets applied twice and undervalues what the customer is owed).
    const exchanges = [];
    oldGoldItems.forEach((_, idx) => {
      const ogGross    = parseFloat(vals[`oldGoldGrossWeight_${idx}`] || 0);
      if (ogGross <= 0) return; // skip incomplete rows in live preview
      const ogStone    = parseFloat(vals[`oldGoldStoneWeight_${idx}`] || 0);
      const ogPurity   = vals[`oldGoldPurity_${idx}`] || '22K';
      const isSilverOg = String(ogPurity).startsWith('SILVER_');
      const ogMelting  = vals[`oldGoldMeltingLossPercent_${idx}`] != null ? parseFloat(vals[`oldGoldMeltingLossPercent_${idx}`]) : 2.5;
      const ogFactor   = OLD_GOLD_PURITY_FACTOR[ogPurity] ?? 0.916;
      const ogMetalWt  = Math.max(ogGross - ogStone, 0);
      // Backend locks goldRateLocked = today's 24K (pure gold) rate / silverRateLocked = today's 999 (pure silver) rate.
      const ogRate     = isSilverOg
        ? (silverRateObj?.silverRate999PerKg ? Number((silverRateObj.silverRate999PerKg / 1000).toFixed(2)) : Number(silverRateObj?.silverRatePerGram || 0))
        : getMetalRate('GOLD', '24K');
      const ogPureWt   = ogMetalWt * ogFactor * (1 - ogMelting / 100);
      const ogValue    = Number((ogPureWt * ogRate).toFixed(2));
      exchanges.push({
        itemDescription: vals[`oldGoldItemDescription_${idx}`] || '',
        metalType: isSilverOg ? 'SILVER' : 'GOLD',
        grossWeight: ogGross, stoneWeight: ogStone, metalWeight: Number(ogMetalWt.toFixed(3)),
        purity: ogPurity, purityFactor: ogFactor, meltingLossPercent: ogMelting,
        pureMetalWeight: Number(ogPureWt.toFixed(3)), goldRatePerGram: ogRate, exchangeValue: ogValue,
      });
    });
    setOldGoldExchanges(exchanges);
    const totalExchangeValue = exchanges.reduce((s, e) => s + (e.exchangeValue || 0), 0);

    let net = grand;
    net -= totalExchangeValue;
    net -= advanceAmount;
    net = Number(net.toFixed(2));

    setInvSummary({
      subTotal: Number(sub.toFixed(2)),
      cgst: Number(cgst.toFixed(2)),
      sgst: Number(sgst.toFixed(2)),
      igst: Number(igst.toFixed(2)),
      grandTotal: Number(grand.toFixed(2)),
      // BUG FIX: previously always clamped with Math.max(0, net), which hid the case where
      // Old Gold value exceeds the new purchase (customer should get a refund). netPayable is
      // shown signed here; refundDue below is the always-positive amount owed TO the customer.
      netPayable: net >= 0 ? net : 0,
      refundDue: net < 0 ? Number((-net).toFixed(2)) : 0,
    });
    // Keep refundPaidNow from ever exceeding the (possibly just-reduced) refund total
    const newRefundDue = net < 0 ? Number((-net).toFixed(2)) : 0;
    setRefundPaidNow(prev => Math.min(prev, newRefundDue));
  };

  const handleSaveInvoice = async (values) => {
    setSaving(true);
    try {
      const vals = invForm.getFieldsValue();
      const items = [];
      
      // We must await inventoryApi.add if there are pending items
      for (let i = 0; i < invItems.length; i++) {
        const itemState = invItems[i];
        let inventoryId = itemState.inventoryId || '';
        let tagNum = itemState.tagNumber || '';
        
        if (itemState.isFromOrder && !inventoryId) {
          const payload = {
            itemCode: 'ORD-' + (values.originalOrderId || Date.now()) + '-' + i,
            descriptionHindi: values[`desc_${i}`] || '',
            descriptionEnglish: values[`desc_${i}`] || '',
            metalType: values[`metalType_${i}`] || 'GOLD',
            purity: values[`purity_${i}`] || '22K',
            grossWeight: values[`grossWeight_${i}`] || 0,
            netWeight: (values[`grossWeight_${i}`] || 0) - (values[`stoneWeight_${i}`] || 0),
            quantity: parseInt(values[`qty_${i}`] || 1),
            huid: values[`huid_${i}`] || '',
            status: 'IN_STOCK',
            itemType: 'CUSTOM_ORDER'
          };
          try {
            const res = await inventoryApi.add(payload);
            inventoryId = res.data.id;
            tagNum = res.data.itemCode;
          } catch(err) {
            console.error("Failed to add inventory tag during invoice save", err);
          }
        }
        
        const gross   = parseFloat(values[`grossWeight_${i}`] || 0);
        const stone   = parseFloat(values[`stoneWeight_${i}`] || 0);
        const netWt   = Math.max(gross - stone, 0);
        const rate    = parseFloat(values[`ratePerGram_${i}`] || 0);
        const making  = parseFloat(values[`making_${i}`]      || 0);
        const disc    = parseFloat(values[`discount_${i}`]    || 0);
        const qty     = parseInt(values[`qty_${i}`]           || 1);

        items.push({
          descriptionEnglish: inventoryId ? '' : (values[`desc_${i}`] || ''),
          descriptionHindi:   inventoryId ? '' : (values[`desc_${i}`] || ''),
          metalType:         values[`metalType_${i}`],
          purity:            values[`purity_${i}`],
          hsnCode:           values[`hsn_${i}`]   || '7113',
          quantity:          qty,
          grossWeight:       gross,
          stoneWeight:       stone,
          netWeight:         netWt,
          metalRate:         rate,
          makingChargeValue: making,
          makingChargeType:  'FIXED',
          lineDiscount:      disc,
          huid:              values[`huid_${i}`]  || '',
          ...(inventoryId ? { inventoryId } : {}),
          ...(tagNum       ? { tagNumber: tagNum } : {}),
        });
      }

      const cust      = customers.find(c => c.id === values.customerId);
      const custName  = cust ? (getCustomerName ? getCustomerName(cust) : (cust.name || cust.nameHindi || '')) : '';
      
      const payload = {
        customerId:       values.customerId,
        customerName:     custName,
        customerMobile:   cust?.mobile || '',
        customerGstin:    cust?.gstin  || '',
        invoiceDate:      values.invoiceDate?.format('YYYY-MM-DD') || dayjs().format('YYYY-MM-DD'),
        invoiceType:      values.invoiceType || 'LOCAL',
        applyGst:         values.applyGst !== false,
        paymentMode:      values.paymentMode || 'CASH',
        bankUtr:          values.bankUtr  || '',
        chequeNo:         values.chequeNo || '',
        narration:        values.narration || '',
        items,
        totalGrossWeight: items.reduce((s, it) => s + (it.grossWeight * (it.quantity || 1)), 0),
        totalNetWeight:   items.reduce((s, it) => s + (it.netWeight * (it.quantity || 1)),   0),
        subTotal: invSummary.subTotal,
        cgst: invSummary.cgst,
        sgst: invSummary.sgst,
        igst: invSummary.igst,
        grandTotal: invSummary.grandTotal,
        advanceDeduction: advanceAmount,
        // Old Gold Exchange — backend (BillingEngineService) recalculates exchangeValue authoritatively
        // from these fields + today's locked gold rate, so only the raw inputs need to be sent.
        // Supports multiple old gold/silver items in a single invoice.
        ...(oldGoldExchanges.length > 0 ? {
          exchanges: oldGoldExchanges.map(ex => ({
            itemDescription: ex.itemDescription,
            metalType: ex.metalType,
            grossWeight: ex.grossWeight,
            stoneWeight: ex.stoneWeight,
            purity: ex.purity,
            purityFactor: ex.purityFactor,
            meltingLossPercent: ex.meltingLossPercent,
          }))
        } : {}),
        netPayable: invSummary.netPayable,
        amountPaid: values.amountPaid || 0,
        balanceDue: Number(Math.max(0, invSummary.netPayable - (values.amountPaid || 0)).toFixed(2)),
        // Refund settlement — how much of a due refund (Old Gold value exceeded new purchase)
        // the shop is handing back right now vs. keeping as a pending balance owed to the customer.
        ...(invSummary.refundDue > 0 ? {
          refundPaid: refundPaidNow || 0,
          refundPayMode: refundPayModeVal,
        } : {}),
        originalEstimateId: values.originalEstimateId,
        originalOrderId: values.originalOrderId,
        status:           'CONFIRMED',
      };

      const res   = await billingApi.createInvoice(payload);
      const saved = res.data;
      message.success(`✅ Invoice जतन — ${saved.invoiceNumber}`);

      // If this was converted from an estimate, update the estimate status
      const originalEstId = values.originalEstimateId || convertingEstimateId;
      if (originalEstId) {
        try {
          // Since we changed backend to just mark as CONVERTED without creating a duplicate
          await api.put(`/billing/invoices/${originalEstId}/convert-to-sale`);
        } catch (e) {
          console.error('Failed to mark estimate as converted', e);
        }
      }
      
      const originalOrdId = values.originalOrderId || convertingOrderId;
      if (originalOrdId) {
        try {
          await api.put(`/orders/${originalOrdId}/status?status=DELIVERED`);
        } catch (e) {}
      }

      setSavedInvoice(saved);
      closeModal();
      // Reload with slight delay so backend has saved the record
      setTimeout(() => loadInvoices(), 500);
    } catch (e) {
      const errMsg = e?.response?.data?.message || e?.message || 'Invoice जतन झाली नाही';
      message.error(errMsg);
      console.error('Invoice save error:', e?.response?.data || e);
    } finally {
      setSaving(false);
    }
  };

  // ── PDF Download ──────────────────────────────────────────────
  const downloadPdf = async (id, invoiceNumber) => {
    try {
      const res = await billingApi.printPdf(id);
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a   = document.createElement('a');
      a.href = url; a.download = `${invoiceNumber}.pdf`; a.click();
      window.URL.revokeObjectURL(url);
    } catch { message.error('PDF download झाले नाही'); }
  };

  // ── Pay balance ───────────────────────────────────────────────
  const handlePaySave = async () => {
    if (!payAmt || payAmt <= 0) { message.error('रक्कम द्या'); return; }
    setPayLoading(true);
    try {
      await billingApi.addPayment({
        invoiceId:     payModal.id,
        invoiceNumber: payModal.invoiceNumber,
        customerId:    payModal.customerId,
        customerName:  payModal.customerName,
        amount:        payAmt,
        paymentMode:   payModeVal,
        referenceNo:   payRef,
      });
      message.success(`✅ ₹${formatNumber(payAmt, lang)} Payment जतन`);
      setPayModal(null); setPayRef('');
      setTimeout(() => loadInvoices(), 400);
    } catch (e) {
      message.error(e?.response?.data?.message || 'Payment error');
    } finally { setPayLoading(false); }
  };

  // ── Settle a pending Refund Due (customer being paid back later) ──
  const handleRefundSave = async () => {
    if (!refundAmt || refundAmt <= 0) { message.error('रक्कम द्या'); return; }
    setRefundLoading(true);
    try {
      await billingApi.addRefundPayment({
        invoiceId:     refundModal.id,
        invoiceNumber: refundModal.invoiceNumber,
        amount:        refundAmt,
        refundPayMode: refundModeVal,
      });
      message.success(`✅ ₹${formatNumber(refundAmt, lang)} Refund ग्राहकाला दिलं`);
      setRefundModal(null);
      setTimeout(() => loadInvoices(), 400);
    } catch (e) {
      message.error(e?.response?.data?.message || 'Refund error');
    } finally { setRefundLoading(false); }
  };

  // ── Table columns ─────────────────────────────────────────────
  // ── Table columns ─────────────────────────────────────────────────────────
  const invCols = [
    {
      title: t('invoiceNo') || 'Invoice No', dataIndex: 'invoiceNumber', key: 'no', width: 145,
      render: v => <Text code style={{ color: '#B8860B', fontSize: 12 }}>{v}</Text>,
    },
    {
      title: t('customer') || 'ग्राहक',
      key: 'cust',
      render: (_, r) => {
        const cust = customerLookup[r.customerId] || customerLookup[r.customerMobile];
        return cust ? getCustomerName(cust) : (lf(r, 'customerName') || r.customerName || '-');
      }
    },
    {
      title: t('invoiceDate') || 'दिनांक', dataIndex: 'invoiceDate', key: 'dt', width: 90,
      render: v => v ? dayjs(v).format('DD/MM/YY') : '—',
    },
    {
      title: t('grandTotal') || 'Grand Total', dataIndex: 'grandTotal', key: 'tot', align: 'right',
      render: v => <Text strong style={{ color: '#B8860B' }}>{fmt(v)}</Text>,
    },
    {
      title: t('amountPaid') || 'Paid', dataIndex: 'amountPaid', key: 'paid', align: 'right', width: 100,
      render: v => <Text style={{ color: '#52c41a' }}>{fmt(v)}</Text>,
    },
    {
      title: t('balance') || 'Balance', dataIndex: 'balanceDue', key: 'bal', align: 'right', width: 110,
      render: (v, r) => Number(r.refundDue || 0) > 0
        ? <Text style={{ color: '#c41d7f', fontWeight: 700 }}>
            ↩️ {fmt(r.refundDue)}{Number(r.refundPaid || 0) > 0 ? <div style={{ fontSize: 10, fontWeight: 400 }}>({fmt(r.refundPaid)} {t('alreadyGiven', 'दिलं')})</div> : null}
          </Text>
        : Number(v) > 0
          ? <Text style={{ color: '#E24B4A', fontWeight: 700 }}>{fmt(v)}</Text>
          : (r.status === 'REFUND_PAID'
              ? <Text style={{ color: '#52c41a' }}>✅ {t('refundGivenStatus', 'Refund दिलं')}</Text>
              : <Text style={{ color: '#52c41a' }}>✅ {t('paidStatus') || 'पूर्ण'}</Text>),
    },
    {
      title: t('status') || 'Status', dataIndex: 'status', key: 'st', width: 90,
      render: s => <Tag color={statusColor[s] || 'default'}>{t(s) || s || '—'}</Tag>,
    },
    {
      title: t('actions') || 'Action', key: 'action', width: 100,
      render: (_, r) => (
        <Space size={4}>
          <Button size="small" icon={<PrinterOutlined />}
            onClick={() => triggerPrint(r)} />
          {Number(r.balanceDue || 0) > 0 && r.status !== 'CANCELLED' && r.status !== 'RETURNED' && (
            <Button size="small" icon={<DollarOutlined />}
              style={{ color: '#52c41a', borderColor: '#52c41a' }}
              onClick={() => {
                setPayModal(r);
                setPayAmt(Number(r.balanceDue || 0));
                setPayModeVal('CASH'); setPayRef('');
              }}>
              {t('payBtn', 'Pay')}
            </Button>
          )}
          {Number(r.refundDue || 0) > 0 && r.status !== 'CANCELLED' && (
            <Button size="small" icon={<DollarOutlined />}
              style={{ color: '#c41d7f', borderColor: '#c41d7f' }}
              onClick={() => {
                setRefundModal(r);
                setRefundAmt(Number(r.refundDue || 0));
                setRefundModeVal('CASH');
              }}>
              {t('refundBtn', 'Refund')}
            </Button>
          )}
        </Space>
      ),
    },
  ];

  // ── Rate label for UI ─────────────────────────────────────────
  const rateLabel = gold22kPer1g
    ? `${t('metalRate') || 'Rate'} (₹/g) — [22K live: ₹${gold22kPer1g.toFixed(0)}/g | 10g: ₹${gold22kPer10g.toFixed(0)}]`
    : `${t('metalRate') || 'Rate'} (₹/g)`;

  // ─────────────────────────────────────────────────────────────
  return (
    <div>
      {/* Header */}
      <div style={{
        background: 'linear-gradient(135deg,#B8860B,#DAA520,#FFD700)',
        borderRadius: 10, padding: '12px 18px', marginBottom: 14, color: '#fff',
      }}>
        <Title level={4} style={{ margin: 0, color: '#fff' }}>
          <ShoppingCartOutlined style={{ marginRight: 8 }} />
          {t('billing') || 'Sales Invoice (विक्री बिल)'}
        </Title>
      </div>

      {/* Filter row */}
      <Row justify="space-between" align="middle" style={{ marginBottom: 10 }}>
        <Space>
          <RangePicker value={dateRange} onChange={v => setDateRange(v)}
            format="DD/MM/YYYY" size="small" />
          <Button size="small" icon={<ReloadOutlined />} onClick={loadInvoices}>
            {t('search') || 'Search'}
          </Button>
        </Space>
        <Button type="primary" icon={<PlusOutlined />} onClick={openModal}
          style={{ background: '#B8860B', borderColor: '#B8860B' }}>
          {t('newBill') || '+ नवीन Invoice'}
        </Button>
      </Row>

      {/* Saved invoice success box */}
      {savedInvoice && (
        <Card size="small" style={{ marginBottom: 12, background: '#FFFDE7', border: '1px solid #FFD54F' }}>
          <Row align="middle" gutter={16}>
            <Col flex="auto">
              <div style={{ fontWeight: 700, color: '#B8860B', marginBottom: 4 }}>
                <CheckCircleOutlined style={{ marginRight: 6 }} />
                {t('invoiceSaved') || 'Invoice जतन'} — <span style={{ fontFamily: 'monospace' }}>{savedInvoice.invoiceNumber}</span>
              </div>
              <div style={{ fontSize: 12, color: '#555' }}>
                {t('customer') || 'ग्राहक'}: <b>{savedInvoice.customerName}</b> &nbsp;|&nbsp;
                Grand Total: <b>{fmt(savedInvoice.grandTotal)}</b> &nbsp;|&nbsp;
                {t('paid') || 'Paid'}: <b style={{ color: '#52c41a' }}>{fmt(savedInvoice.amountPaid)}</b> &nbsp;|&nbsp;
                {t('balance') || 'Balance'}: <b style={{ color: Number(savedInvoice.balanceDue) > 0 ? '#E24B4A' : '#52c41a' }}>
                  {Number(savedInvoice.balanceDue) > 0 ? fmt(savedInvoice.balanceDue) : `✅ ${t('paidStatus') || 'पूर्ण'}`}
                </b>
              </div>
            </Col>
            <Col>
              <Space wrap>
                <Button size="small" icon={<PrinterOutlined />}
                  onClick={() => triggerPrint(savedInvoice)}>
                  {t('print') || 'Print'}
                </Button>
                {Number(savedInvoice.balanceDue || 0) > 0 && savedInvoice.status !== 'CANCELLED' && savedInvoice.status !== 'RETURNED' && (
                  <Button size="small" icon={<DollarOutlined />}
                    style={{ color: '#52c41a', borderColor: '#52c41a' }}
                    onClick={() => { setPayModal(savedInvoice); setPayAmt(Number(savedInvoice.balanceDue)); setPayModeVal('CASH'); setPayRef(''); }}>
                    {t('balancePay') || 'Balance Pay'}
                  </Button>
                )}
                <Button size="small"
                  style={{ background: '#B8860B', borderColor: '#B8860B', color: '#fff' }}
                  onClick={openModal}>{t('new') || '+ नवीन'}</Button>
                <Button size="small" onClick={() => setSavedInvoice(null)}>{t('close') || 'बंद'}</Button>
              </Space>
            </Col>
          </Row>
        </Card>
      )}

      {/* Table */}
      <Card>
        <Table
          dataSource={invoices} columns={invCols} rowKey="id"
          loading={loading} size="small"
          pagination={{ pageSize: 15 }}
          scroll={{ x: true }}
          locale={{ emptyText: <Empty description={t('noInvoices') || "कोणतीही invoice नाही"} /> }}
          expandable={{
            expandedRowRender: r => (
              <Table scroll={{ x: true }} dataSource={r.items || []} rowKey={(_, i) => i} size="small" pagination={false}
                columns={[
                  { title: t('item') || 'Item',   dataIndex: 'descriptionHindi' },
                  { title: t('metal') || 'Metal',  dataIndex: 'metalType' },
                  { title: t('purity') || 'Purity', dataIndex: 'purity' },
                  { title: t('qty') || 'Qty', dataIndex: 'quantity' },
                  { title: t('grossWeight') || 'Gross',  dataIndex: 'grossWeight',      render: wt },
                  { title: t('netWeight') || 'Net',    dataIndex: 'netWeight',        render: wt },
                  { title: t('ratePerGram') || '₹/g',   dataIndex: 'metalRate',        render: v => `₹${v}` },
                  { title: t('making') || 'Making', dataIndex: 'makingChargeValue',render: fmt },
                  { title: t('huid') || 'HUID',   dataIndex: 'huid' },
                  { title: t('tagNo') || 'Tag',    dataIndex: 'tagNumber' },
                  { title: t('amount') || 'Amount', dataIndex: 'lineTotal',        render: fmt },
                ]} />
            ),
          }}
        />
      </Card>

      {/* ══════════════════════════════════════════════════
          INVOICE MODAL
          ══════════════════════════════════════════════════ */}
      <Modal
        title={
          <div style={{ background: `linear-gradient(135deg, #B8860B, #d4a017)`, color: '#fff', padding: '12px 16px', margin: '-20px -20px 20px -20px', borderRadius: '8px 8px 0 0' }}>
            <ShoppingCartOutlined style={{ marginRight: 8 }} />
            {t('newSalesInvoice') || 'नवीन Sales Invoice (विक्री बिल)'}
          </div>
        }
        open={invModal} onCancel={closeModal} footer={null}
        width={1100} destroyOnHidden
        styles={{ body: { maxHeight: '80vh', overflowY: 'auto', padding: '16px 20px' } }}
      >
        {orderAdvanceMsg && (
          <div style={{ padding: '8px 12px', background: '#fffbe6', border: '1px solid #ffe58f', borderRadius: 4, marginBottom: 16 }}>
            <b>{t('note', 'Note')}:</b> {t('orderAdvancePaid', 'Customer already paid an advance of')} <b>₹{orderAdvanceMsg}</b>. 
            {t('orderAdvanceNote', ' This amount is already credited to their ledger. Final balance will automatically adjust.')}
          </div>
        )}
        <Form form={invForm} layout="vertical"
          onFinish={handleSaveInvoice} onValuesChange={(changedValues, allValues) => {
            Object.keys(changedValues).forEach(key => {
              if (key.startsWith('grossWeight_') || key.startsWith('netWeight_')) {
                const i = key.split('_')[1];
                const metalType = allValues[`metalType_${i}`] || 'GOLD';
                const weight = Number(changedValues[key]) || 0;
                const makingPerGram = metalType === 'SILVER' ? settingsObj.defaultSilverMakingPerGram : settingsObj.defaultGoldMakingPerGram;
                
                // Only auto-update if the item is not from inventory/order (because those are locked anyway)
                // But if they are somehow editable, we recalculate.
                if (makingPerGram && weight > 0) {
                  invForm.setFieldValue(`making_${i}`, weight * makingPerGram);
                }
              }
            });
            calcSummary();
          }} size="small">
          <Form.Item name="originalEstimateId" hidden><Input /></Form.Item>
          <Form.Item name="originalOrderId" hidden><Input /></Form.Item>

          {/* A — Invoice Header */}
          <Divider orientation="left"
            style={{ fontSize: 12, color: '#B8860B', margin: '0 0 10px' }}>
            A — {t('invoiceHeader') || 'Invoice Header'}
          </Divider>
          <Row gutter={[8, 8]}>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="invoiceDate" label={t('invoiceDate') || "Invoice दिनांक"} initialValue={dayjs()}>
                <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="invoiceType" label={t('invoiceType') || "Invoice Type"} initialValue="LOCAL">
                <Select onChange={v => { setInvType(v); setTimeout(calcSummary, 0); }}>
                  <Option value="LOCAL">{t('localIntraState')}</Option>
                  <Option value="INTERSTATE">{t('interStateIgst')}</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="applyGst" label="Apply GST?" valuePropName="checked" initialValue={true}>
                <Switch onChange={() => setTimeout(calcSummary, 0)} checkedChildren="Yes" unCheckedChildren="No" />
              </Form.Item>
            </Col>
          </Row>

          {/* B — Customer */}
          <Divider orientation="left"
            style={{ fontSize: 12, color: '#B8860B', margin: '4px 0 10px' }}>
            B — {t('customerDetails') || 'Customer (ग्राहक)'}
          </Divider>
          <Row gutter={[8, 8]}>
            <Col xs={24} sm={24} md={16}>
              <Form.Item name="customerId" 
                label={
                  <span>
                    {t('selectCustomer') || "ग्राहक निवडा"}
                    <a onClick={() => setAddCustOpen(true)} style={{ marginLeft: 16, fontSize: 12, color: '#B8860B', fontWeight: 600, cursor: 'pointer' }}>+ Add Customer</a>
                  </span>
                }
                rules={[{ required: true, message: t('selectCustomerError') || 'ग्राहक निवडणे आवश्यक' }]}>
                <Select showSearch filterOption={false} loading={custLoading}
                  placeholder={t('searchCustPlaceholder') || "नाव किंवा मोबाईल टाइप करा..."}
                  onSearch={q => loadCustomers(q)}
                  onChange={(val) => {
                    const cust = customers.find(c => c.id === val);
                    applyCustomerSelection(cust);
                  }}
                  optionLabelProp="label"
                  notFoundContent={custLoading ? 'Loading...' : t('noCustomerFound') || 'ग्राहक सापडला नाही'}>
                  {customers.map(c => {
                    const name = getCustomerName ? getCustomerName(c) : (c.name || c.nameHindi || [c.firstName, c.middleName, c.lastName].filter(Boolean).join(' ') || '');
                    const labelText = c.mobile ? `${name} - ${c.mobile}` : name;
                    return (
                      <Option key={c.id} value={c.id} label={labelText}>
                        <span style={{ fontWeight: 600 }}>{name}</span>
                        {c.mobile && (
                          <span style={{ color: '#B8860B', marginLeft: 8, fontSize: 12 }}>
                            📱 {c.mobile}
                          </span>
                        )}
                      </Option>
                    );
                  })}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          {/* C — Items */}
          <Divider orientation="left"
            style={{ fontSize: 12, color: '#B8860B', margin: '4px 0 10px' }}>
            C — {t('items') || 'Items (वस्तू)'}
          </Divider>

          {invItems.map((item, idx) => (
            <Card key={item.id} size="small"
              style={{ marginBottom: 8, background: '#fffde7', border: '0.5px solid #ffe082' }}
              extra={invItems.length > 1 && (
                <Button size="small" danger icon={<DeleteOutlined />}
                  onClick={() => {
                    const currentFields = invForm.getFieldsValue(true);
                    const fieldsToUpdate = {};
                    const currentLength = invItems.length;
                    for (let i = idx; i < currentLength - 1; i++) {
                      Object.keys(currentFields).forEach(key => {
                        if (key.endsWith(`_${i + 1}`)) {
                          const prefix = key.substring(0, key.lastIndexOf('_'));
                          fieldsToUpdate[`${prefix}_${i}`] = currentFields[key];
                        }
                      });
                    }
                    Object.keys(currentFields).forEach(key => {
                      if (key.endsWith(`_${currentLength - 1}`)) {
                        fieldsToUpdate[key] = undefined;
                      }
                    });
                    invForm.setFieldsValue(fieldsToUpdate);
                    setInvItems(p => p.filter((_,i) => i !== idx));
                    setTimeout(calcSummary, 50);
                  }}>{t('remove') || 'काढा'}</Button>
              )}>

              {/* Row 1 */}
              <Row gutter={[6, 6]}>
                <Col xs={24} sm={12} md={7}>
                  <Form.Item label={t('searchInventoryTag') || "Inventory / Tag No. शोधा"}>
                    <Select showSearch filterOption={false} loading={invLoading}
                      placeholder={t('searchTagPlaceholder') || "Tag / नाव search करा..."}
                      onSearch={q => loadInventory(q)}
                      onSelect={(val) => {
                        // BUG FIX: Ant Design Select च्या onSelect मध्ये opt.item येत नाही
                        // कारण custom props option object मध्ये pass होत नाहीत
                        // val = it.id (Option value) — त्यावरून inventoryItems मधून item शोधतो
                        const selectedItem = inventoryItems.find(x => x.id === val);
                        handleItemSelect(idx, selectedItem);
                      }}
                      onClear={() => {
                        // Item clear केल्यावर state मधला inventoryId/tagNumber पण clear करा
                        setInvItems(prev => prev.map((item, i) =>
                          i === idx ? { ...item, inventoryId: null, tagNumber: null } : item
                        ));
                      }}
                      optionLabelProp="label" allowClear
                      notFoundContent={invLoading ? 'Loading...' : t('noStock') || 'Stock नाही'}>
                      {inventoryItems.map(it => {
                        const name = getItemName(it);
                        const canonicalTag  = it.itemCode || it.tagNumber || '';
                        const caratLabel    = it.carat ? `${it.carat}K` : (it.purity || '—');
                        const grossWt       = Number(it.grossWeight || 0).toFixed(3);
                        const netWt         = Number(it.netWeight   || 0).toFixed(3);
                        const dropLabel     = `${name} | ${caratLabel} | ${netWt}g`;
                        
                        // Prevent selecting the same inventory item in another row IF its stock is 1
                        // If stock > 1, allow selecting again or increasing qty
                        const isAlreadySelected = invItems.some((item, i) => i !== idx && String(item.inventoryId) === String(it.id));
                        const isUniqueItem = !it.quantity || it.quantity <= 1;
                        const shouldDisable = isUniqueItem && isAlreadySelected;

                        return (
                          <Option key={it.id} value={it.id}
                            label={dropLabel} item={it} disabled={shouldDisable}>
                            {/* Line 1: नाव — prominent */}
                            <div style={{ fontWeight: 700, fontSize: 12, color: '#222' }}>
                              {name}
                              {it.huid && (
                                <span style={{ marginLeft: 6, fontSize: 9,
                                  background: '#e3f2fd', color: '#1565c0',
                                  borderRadius: 3, padding: '1px 4px' }}>
                                  {it.huid}
                                </span>
                              )}
                            </div>
                            {/* Line 2: Carat + Weights + Code */}
                            <div style={{ fontSize: 10, color: '#777', marginTop: 1 }}>
                              <span style={{ background: '#fff8e1', color: '#B8860B',
                                borderRadius: 3, padding: '1px 5px', marginRight: 6 }}>
                                {caratLabel}
                              </span>
                              Gross: {grossWt}g &nbsp;|&nbsp; Net: {netWt}g
                              {canonicalTag && (
                                <span style={{ marginLeft: 8, fontFamily: 'monospace',
                                  color: '#aaa', fontSize: 9 }}>
                                  {canonicalTag}
                                </span>
                              )}
                            </div>
                          </Option>
                        );
                      })}
                    </Select>
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={5}>
                  <Form.Item name={`desc_${idx}`} label={t('itemDescription') || "Item वर्णन"}
                    rules={[{ required: true, message: t('enterItemNameError') || 'Item नाव द्या' }]}>
                    <Input placeholder="Ring / Necklace / मंगळसूत्र..." />
                  </Form.Item>
                </Col>
                <Col xs={12} sm={8} md={5}>
                  <Form.Item name={`metalType_${idx}`} label={t('metal') || "Metal"}
                    rules={[{ required: true }]}>
                    <Select onChange={() => recalcRate(idx)}>
                      <Option value="GOLD">{t('gold') || 'Gold (सोने)'}</Option>
                      <Option value="SILVER">{t('silver') || 'Silver (चांदी)'}</Option>
                      <Option value="DIAMOND">{t('diamond')}</Option>
                      <Option value="PLATINUM">{t('platinum')}</Option>
                    </Select>
                  </Form.Item>
                </Col>
                <Col xs={12} sm={8} md={4}>
                  <Form.Item name={`purity_${idx}`} label={t('purity') || "Purity"}>
                    <Select onChange={() => recalcRate(idx)}>
                      {purityOptions.map(p => <Option key={p} value={p}>{p}</Option>)}
                    </Select>
                  </Form.Item>
                </Col>
                <Col xs={12} sm={8} md={3}>
                  <Form.Item name={`qty_${idx}`} label={t('quantity') || "Qty"} initialValue={1}>
                    <InputNumber min={1} max={item.maxQty || 999} style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
              </Row>

              {/* Row 2 */}
              <Row gutter={[6, 6]}>
                <Col xs={12} sm={8} md={4}>
                  <Form.Item name={`grossWeight_${idx}`} label={t('grossWeightG2') || "Gross Wt (g)"}
                    rules={[{ required: true, message: t('enterWeightError') || 'Weight द्या' }]}>
                    <InputNumber min={0} precision={3} style={{ width: '100%' }} disabled={!!item.inventoryId || !!item.isFromOrder} />
                  </Form.Item>
                </Col>
                <Col xs={12} sm={8} md={4}>
                  <Form.Item name={`stoneWeight_${idx}`} label={t('stoneWeightG2') || "Stone Wt (g)"} initialValue={0}>
                    <InputNumber min={0} precision={3} style={{ width: '100%' }} disabled={!!item.inventoryId || !!item.isFromOrder} />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={8} md={5}>
                  <Form.Item name={`ratePerGram_${idx}`}
                    label={<span style={{ fontSize: 11 }}>{rateLabel}</span>}
                    rules={[{ required: true, message: t('enterRateError') || 'Rate द्या' }]}>
                    <InputNumber min={0} precision={2} style={{ width: '100%' }} addonBefore="₹" />
                  </Form.Item>
                </Col>
                <Col xs={12} sm={8} md={4}>
                  <Form.Item name={`making_${idx}`} label={t('makingCharges') || "Making (₹)"} initialValue={0}>
                    <InputNumber min={0} precision={2} style={{ width: '100%' }} addonBefore="₹" />
                  </Form.Item>
                </Col>
                <Col xs={12} sm={8} md={4}>
                  <Form.Item name={`discount_${idx}`} label={t('discount') || "Discount (₹)"} initialValue={0}>
                    <InputNumber min={0} precision={2} style={{ width: '100%' }} addonBefore="₹" />
                  </Form.Item>
                </Col>
                <Col xs={12} sm={8} md={3}>
                  <Form.Item name={`huid_${idx}`} label={t('huid') || "HUID"}>
                    <Input maxLength={6} style={{ fontFamily: 'monospace' }} />
                  </Form.Item>
                </Col>
              </Row>
            </Card>
          ))}

          {/* Old Gold Exchange — appears right after the items, styled like more rows in the
              same items area (not a separate detached box). Supports MULTIPLE old gold/silver
              items in one invoice (customer can bring more than one old item to exchange). */}
          {oldGoldItems.map((row, idx) => (
            <Card key={row.id} size="small"
              style={{ marginBottom: 8, background: '#fffde7', border: '1px solid #ffe082', borderLeft: '4px solid #c41d7f' }}>
              <Row align="middle" gutter={8} style={{ marginBottom: 4 }}>
                <Col flex="auto">
                  <b style={{ color: '#c41d7f' }}>🔄 {t('oldGoldExchangeToggle', 'Old Gold Exchange')} #{idx + 1}</b>
                </Col>
                <Col>
                  <Tag color="magenta">{t('deduction', 'वजावट (−)')}</Tag>
                </Col>
                <Col>
                  <Button size="small" danger icon={<DeleteOutlined />}
                    onClick={() => {
                      invForm.setFieldsValue({
                        [`oldGoldItemDescription_${idx}`]: undefined,
                        [`oldGoldGrossWeight_${idx}`]: undefined,
                        [`oldGoldStoneWeight_${idx}`]: undefined,
                        [`oldGoldPurity_${idx}`]: undefined,
                        [`oldGoldMeltingLossPercent_${idx}`]: undefined,
                      });
                      setOldGoldItems(p => p.filter((_, i) => i !== idx));
                      setTimeout(calcSummary, 50);
                    }} />
                </Col>
              </Row>
              <Row gutter={[6, 6]}>
                <Col xs={24} sm={12} md={5}>
                  <Form.Item name={`oldGoldItemDescription_${idx}`} label={t('itemDescription') || "Item वर्णन"}
                    rules={[{ required: true, message: t('enterItemNameError') || 'Item नाव द्या' }]}>
                    <Input placeholder={t('oldGoldItemPlaceholder', 'जुनी अंगठी / बांगडी...')} />
                  </Form.Item>
                </Col>
                <Col xs={12} sm={6} md={4}>
                  <Form.Item name={`oldGoldGrossWeight_${idx}`} label={t('grossWeightG2') || "Gross Wt (g)"}
                    rules={[{ required: true, message: t('enterWeightError') || 'Weight द्या' }]}>
                    <InputNumber min={0} precision={3} style={{ width: '100%' }}
                      onChange={() => setTimeout(calcSummary, 50)} />
                  </Form.Item>
                </Col>
                <Col xs={12} sm={6} md={4}>
                  <Form.Item name={`oldGoldStoneWeight_${idx}`} label={t('stoneWeightG2') || "Stone Wt (g)"} initialValue={0}>
                    <InputNumber min={0} precision={3} style={{ width: '100%' }}
                      onChange={() => setTimeout(calcSummary, 50)} />
                  </Form.Item>
                </Col>
                <Col xs={12} sm={6} md={4}>
                  <Form.Item name={`oldGoldPurity_${idx}`} label={t('purity') || "Purity"} initialValue="22K">
                    <Select onChange={() => setTimeout(calcSummary, 50)}>
                      {Object.keys(OLD_GOLD_PURITY_FACTOR).map(p => (
                        <Option key={p} value={p}>{p.startsWith('SILVER_') ? `Silver ${p.replace('SILVER_', '')}` : p}</Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
                <Col xs={12} sm={6} md={4}>
                  <Form.Item name={`oldGoldMeltingLossPercent_${idx}`} label={t('meltingLossP', 'Melting Loss (%)')} initialValue={2.5}>
                    <InputNumber min={0} max={100} precision={2} style={{ width: '100%' }}
                      onChange={() => setTimeout(calcSummary, 50)} />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={24} md={3}>
                  <div style={{ paddingTop: 4 }}>
                    <div style={{ fontSize: 11, color: '#8d6708' }}>{t('exchangeValue')}</div>
                    <div style={{ fontSize: 16, fontWeight: 800, color: '#2e7d32' }}>
                      ₹{Number(oldGoldExchanges[idx]?.exchangeValue || 0).toLocaleString('en-IN')}
                    </div>
                  </div>
                </Col>
              </Row>
            </Card>
          ))}

          <Button onClick={() => setOldGoldItems(p => [...p, { id: Date.now() }])}
            icon={<PlusOutlined />} style={{ marginBottom: 12, borderColor: '#c41d7f', color: '#c41d7f' }}>
            {t('addOldGoldItem', '🔄 + जुनं सोनं/चांदी जोडा (Old Gold Exchange)')}
          </Button>
          <br />

          <Button onClick={() => setInvItems(p => [...p, { id: Date.now() }])}
            icon={<PlusOutlined />} style={{ marginBottom: 12 }}>
            {t('addItem') || '+ Item जोडा'}
          </Button>

          <Row gutter={8} style={{ marginBottom: 8 }}>
            <Col xs={24} sm={12} md={8}>
              <Form.Item label={t('advanceDeduction') || "Advance / Old Gold Deduction (₹)"}>
                <InputNumber min={0} precision={2} style={{ width: '100%' }} addonBefore="₹"
                  value={advanceAmount}
                  onChange={v => { 
                    setAdvanceAmount(v || 0); 
                    setTimeout(calcSummary, 50); 
                  }} 
                  placeholder="अॅडव्हान्स किंवा जुनं सोनं वजावट"
                />
              </Form.Item>
            </Col>
          </Row>

          {/* D — Summary */}
          <Divider orientation="left"
            style={{ fontSize: 12, color: '#B8860B', margin: '0 0 10px' }}>
            D — {t('summary') || 'Summary'}
          </Divider>
          <Card size="small"
            style={{ background: '#fffbe6', marginBottom: 14, border: '1px solid #ffe082' }}>
            <Row gutter={12}>
              <Col xs={12} sm={8} md={5}>
                <Statistic title={t('subTotal') || "Sub Total"} value={invSummary.subTotal}
                  prefix="₹" precision={2} />
              </Col>
              {invType !== 'INTERSTATE' ? (
                <>
                  <Col xs={12} sm={8} md={5}>
                    <Statistic title="CGST (1.5%)" value={invSummary.cgst}
                      prefix="₹" precision={2} />
                  </Col>
                  <Col xs={12} sm={8} md={5}>
                    <Statistic title="SGST (1.5%)" value={invSummary.sgst}
                      prefix="₹" precision={2} />
                  </Col>
                </>
              ) : (
                <Col xs={24} sm={12} md={10}>
                  <Statistic title="IGST (3%)" value={invSummary.igst}
                    prefix="₹" precision={2} />
                </Col>
              )}
              <Col xs={24} sm={12} md={9}>
                <Statistic title={t('grandTotal') || "Grand Total"} value={invSummary.grandTotal}
                  prefix="₹" precision={2} />
              </Col>
            </Row>

            <Divider style={{ margin: '10px 0', borderColor: '#ffe082' }} />

            <Row gutter={12}>
              <Col xs={24} sm={12} md={10}>
                <Statistic title={t('advanceOldGold', 'Advance / Old Gold')} value={advanceAmount + oldGoldExchanges.reduce((s, e) => s + (e.exchangeValue || 0), 0)}
                  prefix="- ₹" precision={2} valueStyle={{ color: '#d9363e' }} />
              </Col>
              <Col xs={24} sm={14}>
                {invSummary.refundDue > 0 ? (
                  <Statistic title={t('refundToCustomer', 'Refund to Customer (जुनं सोनं जास्त)')}
                    value={invSummary.refundDue}
                    prefix="₹" precision={2}
                    valueStyle={{ color: '#d9363e', fontWeight: 800, fontSize: 22 }} />
                ) : (
                  <Statistic title={t('netPayableBalance', 'Net Payable (Balance)')} value={invSummary.netPayable}
                    prefix="₹" precision={2}
                    valueStyle={{ color: '#2e7d32', fontWeight: 800, fontSize: 22 }} />
                )}
              </Col>
            </Row>
            {invSummary.refundDue > 0 && (
              <div style={{ marginTop: 8, padding: '6px 12px', background: '#fff1f0', border: '1px solid #ffa39e', borderRadius: 6, fontSize: 12, color: '#cf1322' }}>
                ⚠️ {t('refundNote', 'ग्राहकाचं जुनं सोनं नवीन खरेदीपेक्षा जास्त किमतीचं आहे — खालील रक्कम ग्राहकाला परत द्यायची आहे.')}
              </div>
            )}
            {invSummary.refundDue > 0 && (
              <Row gutter={8} style={{ marginTop: 10 }} align="middle">
                <Col xs={24} sm={10}>
                  <div style={{ fontSize: 12, marginBottom: 4, color: '#8d6708' }}>{t('refundPaidNow', 'ग्राहकाला किती refund दिलं?')}</div>
                  <InputNumber min={0} max={invSummary.refundDue} precision={2} style={{ width: '100%' }} addonBefore="₹"
                    value={refundPaidNow}
                    onChange={v => {
                      // Explicit clamp — always cap at what's actually owed, even if the
                      // typed value momentarily exceeds it before antd's own max kicks in.
                      const capped = Math.min(Math.max(Number(v) || 0, 0), invSummary.refundDue || 0);
                      setRefundPaidNow(capped);
                    }} />
                </Col>
                <Col xs={12} sm={7}>
                  <Select style={{ width: '100%' }} value={refundPayModeVal} onChange={setRefundPayModeVal} disabled={refundPaidNow <= 0}>
                    <Option value="CASH">{t('cash') || 'Cash'}</Option>
                    <Option value="UPI">UPI</Option>
                    <Option value="BANK">{t('bank') || 'Bank'}</Option>
                  </Select>
                </Col>
                <Col xs={12} sm={7}>
                  <Button size="small" onClick={() => setRefundPaidNow(invSummary.refundDue)}>
                    {t('fullyPaid', 'पूर्ण दिलं')}
                  </Button>
                  <Button size="small" style={{ marginLeft: 6 }} onClick={() => setRefundPaidNow(0)}>
                    {t('keepPending', 'बाकी ठेवा')}
                  </Button>
                </Col>
                <Col span={24} style={{ marginTop: 6, fontSize: 11, color: '#666' }}>
                  {refundPaidNow >= invSummary.refundDue
                    ? `✅ ${t('fullRefundGivenNote', 'पूर्ण refund दिलं म्हणून save होईल — Balance ₹0')}`
                    : refundPaidNow > 0
                      ? `${t('partialRefundNote', 'इतकं आत्ता दिलं, उरलेलं')} ₹${(invSummary.refundDue - refundPaidNow).toFixed(2)} ${t('pendingLater', 'नंतर द्यायचं म्हणून राहील')}`
                      : `${t('nothingPaidNote', 'काहीच दिलं नाही — पूर्ण')} ₹${invSummary.refundDue.toFixed(2)} ${t('pendingLater2', 'देय म्हणून राहील')}`}
                </Col>
              </Row>
            )}
          </Card>

          {/* E — Payment Details */}
          <Divider orientation="left"
            style={{ fontSize: 12, color: '#2e7d32', margin: '0 0 10px' }}>
            E — {t('paymentDetails') || 'Payment Details'}
          </Divider>
          
          <Card size="small" style={{ background: '#f6ffed', border: '1px solid #b7eb8f', marginBottom: 16 }}>
            <Row gutter={8}>
              <Col xs={24} sm={12} md={8}>
                <Form.Item name="paymentMode" label={t('paymentMode') || "Payment Mode"} initialValue="CASH">
                  <Select onChange={v => setPayMode(v)}>
                    <Option value="CASH">{t('cash') || 'Cash'}</Option>
                    <Option value="UPI">{t('upi')}</Option>
                    <Option value="CARD">{t('card') || 'Card'}</Option>
                    <Option value="RTGS">RTGS</Option>
                    <Option value="NEFT">{t('neft')}</Option>
                    <Option value="CHEQUE">{t('cheque') || 'Cheque'}</Option>
                    <Option value="CREDIT">{t('creditStatus') || 'Credit (उधार)'}</Option>
                  </Select>
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={8}>
                <Form.Item name="amountPaid" label={t('amountReceived') || "रक्कम मिळाली (₹)"} initialValue={0}>
                  <InputNumber min={0} max={invSummary.netPayable || 0} precision={2} style={{ width: '100%', fontSize: 16, fontWeight: 600, color: '#2e7d32' }} addonBefore="₹" size="large" />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={8}>
                <Form.Item name="narration" label={t('narration') || "Narration"}>
                  <Input placeholder="Optional..." />
                </Form.Item>
              </Col>
              {payMode === 'CHEQUE' && (
                <Col xs={24} sm={12} md={8}>
                  <Form.Item name="chequeNo" label={t('chequeNo') || "Cheque No."}><Input /></Form.Item>
                </Col>
              )}
              {['RTGS','NEFT','UPI'].includes(payMode) && (
                <Col xs={24} sm={12} md={8}>
                  <Form.Item name="bankUtr" label={t('bankRef') || "UTR / UPI Ref."}><Input /></Form.Item>
                </Col>
              )}
            </Row>
          </Card>

          <Row gutter={8}>
            <Col xs={24} sm={12}>
              <Button type="primary" htmlType="submit" block size="large" loading={saving}
                style={{ background: '#B8860B', borderColor: '#B8860B' }}>
                <CheckCircleOutlined /> {t('saveInvoiceBtn') || 'Save Invoice'}
              </Button>
            </Col>
            <Col xs={24} sm={12}>
              <Button block size="large" onClick={closeModal}>{t('cancel') || 'रद्द करा'}</Button>
            </Col>
          </Row>
        </Form>
      </Modal>

      {/* ══════════════════════════════════════════════════
          PAY BALANCE MODAL
          ══════════════════════════════════════════════════ */}
      <Modal
        open={!!payModal}
        title={
          <span>
            💳 {t('balancePaymentTitle') || 'Balance Payment'} —{' '}
            <b style={{ color: '#B8860B' }}>{payModal?.invoiceNumber}</b>
          </span>
        }
        onCancel={() => setPayModal(null)}
        onOk={handlePaySave}
        okText={t('paymentSaveBtn') || "✅ Payment Save"}
        confirmLoading={payLoading}
        okButtonProps={{ style: { background: '#52c41a', borderColor: '#52c41a' } }}
        width={420}
      >
        {payModal && (
          <div>
            {/* Invoice summary */}
            <div style={{
              background: '#fffbe6', borderRadius: 8, padding: '10px 14px',
              marginBottom: 14, border: '1px solid #ffe082', fontSize: 12
            }}>
              <b style={{ fontSize: 14 }}>{payModal.customerName}</b>
              {payModal.customerMobile && (
                <span style={{ marginLeft: 8, color: '#888' }}>📱 {payModal.customerMobile}</span>
              )}
              <Divider style={{ margin: '6px 0' }} />
              <Row>
                <Col xs={24} sm={12} md={8}>
                  <span style={{ color: '#888' }}>{t('grandTotal') || 'Grand Total'}</span><br />
                  <b>{fmt(payModal.grandTotal)}</b>
                </Col>
                <Col xs={24} sm={12} md={8}>
                  <span style={{ color: '#888' }}>{t('alreadyPaid') || 'Already Paid'}</span><br />
                  <b style={{ color: '#52c41a' }}>{fmt(payModal.amountPaid)}</b>
                </Col>
                <Col xs={24} sm={12} md={8}>
                  <span style={{ color: '#888' }}>{t('balanceDue') || 'Balance Due'}</span><br />
                  <b style={{ color: '#E24B4A', fontSize: 15 }}>{fmt(payModal.balanceDue)}</b>
                </Col>
              </Row>
              {exchangeSummary && (
                <Row style={{ marginBottom: 4 }}>
                  <Col xs={24} sm={12}><b>{t('exchangeLess', 'Less: Old Gold')}</b></Col>
                  <Col xs={24} sm={12} style={{ textAlign: 'right', color: 'red' }}>- ₹{exchangeSummary.totalExchangeValue}</Col>
                </Row>
              )}
              {advanceAmount > 0 && (
                <Row style={{ marginBottom: 4 }}>
                  <Col xs={24} sm={12}><b>{t('advanceLess', 'Less: Advance Paid')}</b></Col>
                  <Col xs={24} sm={12} style={{ textAlign: 'right', color: 'red' }}>- ₹{advanceAmount}</Col>
                </Row>
              )}
            </div>

            {/* Mode */}
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontWeight: 600, marginBottom: 6, fontSize: 12 }}>{t('paymentMode') || 'Payment Mode'}</div>
              <Radio.Group value={payModeVal}
                onChange={e => setPayModeVal(e.target.value)}
                optionType="button" buttonStyle="solid">
                {['CASH','UPI','CARD','CHEQUE','NEFT','RTGS'].map(m => (
                  <Radio.Button key={m} value={m} style={{ fontSize: 11 }}>{t(m) || m}</Radio.Button>
                ))}
              </Radio.Group>
            </div>

            {/* Amount */}
            <div style={{ marginBottom: 10 }}>
              <div style={{ fontWeight: 600, marginBottom: 6, fontSize: 12 }}>{t('amountRs') || 'रक्कम (₹)'} *</div>
              <InputNumber
                value={payAmt} min={0} max={Number(payModal.balanceDue || 0)}
                style={{ width: '100%', fontSize: 16 }} size="large" autoFocus
                formatter={v => `₹ ${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                parser={v => v.replace(/₹\s?|(,*)/g, '')}
                onChange={v => {
                  const capped = Math.min(Math.max(Number(v) || 0, 0), Number(payModal?.balanceDue || 0));
                  setPayAmt(capped);
                }}
              />
            </div>

            {/* Reference */}
            {['CHEQUE','UPI','NEFT','RTGS'].includes(payModeVal) && (
              <div>
                <div style={{ fontWeight: 600, marginBottom: 6, fontSize: 12 }}>
                  {payModeVal === 'CHEQUE' ? (t('chequeNo') || 'Cheque No.') : (t('utrNo') || 'UTR / Reference No.')}
                </div>
                <Input value={payRef} onChange={e => setPayRef(e.target.value)}
                  placeholder={t('refNoPlaceholder') || "Reference number"} />
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* ══════════════════════════════════════════════════
          REFUND SETTLEMENT MODAL — settle a pending refund
          later (Old Gold value exceeded new purchase and
          wasn't paid out at invoice time).
          ══════════════════════════════════════════════════ */}
      <Modal
        open={!!refundModal}
        title={
          <span>
            ↩️ {t('refundSettleTitle', 'Refund Settlement')} —{' '}
            <b style={{ color: '#c41d7f' }}>{refundModal?.invoiceNumber}</b>
          </span>
        }
        onCancel={() => setRefundModal(null)}
        onOk={handleRefundSave}
        okText={t('refundSaveBtn', '✅ Refund Save')}
        confirmLoading={refundLoading}
        okButtonProps={{ style: { background: '#c41d7f', borderColor: '#c41d7f' } }}
        width={420}
      >
        {refundModal && (
          <div>
            <div style={{
              background: '#fff0f6', borderRadius: 8, padding: '10px 14px',
              marginBottom: 14, border: '1px solid #ffadd2', fontSize: 12
            }}>
              <b style={{ fontSize: 14 }}>{refundModal.customerName}</b>
              {refundModal.customerMobile && (
                <span style={{ marginLeft: 8, color: '#888' }}>📱 {refundModal.customerMobile}</span>
              )}
              <Divider style={{ margin: '6px 0' }} />
              <Row>
                <Col xs={12}>
                  <span style={{ color: '#888' }}>{t('refundAlreadyPaid', 'आधी दिलेलं')}</span><br />
                  <b style={{ color: '#52c41a' }}>{fmt(refundModal.refundPaid || 0)}</b>
                </Col>
                <Col xs={12}>
                  <span style={{ color: '#888' }}>{t('refundStillDue', 'अजून द्यायचं')}</span><br />
                  <b style={{ color: '#c41d7f', fontSize: 15 }}>{fmt(refundModal.refundDue)}</b>
                </Col>
              </Row>
            </div>

            <div style={{ marginBottom: 12 }}>
              <div style={{ fontWeight: 600, marginBottom: 6, fontSize: 12 }}>{t('paymentMode') || 'Payment Mode'}</div>
              <Radio.Group value={refundModeVal}
                onChange={e => setRefundModeVal(e.target.value)}
                optionType="button" buttonStyle="solid">
                {['CASH','UPI','BANK'].map(m => (
                  <Radio.Button key={m} value={m} style={{ fontSize: 11 }}>{t(m) || m}</Radio.Button>
                ))}
              </Radio.Group>
            </div>

            <div>
              <div style={{ fontWeight: 600, marginBottom: 6, fontSize: 12 }}>{t('amountRs') || 'रक्कम (₹)'} *</div>
              <InputNumber
                value={refundAmt} min={0} max={Number(refundModal.refundDue || 0)}
                style={{ width: '100%', fontSize: 16 }} size="large" autoFocus
                formatter={v => `₹ ${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                parser={v => v.replace(/₹\s?|(,*)/g, '')}
                onChange={v => {
                  const capped = Math.min(Math.max(Number(v) || 0, 0), Number(refundModal?.refundDue || 0));
                  setRefundAmt(capped);
                }}
              />
            </div>
          </div>
        )}
      </Modal>

      {/* ══════════════════════════════════════════════════
          QUICK ADD CUSTOMER MODAL — opens in-place over the
          invoice form; invoice form stays mounted/untouched
          in the background while this is open.
          ══════════════════════════════════════════════════ */}
      <Modal
        open={addCustOpen}
        title={<span>👤 {t('addCustomer') || 'Add Customer'}</span>}
        onCancel={() => { setAddCustOpen(false); addCustForm.resetFields(); }}
        onOk={() => addCustForm.submit()}
        okText={t('addCustomer') || '+ Add Customer'}
        confirmLoading={addCustLoading}
        okButtonProps={{ style: { background: '#B8860B', borderColor: '#B8860B' } }}
        width={520}
        destroyOnClose
      >
        <Form form={addCustForm} onFinish={handleQuickAddCustomer} layout="vertical" size="small">
          <Row gutter={12}>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="firstName" label={t('firstName') || 'First Name'}
                rules={[{ required: true, message: t('enterNameError') || 'Enter Name' }]}>
                <Input placeholder={t('phFirstName') || 'First Name'} autoFocus />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="middleName" label={t('middleName') || 'Middle Name'}>
                <Input placeholder={t('phMiddleName') || 'Middle Name'} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="lastName" label={t('lastName') || 'Last Name'}>
                <Input placeholder={t('phLastName') || 'Last Name'} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="mobile" label={t('mobileNo') || 'Mobile No'}
                validateTrigger="onBlur"
                rules={[
                  { required: true, pattern: /^\d{10}$/, message: t('enterMobileError') || 'Enter 10 digit mobile' },
                  {
                    validator: async (_, value) => {
                      if (!value || value.length !== 10) return Promise.resolve();
                      try {
                        const res = await crmApi.findByMobile(value);
                        if (res && res.data) {
                          return Promise.reject(new Error(t('customerAlreadyExists') || 'Customer already exists!'));
                        }
                      } catch (e) {
                        // 404 means not found, which is good
                        return Promise.resolve();
                      }
                    }
                  }
                ]}>
                <Input maxLength={10} placeholder="9876543210" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="customerType" label={t('customerType') || 'Customer Type'} initialValue="RETAIL">
                <Select>
                  <Option value="RETAIL">{t('optRetail') || 'Retail'}</Option>
                  <Option value="WHOLESALE">{t('optWholesale') || 'Wholesale'}</Option>
                  <Option value="VIP">{t('vip') || 'VIP'}</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="addressLine1" label={t('address') || 'Address'}>
                <Input placeholder={t('phAddress') || 'Address'} />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>


      <div style={{ position: 'absolute', top: '-9999px', left: '-9999px', width: '210mm', background: '#fff' }}>
        <SalesInvoicePrint ref={printRef} invoice={printInvoiceData} />
      </div>
    </div>
  );
}
