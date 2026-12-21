// src/pages/dashboard/DashboardPage.jsx — Clean, no mock data, all from backend
import React, { useEffect, useState } from 'react';
import {
  Row, Col, Card, Table, Tag, Spin, Typography,
  Space, Button, Progress, Badge, Empty, Segmented, Switch, InputNumber, Select, Divider
} from 'antd';
import {
  GoldOutlined, ShoppingCartOutlined, LockOutlined,
  ToolOutlined, BankOutlined,
  TeamOutlined, ShoppingOutlined, PlusCircleOutlined,
  WifiOutlined, DisconnectOutlined,
  HomeOutlined, ReconciliationOutlined,
  ArrowUpOutlined, ArrowDownOutlined,
} from '@ant-design/icons';

import { reportsApi, crmApi, settingsApi } from '../../services/api';
import api from '../../services/api';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import dayjs from 'dayjs';
import { useCustomerName } from '../../hooks/useLocalizedField';

const { Text } = Typography;

const BLACK = '#000000';
const BLACK_LT = '#f5f5f5';
const BLACK_MED = '#333333';
const PIE_COLORS = ['#000000','#333333','#666666','#999999','#cccccc','#e6e6e6'];

function SectionHeader({ num, title, extra }) {
  return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:12 }}>
      <Space>
        <div style={{
          background:BLACK_MED, color:'#fff', width:26, height:26,
          borderRadius:'50%', display:'flex', alignItems:'center',
          justifyContent:'center', fontSize:12, fontWeight:700, flexShrink:0,
        }}>{num}</div>
        <Text strong style={{ fontSize:14, color:'#000' }}>{title}</Text>
      </Space>
      {extra}
    </div>
  );
}

function KpiCard({ title, value, prefix='', delta, color, onClick }) {
  const { t } = useTranslation();
  const isUp = delta !== undefined && delta > 0;
  return (
    <Card hoverable onClick={onClick}
      style={{ borderRadius:12, background:`${color}10`, border:`1px solid ${color}33`, cursor:'pointer' }}
      styles={{ body: { padding:'12px 14px' } }}
    >
      <div style={{ fontSize:11, color:'#888', marginBottom:3 }}>{title}</div>
      <div style={{ fontSize:20, fontWeight:800, color:'#1a1a1a', lineHeight:1.2 }}>
        {prefix}{typeof value==='number' ? value.toLocaleString('en-IN') : (value ?? '—')}
      </div>
      {delta !== undefined && (
        <div style={{ fontSize:10, marginTop:3, color:isUp?'#000000':'#666666', fontWeight: 500 }}>
          {isUp ? <ArrowUpOutlined /> : <ArrowDownOutlined />} {Math.abs(delta)}% {t('vsYesterday')}
        </div>
      )}
    </Card>
  );
}

