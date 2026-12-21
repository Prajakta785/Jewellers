// src/pages/settings/tabs/MetalRatesTab.jsx
import React, { useEffect, useState } from 'react';
import {
  Card, Form, InputNumber, Switch, Button, Row, Col,
  Table, Tag, message, Spin, Divider, Select, DatePicker,
} from 'antd';
import { SaveOutlined, SyncOutlined, HistoryOutlined } from '@ant-design/icons';
import { useDispatch, useSelector } from 'react-redux';
import { ratesApi, settingsApi } from '../../../services/api';
import { setGoldRate, setSilverRate, fetchTodaysRates } from '../../../store/slices/ratesSlice';
import { updateSettings } from '../../../store/slices/settingsSlice';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';

const { Option } = Select;
const accent = '#37474F';

const SectionTitle = ({ children }) => (
  <div style={{
    fontSize: 10, fontWeight: 600, color: '#888', textTransform: 'uppercase',
    letterSpacing: '0.05em', borderBottom: '0.5px solid #eee',
    paddingBottom: 4, margin: '14px 0 8px',
  }}>{children}</div>
);

// Gold: 24K base rate (per gram) → all other carats auto-calculated by backend
// Silver: per KG → backend auto-calculates per gram and per 10g
// Indian market: practically only 24K, 22K, 18K used
const GOLD_CARATS = [
  { key: 'rate24K', label: '24K (999)', fineness: '99.9%', color: '#FFD700' },
  { key: 'rate23K', label: '23K (958)', fineness: '95.8%', color: '#FFC107' },
  { key: 'rate22K', label: '22K (916)', fineness: '91.6%', color: '#FFB300', note: 'Most common' },
  { key: 'rate20K', label: '20K (833)', fineness: '83.3%', color: '#FFA000' },
  { key: 'rate18K', label: '18K (750)', fineness: '75.0%', color: '#FF8F00' },
  { key: 'rate15K', label: '15K (625)', fineness: '62.5%', color: '#FF7F00' },
  { key: 'rate14K', label: '14K (585)', fineness: '58.5%', color: '#FF6F00' },
  { key: 'rate10K', label: '10K (417)', fineness: '41.7%', color: '#E65100' },
  { key: 'rate9K',  label: '9K (375)',  fineness: '37.5%', color: '#BF360C' },
];

const SILVER_PURITIES = [
  { key: 'silverRate999PerKg', label: 'Silver 999 (Pure)', fineness: '99.9%', color: '#E0E0E0' },
  { key: 'silverRate925PerKg', label: 'Silver 925 (Sterling)', fineness: '92.5%', color: '#BDBDBD' },
  { key: 'silverRate800PerKg', label: 'Silver 800', fineness: '80.0%', color: '#9E9E9E' },
  { key: 'silverRate750PerKg', label: 'Silver 750', fineness: '75.0%', color: '#757575' },
  { key: 'silverRate700PerKg', label: 'Silver 700', fineness: '70.0%', color: '#616161' },
  { key: 'silverRate650PerKg', label: 'Silver 650', fineness: '65.0%', color: '#424242' },
];

export default function MetalRatesTab() {
  const { t } = useTranslation();
  const user    = useSelector((s) => s.auth.user);
  const isAdmin = user?.roles?.some(r => ['OWNER'].includes(r));
  const canEdit = user?.roles?.some(r => ['OWNER','MANAGER'].includes(r));
  const dispatch = useDispatch();
  const goldStore   = useSelector(s => s.rates.gold);
  const silverStore = useSelector(s => s.rates.silver);

  const [goldForm]   = Form.useForm();
  const [silverForm] = Form.useForm();
  const [settingsForm] = Form.useForm();
  const [loading,         setLoading]         = useState(true);
  const [saving,          setSaving]          = useState(false);
  const [history,         setHistory]         = useState([]);
  const [intradayHistory, setIntradayHistory] = useState([]);
  const [computed,        setComputed]        = useState(null);
  const [showAllHistory,  setShowAllHistory]  = useState(false);

  const fetchIntradayHistory = async () => {
    try {
      const res = await ratesApi.getIntradayHistory('GOLD', new Date().toISOString().slice(0, 10));
      setIntradayHistory(res.data || []);
    } catch { /* silent */ }
  };

  useEffect(() => {
    Promise.all([
      ratesApi.getGoldToday(),
      ratesApi.getSilverToday(),
      ratesApi.getHistory({ metalType: 'GOLD' }),
      settingsApi.get(),
    ]).then(([g, s, h, st]) => {
      if (g.data) { goldForm.setFieldsValue(g.data); setComputed(g.data); }
      if (s.data) silverForm.setFieldsValue(s.data);
      setHistory(h.data || []);
      settingsForm.setFieldsValue(st.data);
    }).catch(() => message.error(t('errRatesLoad')))
      .finally(() => setLoading(false));
    fetchIntradayHistory();
  }, []);

  // When 24K is entered, preview all carats live
  const handleGold24Change = (val) => {
    if (!val) return;
    const base = parseFloat(val);
    const r23  = +(base * 0.9583).toFixed(2);
    const r22  = +(base * 0.9167).toFixed(2);
    const r20  = +(base * 0.8333).toFixed(2);
    const r18  = +(base * 0.7500).toFixed(2);
    const r15  = +(base * 0.6250).toFixed(2);
    const r14  = +(base * 0.5850).toFixed(2);
    const r10  = +(base * 0.4167).toFixed(2);
    const r9   = +(base * 0.3750).toFixed(2);
    
    setComputed({ rate24K: base, rate23K: r23, rate22K: r22, rate20K: r20, rate18K: r18, rate15K: r15, rate14K: r14, rate10K: r10, rate9K: r9 });
    goldForm.setFieldsValue({ rate23K: r23, rate22K: r22, rate20K: r20, rate18K: r18, rate15K: r15, rate14K: r14, rate10K: r10, rate9K: r9 });
  };

  const handleSilverBaseChange = (val) => {
    if (!val) return;
    const base = parseFloat(val);
    const s925 = +(base * 0.925).toFixed(2);
    const s800 = +(base * 0.800).toFixed(2);
    const s750 = +(base * 0.750).toFixed(2);
    const s700 = +(base * 0.700).toFixed(2);
    const s650 = +(base * 0.650).toFixed(2);
    
    setComputed(prev => ({ 
      ...prev, 
      silverRate999PerKg: base, silverRate925PerKg: s925, silverRate800PerKg: s800, silverRate750PerKg: s750, silverRate700PerKg: s700, silverRate650PerKg: s650
    }));
    silverForm.setFieldsValue({ 
      silverRate925PerKg: s925, silverRate800PerKg: s800, silverRate750PerKg: s750, silverRate700PerKg: s700, silverRate650PerKg: s650
    });
  };

  const saveGold = async (values) => {
    setSaving(true);
    try {
      const res = await ratesApi.setGoldRate(values);
      dispatch(setGoldRate(res.data));
      setComputed(res.data);
      message.success(t('ratesSaved'));
      // Refresh today's intraday timeline to show the new entry
      fetchIntradayHistory();
    } catch { message.error(t('errSaveGeneric')); }
    finally { setSaving(false); }
  };

  const saveSilver = async (values) => {
    setSaving(true);
    try {
      const res = await ratesApi.setSilverRate(values);  // fixed: use setSilverRate not setGoldRate
      dispatch(setSilverRate(res.data));
      message.success(t('saved'));
      fetchIntradayHistory();
    } catch { message.error(t('errSaveGeneric')); }
    finally { setSaving(false); }
  };

  const saveSettings = async (values) => {
    setSaving(true);
    try {
      await settingsApi.save(values);
      dispatch(updateSettings(values));
      message.success(t('saved'));
    } catch { message.error(t('errSaveGeneric')); }
    finally { setSaving(false); }
  };

  const histCols = [
    { title: t('date'), dataIndex: 'rateDate', width: 100 },
    { title: '24K ₹/g', dataIndex: 'rate24K', render: v => v ? `₹${v}` : '—' },
    { title: '22K ₹/g', dataIndex: 'rate22K', render: v => v ? `₹${v}` : '—' },
    { title: '22K ₹/10g', dataIndex: 'rate22K', key: '22k10g', render: v => v ? `₹${(v*10).toFixed(0)}` : '—' },
    { title: '18K ₹/g', dataIndex: 'rate18K', render: v => v ? `₹${v}` : '—' },
    { title: t('silverRsKg'), dataIndex: 'silverRatePerKg', render: v => v ? `₹${v}` : '—' },
  ];

  if (loading) return <Spin style={{ display: 'block', marginTop: 40 }} />;

  return (
    <div>
      {/* ── Gold Rates ──────────────────────────────────────────────────────── */}
      <Card size="small" style={{ marginBottom: 10 }}
        title={<span style={{ fontWeight: 600 }}>🥇 {t('goldRateUpdateTitle', 'Gold Rate Configuration')}</span>}
      >
        <Form form={goldForm} layout="vertical" onFinish={saveGold}>
          <SectionTitle>{t('goldRate24KEnter')}</SectionTitle>
          <Row gutter={8}>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="rate24K" label={t('goldRate24K')}
                rules={[{ required: true }]} style={{ marginBottom: 6 }}>
                <InputNumber
                  min={0} precision={2} style={{ width: '100%', fontWeight: 600 }}
                  size="large" placeholder={t('phEx6500', 'e.g. 6500')}
                  onChange={handleGold24Change}
                  formatter={v => v ? `₹ ${v}` : ''}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="rateDate" label={t('rateDate', 'Rate Date')}
                tooltip={t('rateDateTooltip', 'Defaults to today. Select a past date for backdated entries.')}
                style={{ marginBottom: 6 }}
                getValueProps={v => ({ value: v ? dayjs(v) : undefined })}
                normalize={v => v ? v.format('YYYY-MM-DD') : undefined}
              >
                <DatePicker
                  style={{ width: '100%' }}
                  format="DD/MM/YYYY"
                  placeholder={t('todayDefault', 'Today (Default)')}
                  disabledDate={d => d && d.isAfter(dayjs(), 'day')}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <div style={{ padding: '8px 0', fontSize: 11, color: '#888' }}>
                {t('goldRateAutoNote', 'Entering the 24K rate will automatically calculate other purities. You can manually override individual values if needed.')}
              </div>
            </Col>
          </Row>

          <SectionTitle>{t('allGoldCarats')}</SectionTitle>
          <Row gutter={8}>
            {GOLD_CARATS.map(c => (
              <Col xs={24} sm={12} md={6} key={c.key}>
                <Form.Item name={c.key}
                  label={
                    <span>
                      <span style={{
                        display: 'inline-block', width: 10, height: 10,
                        background: c.color, borderRadius: 2, marginRight: 5,
                      }} />
                      {c.label}
                    </span>
                  }
                  style={{ marginBottom: 6 }}>
                  <InputNumber
                    min={0} precision={2} style={{ width: '100%' }}
                    formatter={v => v ? `₹ ${v}` : ''}
                  />
                </Form.Item>
              </Col>
            ))}
          </Row>

          {/* Live rate preview table */}
          {computed && (
            <div style={{ background: '#fffbe6', border: '1px solid #ffd666', borderRadius: 6, padding: 10, marginBottom: 10 }}>
              <div style={{ fontSize: 11, fontWeight: 600, marginBottom: 6, color: '#B8860B' }}>
                📊 {t('currentGoldRatesPreview', 'Live Gold Rates Preview (₹/g | ₹/10g)')}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {GOLD_CARATS.map(c => {
                  const val = computed[c.key];
                  if (!val) return null;
                  return (
                    <div key={c.key} style={{
                      background: '#fff', border: `1.5px solid ${c.color}`,
                      borderRadius: 6, padding: '4px 10px', textAlign: 'center', minWidth: 100,
                    }}>
                      <div style={{ fontSize: 10, color: '#888' }}>{c.label}</div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#333' }}>
                        ₹{Number(val).toLocaleString('en-IN')}
                        <span style={{ fontSize: 9, color: '#888' }}>/g</span>
                      </div>
                      <div style={{ fontSize: 11, color: '#B8860B' }}>
                        ₹{(Number(val) * 10).toLocaleString('en-IN')}
                        <span style={{ fontSize: 9, color: '#aaa' }}>/10g</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <Button type="primary" htmlType="submit" loading={saving} disabled={!canEdit} icon={<SaveOutlined />}
            style={{ background: '#B8860B', borderColor: '#B8860B' }}>
            {t('saveGoldRates', 'Save Gold Rates')}
          </Button>
        </Form>
      </Card>

      {/* ── Silver Rates ─────────────────────────────────────────────────────── */}
      <Card size="small" style={{ marginBottom: 10 }}
        title={<span style={{ fontWeight: 600 }}>🥈 {t('silverRateUpdate', 'Silver Rate Configuration')}</span>}
      >
        <Form form={silverForm} layout="vertical" onFinish={saveSilver}>
          <Row gutter={8}>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="silverRate999PerKg" label={t('fineSilver999')}
                rules={[{ required: true }]} style={{ marginBottom: 6 }}>
                <InputNumber min={0} precision={2} style={{ width: '100%' }} size="large"
                  placeholder={t('phEx95000', 'e.g. 95000')}
                  onChange={val => {
                    if (!val) return;
                    silverForm.setFieldsValue({
                      silverRatePerKg:   val,
                      silverRate925PerKg: +(val * 0.925).toFixed(2),
                      silverRate800PerKg: +(val * 0.800).toFixed(2),
                      silverRate700PerKg: +(val * 0.700).toFixed(2),
                      silverRatePerGram:  +(val / 1000).toFixed(2),
                      silverRatePer10g:   +(val / 100).toFixed(2),
                    });
                  }}
                  formatter={v => v ? `₹ ${v}` : ''}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="silverRate925PerKg" label={t('sterlingSilver925', 'Silver 925 (Sterling)')}
                style={{ marginBottom: 6 }}>
                <InputNumber min={0} precision={2} style={{ width: '100%' }}
                  formatter={v => v ? `₹ ${v}` : ''} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="silverRate800PerKg" label="Silver 800 (Coins)" style={{ marginBottom: 6 }}>
                <InputNumber min={0} precision={2} style={{ width: '100%' }}
                  formatter={v => v ? `₹ ${v}` : ''} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="silverRate700PerKg" label="Silver 700 (Payal/Anklets)" style={{ marginBottom: 6 }}>
                <InputNumber min={0} precision={2} style={{ width: '100%' }}
                  formatter={v => v ? `₹ ${v}` : ''} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="silverRatePerGram" label={t('perGramAuto')} style={{ marginBottom: 6 }}>
                <InputNumber min={0} precision={2} style={{ width: '100%', background: '#f9f9f9' }}
                  formatter={v => v ? `₹ ${v}` : ''} />
              </Form.Item>
            </Col>
            <Col xs={12} sm={6} md={4}>
              <Form.Item name="silverRatePer10g" label={t('perTenGAuto')} style={{ marginBottom: 6 }}>
                <InputNumber min={0} precision={2} style={{ width: '100%', background: '#f9f9f9' }}
                  formatter={v => v ? `₹ ${v}` : ''} />
              </Form.Item>
            </Col>
          </Row>

          {/* Silver preview */}
          {silverStore && (
            <div style={{ background: '#f0f0f0', borderRadius: 6, padding: 8, marginBottom: 10, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
              {[
                ['Silver 999', silverStore.silverRate999PerKg, '/kg'],
                ['Silver 925', silverStore.silverRate925PerKg, '/kg'],
                ['Silver 800', silverStore.silverRate800PerKg, '/kg'],
                ['Silver 700', silverStore.silverRate700PerKg, '/kg'],
                ['Per gram', silverStore.silverRatePerGram, '/g'],
                ['Per 10g', silverStore.silverRatePer10g, '/10g'],
              ].map(([label, val, unit]) => val && (
                <div key={label} style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 10, color: '#888' }}>{label}</div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>
                    ₹{Number(val).toLocaleString('en-IN')}<span style={{ fontSize: 9, color: '#888' }}>{unit}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <Button type="primary" htmlType="submit" loading={saving} disabled={!canEdit} icon={<SaveOutlined />}
            style={{ background: '#607D8B', borderColor: '#607D8B' }}>
            {t('saveSilverRates', 'Save Silver Rates')}
          </Button>
        </Form>
      </Card>

      {/* ── Default Making Charges ─────────────────────────────────────────── */}
      <Card size="small" style={{ marginBottom: 10 }}
        title={<span style={{ fontWeight: 600 }}>⚙️ {t('defaultMakingCharges', 'Default Making Charges')}</span>}
      >
        <Form form={settingsForm} layout="vertical" onFinish={saveSettings}>
          <Row gutter={8}>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="defaultGoldMakingPerGram" label={t('goldMakingPerGram', 'Gold Making Charges (₹/g)')} style={{ marginBottom: 6 }}>
                <InputNumber min={0} style={{ width: '100%' }} formatter={v => v ? `₹ ${v}` : ''} placeholder="e.g. 150" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <Form.Item name="defaultSilverMakingPerGram" label={t('silverMakingPerGram', 'Silver Making Charges (₹/g)')} style={{ marginBottom: 6 }}>
                <InputNumber min={0} style={{ width: '100%' }} formatter={v => v ? `₹ ${v}` : ''} placeholder="e.g. 10" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8} style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: 6 }}>
              <Button type="primary" htmlType="submit" loading={saving} disabled={!canEdit} icon={<SaveOutlined />}
                style={{ background: accent, borderColor: accent }}>
                {t('saveMakingCharges', 'Save Making Charges')}
              </Button>
            </Col>
          </Row>
        </Form>
      </Card>

      {/* ── Today's Intraday Rate Timeline ──────────────────────────────────── */}
      <Card size="small" style={{ marginBottom: 10 }}
        title={
          <span style={{ fontWeight: 600 }}>
            🕐 {t('todayRateTimeline', "Today's Rate Timeline")}
          </span>
        }
        extra={
          <Button size="small" icon={<SyncOutlined />} onClick={fetchIntradayHistory}>
            {t('refresh')}
          </Button>
        }
      >
        {intradayHistory.length === 0
          ? <div style={{ textAlign: 'center', color: '#aaa', padding: '12px 0', fontSize: 12 }}>
              {t('noIntradayRates', 'No rate updates recorded today.')}
            </div>
          : <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {intradayHistory.map((r, idx) => {
                const time = r.effectiveFrom
                  ? new Date(r.effectiveFrom).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
                  : '—';
                const prevRate = intradayHistory[idx + 1]?.rate24K;
                const change   = prevRate && r.rate24K
                  ? ((r.rate24K - prevRate) / prevRate * 100).toFixed(2)
                  : null;
                return (
                  <div key={r.id || idx} style={{
                    display: 'flex', alignItems: 'center', gap: 10,
                    background: idx === 0 ? '#f0f7f0' : '#fafafa',
                    border: `1px solid ${idx === 0 ? '#b7eb8f' : '#e8e8e8'}`,
                    borderRadius: 8, padding: '8px 12px',
                  }}>
                    <div style={{ minWidth: 60, fontSize: 11, color: '#888' }}>{time}</div>
                    <div style={{ minWidth: 8, height: 8, borderRadius: '50%',
                      background: idx === 0 ? '#52c41a' : '#d9d9d9' }} />
                    <div style={{ flex: 1 }}>
                      <span style={{ fontWeight: 600, fontSize: 14 }}>
                        24K: ₹{r.rate24K?.toLocaleString('en-IN') || '—'}
                      </span>
                      <span style={{ marginLeft: 12, color: '#555', fontSize: 12 }}>
                        22K: ₹{r.rate22K?.toLocaleString('en-IN') || '—'}
                      </span>
                      <span style={{ marginLeft: 12, color: '#555', fontSize: 12 }}>
                        18K: ₹{r.rate18K?.toLocaleString('en-IN') || '—'}
                      </span>
                    </div>
                    {change !== null && (
                      <div style={{
                        fontSize: 11, fontWeight: 600,
                        color: parseFloat(change) > 0 ? '#52c41a' : parseFloat(change) < 0 ? '#ff4d4f' : '#888'
                      }}>
                        {parseFloat(change) > 0 ? '▲' : parseFloat(change) < 0 ? '▼' : '—'} {Math.abs(change)}%
                      </div>
                    )}
                    {idx === 0 && (
                      <div style={{ fontSize: 10, background: '#52c41a', color: '#fff',
                        padding: '1px 6px', borderRadius: 10, fontWeight: 600 }}>
                        {t('current', 'CURRENT')}
                      </div>
                    )}
                    {r.source && (
                      <div style={{ fontSize: 10, color: '#aaa' }}>{r.source}</div>
                    )}
                  </div>
                );
              })}
            </div>
        }
        <div style={{ marginTop: 8, fontSize: 11, color: '#888' }}>
          💡 {t('intradayRateNote', 'Each save creates a new historical entry. Transactions will lock in the rate active at the exact time of billing.')}
        </div>
      </Card>

      {/* ── History ─────────────────────────────────────────────────────────── */}
      <Card size="small"
        title={<span style={{ fontWeight: 600 }}><HistoryOutlined /> {t('rateHistoryTitle', 'Historical Rates')}</span>}
        extra={<Button size="small" icon={<SyncOutlined />} onClick={() => dispatch(fetchTodaysRates())}>{t('refresh', 'Refresh')}</Button>}
      >
        <Table scroll={{ x: true }}
          dataSource={showAllHistory ? history : history.slice(0, 5)}
          columns={histCols}
          rowKey={(r, i) => r.id || i}
          pagination={false}
          size="small"
        />
        {history.length > 5 && (
          <div style={{ textAlign: 'center', marginTop: 10 }}>
            <Button
              size="small"
              type="link"
              onClick={() => setShowAllHistory(v => !v)}
            >
              {showAllHistory
                ? (t('showLess') || '▲ कमी दाखवा')
                : `${t('loadMore') || '▼ Load More'} (${history.length - 5} ${t('moreEntries') || 'more entries'})`}
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