export default function DashboardPage() {
  const { t }      = useTranslation();
  const navigate   = useNavigate();
  const getCustomerName = useCustomerName();
  const goldData   = useSelector(s => s.rates.gold);
  const silverData = useSelector(s => s.rates.silver);

  const [dayBook,        setDayBook]        = useState(null);
  const [stockData,      setStockData]      = useState(null);
  const [girviData,      setGirviData]      = useState([]);
  const [orderData,      setOrderData]      = useState([]);
  const [repairData,     setRepairData]     = useState([]);
  const [cashSummary,    setCashSummary]    = useState(null);
  const [monthSales,     setMonthSales]     = useState(null);
  const [customerCount,  setCustomerCount]  = useState(0);
  const [customerLookup, setCustomerLookup] = useState({});
  const [loading,        setLoading]        = useState(true);
  const [companyReady,   setCompanyReady]   = useState(true);
  const [fyAlert,        setFyAlert]        = useState(false);
  const reduxSettings = useSelector((s) => s.settings?.data);
  const activeFY      = useSelector((s) => s.settings?.financialYear);

  // Live Calculator State
  const [calcMetal, setCalcMetal] = useState('GOLD');
  const [calcPurity, setCalcPurity] = useState('rate22K');
  const [calcWeight, setCalcWeight] = useState(null);
  const [calcMaking, setCalcMaking] = useState(null);
  const [calcApplyGst, setCalcApplyGst] = useState(true);

  const calcResults = React.useMemo(() => {
    let ratePerGram = 0;
    let rawRate = 0;
    if (calcMetal === 'GOLD' && goldData) {
      rawRate = Number(goldData[calcPurity]) || 0;
      ratePerGram = rawRate;
    } else if (calcMetal === 'SILVER' && silverData) {
      rawRate = Number(silverData[calcPurity]) || 0;
      ratePerGram = rawRate / 1000;
    }
    
    const weight = Number(calcWeight) || 0;
    const making = Number(calcMaking) || 0;
    const metalValue = ratePerGram * weight;
    const subtotal = metalValue + making;
    const gst = calcApplyGst ? subtotal * 0.03 : 0;
    const grandTotal = subtotal + gst;
    
    return { rawRate, ratePerGram, metalValue, making, subtotal, gst, grandTotal };
  }, [calcMetal, calcPurity, calcWeight, calcMaking, calcApplyGst, goldData, silverData]);

  useEffect(() => {
    // Check company setup
    if (reduxSettings?.shopName) {
      if (!reduxSettings.shopName || !reduxSettings.gstin || !reduxSettings.mobile) {
        setCompanyReady(false);
      }
    } else {
      settingsApi.get().then(res => {
        const s = res.data;
        if (!s.shopName || !s.gstin || !s.mobile) setCompanyReady(false);
      }).catch(() => {});
    }

    // Auto-detect FY — if no active FY, show alert
    settingsApi.getFinancialYears().then(res => {
      const fys = Array.isArray(res.data) ? res.data : (res.data?.content || []);
      const active = fys.find(f => f.status === 'Active' || f.isActive);
      if (!active) {
        setFyAlert(true); // No active FY — need to create
      } else {
        setFyAlert(false);
      }
    }).catch(() => {});

    // Load customer master for localized lookup
    crmApi.searchCustomers('', 0, 1000).then(res => {
      const list = res.data?.content || [];
      const lookup = {};
      list.forEach(c => {
        if (c.mobile) lookup[c.mobile] = c;
        lookup[c.id] = c;
      });
      setCustomerLookup(lookup);
    }).catch(() => {});

    Promise.allSettled([
      reportsApi.getDayBook({ date: dayjs().format('YYYY-MM-DD') }),
      reportsApi.getStock(),
      api.get('/girvi/overdue'),
      api.get('/orders/pending'),
      api.get('/repairs/active'),
      api.get('/accounts/cash-summary', { params: { date: dayjs().format('YYYY-MM-DD') } }),
      crmApi.getStats(),
      reportsApi.getSales({ from: dayjs().startOf('month').format('YYYY-MM-DD'), to: dayjs().endOf('month').format('YYYY-MM-DD') }),
    ]).then(([db, stock, girvi, orders, repairs, cash, custCount, monthData]) => {
      if (db.status        === 'fulfilled') setDayBook(db.value.data);
      if (stock.status     === 'fulfilled') setStockData(stock.value.data);
      if (girvi.status     === 'fulfilled') setGirviData(girvi.value.data || []);
      if (orders.status    === 'fulfilled') setOrderData(orders.value.data || []);
      if (repairs.status   === 'fulfilled') setRepairData(repairs.value.data || []);
      if (cash.status      === 'fulfilled') setCashSummary(cash.value.data);
      if (custCount.status === 'fulfilled') setCustomerCount(custCount.value.data?.total || 0);
      if (monthData.status === 'fulfilled') setMonthSales(monthData.value.data);
    }).finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div style={{ display:'flex', justifyContent:'center', alignItems:'center', height:400 }}>
      <Spin size="large" tip={t('loadingDashboard')}><div style={{ minHeight: 200 }} /></Spin>
    </div>
  );


  const stockByCategory = stockData
    ? Object.entries(stockData.byCategory || {}).map(([k,v]) => ({ name:k, value:v }))
    : [];

  const goalPct = Math.min(100, Math.round(((monthSales?.totalRevenue||0) / 500000) * 100));

  const kpis = [
    { title:t('todaySales'),     value:Number(dayBook?.totalSales||0),     prefix:'₹', delta:undefined, color:BLACK,      path:'/reports' },
    { title:t('salesThisMonth'),  value:Number(monthSales?.totalRevenue||0),prefix:'₹', delta:undefined, color:BLACK,      path:'/reports' },
    { title:'Today GST',         value:Number(dayBook?.totalGst||0),       prefix:'₹', color:'#444444', path:'/reports' },
    { title:'Month GST',         value:Number(monthSales?.totalGst||0),    prefix:'₹', color:'#444444', path:'/reports' },
    { title:t('cashBalance'),    value:Number(cashSummary?.balance||0),    prefix:'₹', color:'#1a1a1a',  path:'/accounts' },
    { title:t('stockAvailable'), value:stockData?.totalItemsInStock||0,                color:'#000000',  path:'/inventory' },
    { title:t('totalCustomers'), value:customerCount,                                  color:'#333333',  path:'/crm/customer-master' },
    { title:t('ordersPending'),  value:orderData.length,                               color:'#666666',  path:'/orders' },
  ];



  const alerts = [
    ...girviData.slice(0,2).map((g,i) => ({
      id:`g${i}`, icon:'🔒',
      title:`${t('girviDueAlert')}: ${g.customerName||'Customer'}`,
      desc:`₹${Number(g.outstandingAmount||0).toLocaleString('en-IN')}`,
      color:'#fff1f0', border:'#ffccc7', actionLabel:t('goToGirvi'), path:'/girvi',
    })),
    orderData.length > 0 && {
      id:'ord', icon:'📋',
      title:`${orderData.length} ${t('pendingOrders')}`,
      desc:orderData[0]?.customerName||'',
      color:'#fffbe6', border:'#ffe58f', actionLabel:t('view'), path:'/orders',
    },
    repairData.length > 0 && {
      id:'rep', icon:'🔧',
      title:`${repairData.length} ${t('activeRepairs')}`,
      desc:repairData[0]?.customerName||'',
      color:'#f5f5f5', border:'#e0e0e0', actionLabel:t('view'), path:'/repairs',
    },
  ].filter(Boolean);

  // Recent transactions from real daybook invoices
  const txData = (dayBook?.invoices || []).slice(0,8).map(inv => {
    const cust = customerLookup[inv.customerId] || customerLookup[inv.customerMobile];
    const partyName = cust ? getCustomerName(cust) : (inv.customerName || '—');
    return {
      id:inv.id,
      type:'Sales',
      party:partyName,
      ref:inv.invoiceNumber,
      amount:Number(inv.grandTotal||0),
      time:inv.createdAt ? dayjs(inv.createdAt).format('h:mm A') : '—',
      status:'Paid',
    };
  });

  const txCols = [
    {
      title:t('txType'), dataIndex:'type', key:'type', width:85,
      render:v => { const m={Sales:'green',Purchase:'blue',Girvi:'orange',Payment:'purple'}; return <Tag color={m[v]||'default'} style={{fontSize:10,lineHeight:'18px'}}>{t(v.toLowerCase()) || v}</Tag>; }
    },
    { title:t('txParty'), dataIndex:'party', key:'party' },
    { title:t('txRef'),   dataIndex:'ref',   key:'ref', width:100 },
    { title:t('amount'),  dataIndex:'amount',key:'amount',width:110, render:v=><Text strong style={{fontSize:12}}>₹{Number(v).toLocaleString('en-IN')}</Text> },
    { title:t('txTime'),  dataIndex:'time',  key:'time', width:80,  render:v=><Text type="secondary" style={{fontSize:11}}>{v}</Text> },
    {
      title:t('status'), dataIndex:'status', key:'status', width:75,
      render:s=>{ const m={Paid:'#52c41a',Credit:'#ff4d4f',Active:'#1677ff',Pending:'#fa8c16'}; return <span style={{background:`${m[s]||'#888'}22`,color:m[s]||'#888',padding:'1px 7px',borderRadius:10,fontSize:10,fontWeight:600}}>{t(s.toLowerCase()) || s}</span>; }
    },
  ];

  return (
    <div style={{ fontFamily:"'Noto Sans Devanagari','Noto Sans',sans-serif" }}>

      {/* ── Header Banner ──────────────────────────────────────────────── */}
      <div style={{
        background:`linear-gradient(135deg,${BLACK_MED},#666666)`,
        color:'#fff', padding:'20px 24px', borderRadius:16, marginBottom:20,
        display:'flex', alignItems:'center', justifyContent:'space-between',
        boxShadow:'0 4px 16px rgba(184,134,11,0.25)', flexWrap:'wrap', gap:10,
      }}>
        <div>
          <div style={{ color:'#fff', fontSize:17, fontWeight:700 }}>🏠 {t('dashboard')}</div>
          <div style={{ color:'rgba(255,255,255,0.85)', fontSize:12, marginTop:2 }}>
            {dayjs().format('dddd, DD MMMM YYYY')} &nbsp;·&nbsp; {t('todayGST')}: ₹{Number(dayBook?.totalGst||0).toLocaleString('en-IN')}
          </div>
        </div>
        <Space>
          {!companyReady && (
        <div style={{ background:'#FAEEDA', border:'1px solid #BA7517', borderRadius:6, padding:'8px 14px', marginBottom:10, fontSize:12 }}>
          {t('companyProfileAlert')}
        </div>
      )}
      {fyAlert && (
        <div style={{ background:'#FFF1F0', border:'1px solid #FF4D4F', borderRadius:6, padding:'8px 14px', marginBottom:10, fontSize:12, display:'flex', alignItems:'center', gap:8 }}>
          ⚠️ <span>{t('fyAlertBanner') || "नवीन Financial Year सुरू करणे बाकी आहे!"}</span>
          <a href="/settings/fy" style={{ color:'#FF4D4F', fontWeight:600, marginLeft:4 }}>{t('fyAlertLink') || "→ Settings → Financial Year"}</a>
        </div>
      )}
        </Space>
      </div>

      {/* ── Section: Live Metal Rates ───────────────────────────────────────── */}
      <div style={{ marginBottom: 16 }}>
        <SectionHeader num="📈" title={t('liveMetalRates', 'Today\'s Live Rates')} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Gold Row */}
          <div style={{ display: 'flex', overflowX: 'auto', paddingBottom: 4, gap: 10 }} className="hide-scrollbar">
            {/* Gold Cards */}
            {goldData && [
              { label: '24K (99.9%)', value: goldData.rate24K, bg: '#fffbf0', border: '#fadd85', color: '#b8860b' },
              { label: '23K (95.8%)', value: goldData.rate23K, bg: '#fffbf0', border: '#fadd85', color: '#b8860b' },
              { label: '22K (91.6%)', value: goldData.rate22K, bg: '#fffbf0', border: '#fadd85', color: '#b8860b' },
              { label: '20K (83.3%)', value: goldData.rate20K, bg: '#fffbf0', border: '#fadd85', color: '#b8860b' },
              { label: '18K (75.0%)', value: goldData.rate18K, bg: '#fffbf0', border: '#fadd85', color: '#b8860b' },
              { label: '15K (62.5%)', value: goldData.rate15K, bg: '#fffbf0', border: '#fadd85', color: '#b8860b' },
              { label: '14K (58.5%)', value: goldData.rate14K, bg: '#fffbf0', border: '#fadd85', color: '#b8860b' },
              { label: '10K (41.7%)', value: goldData.rate10K, bg: '#fffbf0', border: '#fadd85', color: '#b8860b' },
              { label: '9K (37.5%)',  value: goldData.rate9K,  bg: '#fffbf0', border: '#fadd85', color: '#b8860b' }
            ].filter(item => item.value).map((item, idx) => (
              <div key={`gold-${idx}`} style={{
                flex: '0 0 auto', background: item.bg, border: `1px solid ${item.border}`, borderRadius: 12, padding: '10px 16px', minWidth: 120,
                boxShadow: '0 2px 6px rgba(184,134,11,0.1)'
              }}>
                <div style={{ fontSize: 11, color: '#888', fontWeight: 600, marginBottom: 4 }}>Gold {item.label}</div>
                <div style={{ fontSize: 16, fontWeight: 700, color: item.color }}>₹{Number(item.value).toLocaleString('en-IN')}<span style={{ fontSize: 10, fontWeight: 400, color: '#999' }}>/g</span></div>
              </div>
            ))}
          </div>
          {/* Silver Row */}
          <div style={{ display: 'flex', overflowX: 'auto', paddingBottom: 8, gap: 10 }} className="hide-scrollbar">
            {/* Silver Cards */}
            {silverData && [
              { label: 'Silver 999', value: silverData.silverRate999PerKg, bg: '#f8f9fa', border: '#dee2e6', color: '#495057' },
              { label: 'Silver 925', value: silverData.silverRate925PerKg, bg: '#f8f9fa', border: '#dee2e6', color: '#495057' },
              { label: 'Silver 800', value: silverData.silverRate800PerKg, bg: '#f8f9fa', border: '#dee2e6', color: '#495057' },
              { label: 'Silver 750', value: silverData.silverRate750PerKg, bg: '#f8f9fa', border: '#dee2e6', color: '#495057' },
              { label: 'Silver 700', value: silverData.silverRate700PerKg, bg: '#f8f9fa', border: '#dee2e6', color: '#495057' },
              { label: 'Silver 650', value: silverData.silverRate650PerKg, bg: '#f8f9fa', border: '#dee2e6', color: '#495057' },
            ].filter(item => item.value).map((item, idx) => (
              <div key={`silver-${idx}`} style={{
                flex: '0 0 auto', background: item.bg, border: `1px solid ${item.border}`, borderRadius: 12, padding: '10px 16px', minWidth: 130,
                boxShadow: '0 2px 6px rgba(0,0,0,0.05)'
              }}>
                <div style={{ fontSize: 11, color: '#888', fontWeight: 600, marginBottom: 4 }}>{item.label}</div>
                <div style={{ fontSize: 16, fontWeight: 700, color: item.color }}>₹{Number(item.value).toLocaleString('en-IN')}<span style={{ fontSize: 10, fontWeight: 400, color: '#999' }}>/kg</span></div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Section 1: KPI Cards ───────────────────────────────────────── */}
      <div style={{ marginBottom:16 }}>
        <SectionHeader num={1} title={t('quickSummary')} />
        <Row gutter={[10,10]}>
          {kpis.map((k,i) => (
            <Col xs={12} sm={12} lg={6} key={i}>
              <KpiCard {...k} onClick={() => navigate(k.path)} />
            </Col>
          ))}
        </Row>
      </div>



      {/* ── Section: Quick Calculator ───────────────────────────────────────── */}
      <div style={{ marginBottom:16 }}>
        <SectionHeader num="🧮" title={t('liveCalculator', 'Quick Live Calculator')} />
        <Card style={{ borderRadius:12, border:`1px solid ${BLACK_LT}`, background: '#fdfbf7', boxShadow: '0 4px 12px rgba(184,134,11,0.05)' }} styles={{ body:{ padding:'20px 24px' } }}>
          <Row gutter={[24, 24]}>
            {/* Inputs Column */}
            <Col xs={24} md={12} style={{ borderRight: '1px solid #f0e6d2' }}>
              <Row gutter={[12, 12]}>
                <Col xs={24} sm={12}>
                  <div style={{ fontSize: 11, color: '#888', marginBottom: 4 }}>Metal Type</div>
                  <Select value={calcMetal} onChange={(val) => { setCalcMetal(val); setCalcPurity(val === 'GOLD' ? 'rate22K' : 'silverRate999PerKg'); }} style={{ width: '100%' }}>
                    <Select.Option value="GOLD">Gold</Select.Option>
                    <Select.Option value="SILVER">Silver</Select.Option>
                  </Select>
                </Col>
                <Col xs={24} sm={12}>
                  <div style={{ fontSize: 11, color: '#888', marginBottom: 4 }}>Purity</div>
                  <Select value={calcPurity} onChange={setCalcPurity} style={{ width: '100%' }}>
                    {calcMetal === 'GOLD' ? (
                      <>
                        <Select.Option value="rate24K">24K</Select.Option>
                        <Select.Option value="rate23K">23K</Select.Option>
                        <Select.Option value="rate22K">22K</Select.Option>
                        <Select.Option value="rate20K">20K</Select.Option>
                        <Select.Option value="rate18K">18K</Select.Option>
                        <Select.Option value="rate14K">14K</Select.Option>
                      </>
                    ) : (
                      <>
                        <Select.Option value="silverRate999PerKg">Silver 999</Select.Option>
                        <Select.Option value="silverRate925PerKg">Silver 925</Select.Option>
                        <Select.Option value="silverRate800PerKg">Silver 800</Select.Option>
                        <Select.Option value="silverRate700PerKg">Silver 700</Select.Option>
                      </>
                    )}
                  </Select>
                </Col>
                <Col xs={24} sm={12}>
                  <div style={{ fontSize: 11, color: '#888', marginBottom: 4 }}>Weight (g)</div>
                  <InputNumber value={calcWeight} onChange={setCalcWeight} style={{ width: '100%' }} placeholder="0.00" min={0} />
                </Col>
                <Col xs={24} sm={12}>
                  <div style={{ fontSize: 11, color: '#888', marginBottom: 4 }}>Making Charges (₹)</div>
                  <InputNumber value={calcMaking} onChange={setCalcMaking} style={{ width: '100%' }} placeholder="0" min={0} />
                </Col>
                <Col xs={24}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, padding: '8px 12px', background: '#fff', borderRadius: 8, border: '1px solid #eee' }}>
                    <span style={{ fontSize: 13, fontWeight: 600 }}>Apply 3% GST?</span>
                    <Switch checked={calcApplyGst} onChange={setCalcApplyGst} checkedChildren="Yes" unCheckedChildren="No" />
                  </div>
                </Col>
              </Row>
            </Col>

            {/* Results Column */}
            <Col xs={24} md={12}>
              <div style={{ display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'center' }}>
                <Row gutter={[12, 8]}>
                  <Col xs={24} sm={12}><Text type="secondary" style={{ fontSize: 12 }}>Rate ({calcMetal === 'SILVER' ? 'per Kg' : 'per g'}):</Text></Col>
                  <Col xs={24} sm={12} style={{ textAlign: 'right' }}><Text strong>₹{Number(calcResults.rawRate).toLocaleString('en-IN')}</Text></Col>
                  
                  <Col xs={24} sm={12}><Text type="secondary" style={{ fontSize: 12 }}>Metal Value:</Text></Col>
                  <Col xs={24} sm={12} style={{ textAlign: 'right' }}><Text strong>₹{calcResults.metalValue.toFixed(2)}</Text></Col>
                  
                  <Col xs={24} sm={12}><Text type="secondary" style={{ fontSize: 12 }}>Making Charges:</Text></Col>
                  <Col xs={24} sm={12} style={{ textAlign: 'right' }}><Text strong>₹{calcResults.making.toFixed(2)}</Text></Col>

                  <Col xs={24}><Divider style={{ margin: '8px 0' }} /></Col>

                  <Col xs={24} sm={12}><Text type="secondary" style={{ fontSize: 12 }}>Subtotal:</Text></Col>
                  <Col xs={24} sm={12} style={{ textAlign: 'right' }}><Text strong>₹{calcResults.subtotal.toFixed(2)}</Text></Col>

                  <Col xs={24} sm={12}><Text type="secondary" style={{ fontSize: 12 }}>GST (3%):</Text></Col>
                  <Col xs={24} sm={12} style={{ textAlign: 'right' }}><Text strong>₹{calcResults.gst.toFixed(2)}</Text></Col>

                  <Col xs={24}><Divider style={{ margin: '12px 0' }} /></Col>

                  <Col xs={24} style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 13, color: '#888', marginBottom: 4 }}>Grand Total</div>
                    <div style={{ fontSize: 32, fontWeight: 800, color: '#b8860b', textShadow: '0 2px 10px rgba(184,134,11,0.2)', lineHeight: 1 }}>
                      ₹{Math.round(calcResults.grandTotal).toLocaleString('en-IN')}
                    </div>
                  </Col>
                </Row>
              </div>
            </Col>
          </Row>
        </Card>
      </div>

      {/* ── Section 2: Alerts ────────────────────── */}
      <Row gutter={[14,14]} style={{ marginBottom:14 }}>
        <Col xs={24} lg={24}>
          <Card style={{ borderRadius:12, border:`1px solid ${BLACK_LT}`, height:'100%' }} styles={{ body: { padding:'12px 16px' } }}>
            <SectionHeader num={2} title={t('alertsPanel')}
              extra={
                <Space size={4}>
                  <Text type="secondary" style={{ fontSize:12, display:'block', marginBottom:4 }}>{t('salesProgress')}</Text>
                  <Progress percent={goalPct} size="small" strokeColor={BLACK} />
                  <div style={{ fontSize:10, color:'#888', marginTop:6 }}>
                    {t('goalLabel')}: ₹500,000 / {t('month')}
                  </div>
                </Space>
              }
            />
            <div style={{ display:'flex', flexDirection:'column', gap:7 }}>
              {alerts.length === 0 ? (
                <div style={{ textAlign:'center', padding:24, color:'#52c41a', fontSize:13 }}>
                  {t('noPendingAlerts') || "✅ No pending alerts"}
                </div>
              ) : alerts.map(alert => (
                <div key={alert.id} style={{
                  background:alert.color, border:`1px solid ${alert.border}`,
                  borderRadius:8, padding:'7px 10px',
                  display:'flex', alignItems:'center', justifyContent:'space-between', gap:6,
                }}>
                  <div style={{ display:'flex', alignItems:'flex-start', gap:7, flex:1, minWidth:0 }}>
                    <span style={{ fontSize:14, flexShrink:0 }}>{alert.icon}</span>
                    <div style={{ minWidth:0 }}>
                      <div style={{ fontSize:11, fontWeight:600, color:'#333', lineHeight:1.3 }}>{alert.title}</div>
                      {alert.desc && <div style={{ fontSize:10, color:'#888', marginTop:1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{alert.desc}</div>}
                    </div>
                  </div>
                  <Button size="small" type="link" onClick={() => navigate(alert.path)}
                    style={{ fontSize:10, padding:'0 4px', flexShrink:0, color: BLACK }}>
                    {alert.actionLabel}
                  </Button>
                </div>
              ))}
            </div>
          </Card>
        </Col>
      </Row>

      {/* ── Section 3: Recent Transactions ────────────────────────────── */}
      <Card style={{ borderRadius:12, marginBottom:14, boxShadow:'0 2px 8px rgba(0,0,0,0.06)' }} styles={{ body: { padding:'14px 16px' } }}>
        <SectionHeader num={3} title={t('recentTransactions')}
          extra={<Button size="small" onClick={() => navigate('/reports')} style={{ color:BLACK, borderColor:`${BLACK}55` }}>{t('viewAll')}</Button>}
        />
        {txData.length === 0 ? (
          <Empty description={t('noTransactionsToday')} />
        ) : (
          <Table dataSource={txData} columns={txCols} rowKey="id" size="small"
            pagination={{ pageSize:5, size:'small', showSizeChanger:false }} scroll={{ x:580 }} />
        )}
      </Card>

      {/* ── Section 4: Cash Summary ────────────────────────────────────── */}
      <Row gutter={[14,14]}>
        <Col xs={24}>
          <Card style={{ borderRadius:12, boxShadow:'0 2px 8px rgba(0,0,0,0.06)' }} styles={{ body: { padding:'14px 16px' } }}>
            <SectionHeader num={4} title={t('cashSummaryTitle')} />
            <Row gutter={[10,10]}>
              {[
                { label:t('todayCashIn'),    value:Number(cashSummary?.cashIn||0), bg:'#f6ffed', tc:'#52c41a', prefix:'₹' },
                { label:t('todayCashOut'),   value:Number(cashSummary?.cashOut||0),bg:'#fff1f0', tc:'#ff4d4f', prefix:'₹' },
                { label:t('cashBalance'),    value:Number(cashSummary?.balance||0),bg:'#e6f4ff', tc:'#1677ff', prefix:'₹' },
              ].map((s,i) => (
                <Col xs={12} sm={8} key={i}>
                  <div style={{ background:s.bg, borderRadius:10, padding:'12px', textAlign:'center', border:`1px solid ${s.tc}22` }}>
                    <div style={{ fontSize:20, fontWeight:800, color:s.tc }}>{s.prefix}{Number(s.value).toLocaleString('en-IN')}</div>
                    <div style={{ fontSize:11, color:'#777', marginTop:3 }}>{s.label}</div>
                  </div>
                </Col>
              ))}
            </Row>
          </Card>
        </Col>
      </Row>

      <div style={{ height:20 }} />
    </div>
  );
}
