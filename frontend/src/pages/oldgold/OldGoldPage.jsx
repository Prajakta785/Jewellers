import React, { useState, useEffect, useRef } from 'react';
import {
  Card, Form, InputNumber, Select, Button, Row, Col,
  Typography, Table, message, Divider, Statistic, Input, DatePicker, Tag, Space
} from 'antd';
import { CalculatorOutlined, PlusOutlined, PrinterOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import dayjs from 'dayjs';
import { useReactToPrint } from 'react-to-print';
import api, { crmApi } from '../../services/api';
import OldGoldPrint from '../../components/print/OldGoldPrint';

const { Title, Text } = Typography;
const { Option } = Select;

const PURITY_FACTOR = { 
  '24K': 0.999, '23K': 0.958, '22K': 0.916, '20K': 0.833, 
  '18K': 0.750, '15K': 0.625, '14K': 0.585, '10K': 0.417, '9K': 0.375,
  'SILVER_999': 0.999, 'SILVER_925': 0.925, 'SILVER_800': 0.800, 
  'SILVER_750': 0.750, 'SILVER_700': 0.700, 'SILVER_650': 0.650
};

export default function OldGoldPage() {
  const { t } = useTranslation();
  const [calcResult, setCalcResult] = useState(null);
  const [entries,    setEntries]    = useState([]);
  const [loading,    setLoading]    = useState(false);
  const [calcForm]  = Form.useForm();
  const [saveForm]  = Form.useForm();
  const [customers, setCustomers] = useState([]);
  const [custLoading, setCustLoading] = useState(false);

  // ── Print (after save) ─────────────────────────────────────────
  const [createdEntry, setCreatedEntry] = useState(null);
  const printRef = useRef();
  const handlePrint = useReactToPrint({
    content: () => printRef.current,
    documentTitle: createdEntry ? `OldGold-${createdEntry.entryNumber}` : 'OldGold-Receipt',
  });
  const handlePrintReceipt = () => {
    if (!createdEntry) { message.warning(t('saveFirst', 'आधी entry save करा')); return; }
    handlePrint();
  };

  const loadCustomers = async (q = '') => {
    setCustLoading(true);
    try {
      const res = await crmApi.searchCustomers(q);
      setCustomers(res.data?.content || res.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setCustLoading(false);
    }
  };

  useEffect(() => { loadCustomers(''); }, []);

  // Pull live 24K gold rate AND silver rate from Redux — old gold exchange can be either metal
  const goldRateFromStore = useSelector(s => s.rates.gold?.rate24K);
  const silverRateObj     = useSelector(s => s.rates?.silver || {});

  // Returns the correct PURE-METAL reference ₹/gram rate for the exchange formula.
  // IMPORTANT: Old Gold Exchange valuation is a "melt value" calculation —
  //   exchangeValue = metalWeight × purityFactor × meltingFactor × PURE-metal-rate
  // purityFactor already converts the item's weight into pure-metal-equivalent weight,
  // so the rate here must always be the PURE reference rate (24K gold / 999 silver),
  // regardless of which karat/fineness was selected — exactly like gold always uses the
  // 24K rate. Using a fineness-specific rate (e.g. Silver 925's own market rate) here
  // would apply the purity discount TWICE and undervalue what the customer is owed.
  const getRateForPurity = (purity) => {
    if (!purity) return goldRateFromStore || 0;
    if (String(purity).startsWith('SILVER_')) {
      const pure999 = silverRateObj?.silverRate999PerKg
        ? Number((silverRateObj.silverRate999PerKg / 1000).toFixed(2))
        : Number(silverRateObj?.silverRatePerGram || 0);
      return pure999;
    }
    return goldRateFromStore || 0; // gold karats all derive off the locked 24K (pure) rate, same as Invoice/Billing
  };

  useEffect(() => {
    loadHistory();
    // Pre-fill rate from Redux store — but only for the currently selected purity's metal,
    // so it doesn't silently overwrite a correct Silver rate with the Gold rate (or vice versa).
    const currentPurity = calcForm.getFieldValue('purity');
    if (!currentPurity || !String(currentPurity).startsWith('SILVER_')) {
      if (goldRateFromStore) calcForm.setFieldValue('goldRatePerGram', goldRateFromStore);
    }
  }, [goldRateFromStore]);

  const loadHistory = async () => {
    setLoading(true);
    try { const res = await api.get('/old-gold'); setEntries(res.data); }
    catch { message.error(t('errHistoryLoad')); }
    finally { setLoading(false); }
  };

  const handleCalculate = async (values) => {
    values.purityFactor = PURITY_FACTOR[values.purity] || 0.916;
    try {
      const res = await api.post('/old-gold/calculate', values);
      setCalcResult(res.data);
    } catch { message.error(t('calcError')); }
  };

  const handleSave = async (values) => {
    if (!calcResult) { message.warning(t('calcFirst')); return; }
    const toSave = { ...calcResult, ...values,
      status: values.action || 'STANDALONE',
      entryDate: values.entryDate?.format('YYYY-MM-DD') || dayjs().format('YYYY-MM-DD') };
    try {
      const res = await api.post('/old-gold', toSave);
      setCreatedEntry(res.data);
      message.success(t('entrySaved2'));
      setCalcResult(null); calcForm.resetFields(); saveForm.resetFields();
      if (goldRateFromStore) calcForm.setFieldValue('goldRatePerGram', goldRateFromStore);
      loadHistory();
    } catch { message.error(t('error')); }
  };

  const columns = [
    { title: t('entryNumber'),    dataIndex: 'entryNumber',    key: 'no',   width: 120,
      render: v => <Text code style={{ color: '#c41d7f', fontSize: 12 }}>{v}</Text> },
    { title: t('date'),           dataIndex: 'entryDate',      key: 'date', width: 100,
      render: v => v ? dayjs(v).format('DD/MM/YY') : '—' },
    { title: t('customerName'),   dataIndex: 'customerName',   key: 'cust' },
    { title: t('itemDesc'),       dataIndex: 'itemDescription',key: 'item',
      render: v => <b>{v || '—'}</b> },
    { title: t('purity'),         dataIndex: 'purity',         key: 'purity',
      render: v => {
        const isSilver = String(v).startsWith('SILVER_');
        const label = isSilver ? `Silver ${String(v).replace('SILVER_', '')}` : v;
        return <Tag color={isSilver ? 'purple' : 'gold'}>{label}</Tag>;
      } },
    { title: t('grossWeight'),    dataIndex: 'grossWeight',    key: 'gw', render: v => `${v}g` },
    { title: t('stoneWeightOG'),  dataIndex: 'stoneWeight',    key: 'sw',
      render: v => `${Number(v || 0).toFixed(3)}g` },
    { title: t('meltingLossP'),   dataIndex: 'meltingLossPercent', key: 'ml',
      render: v => `${Number(v || 0).toFixed(1)}%` },
    { title: t('pureMetalWeight'),dataIndex: 'pureMetalWeight',key: 'pw',
      render: v => `${Number(v||0).toFixed(3)}g` },
    { title: t('exchangeValue'),  dataIndex: 'exchangeValue',  key: 'val', align: 'right',
      render: v => <Text strong style={{ color: '#c41d7f', fontSize: 13 }}>₹{Number(v||0).toLocaleString('en-IN')}</Text> },
  ];

  const selectedPurity = Form.useWatch('purity', calcForm);
  const isSilverSelected = selectedPurity && String(selectedPurity).startsWith('SILVER_');

  return (
    <div>
      <Title level={4} style={{ color: '#3d2b0a' }}>♻️ {t('oldGoldExchangeTitle')}</Title>
      {isSilverSelected ? (
        <div style={{ marginBottom: 10, fontSize: 12, color: '#8c8c8c', fontWeight: 500 }}>
          🥈 Live Pure (999) Silver Rate: ₹{Number(getRateForPurity(selectedPurity)).toLocaleString('en-IN')}/g — auto-filled below (purity adjustment applied automatically)
        </div>
      ) : goldRateFromStore && (
        <div style={{ marginBottom: 10, fontSize: 12, color: '#B8860B', fontWeight: 500 }}>
          🥇 Live 24K Rate: ₹{Number(goldRateFromStore).toLocaleString('en-IN')}/g — auto-filled below
        </div>
      )}

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card title={<><CalculatorOutlined /> {t('exchangeCalc')}</>}
            style={{ borderRadius: 8, borderColor: '#B8860B' }}>
            <Form form={calcForm} onFinish={handleCalculate} layout="vertical">
              <Row gutter={8}>
                <Col xs={24} sm={12}>
                  <Form.Item name="grossWeight" label={t('grossWeightOG')} rules={[{ required: true }]}>
                    <InputNumber min={0} precision={3} style={{ width: '100%' }} size="large" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item name="stoneWeight" label={t('stoneWeightOG')}>
                    <InputNumber min={0} precision={3} style={{ width: '100%' }} defaultValue={0} />
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={8}>
                <Col xs={24} sm={12} md={8}>
                  <Form.Item name="purity" label={t('purity')} rules={[{ required: true }]}>
                    <Select onChange={v => {
                      calcForm.setFieldValue('purityFactor', PURITY_FACTOR[v]);
                      calcForm.setFieldValue('goldRatePerGram', getRateForPurity(v));
                    }}>
                        <Option value="24K">24K (99.9%)</Option>
                        <Option value="23K">23K (95.8%)</Option>
                        <Option value="22K">22K (91.6%)</Option>
                        <Option value="20K">20K (83.3%)</Option>
                        <Option value="18K">18K (75%)</Option>
                        <Option value="15K">15K (62.5%)</Option>
                        <Option value="14K">14K (58.5%)</Option>
                        <Option value="10K">10K (41.7%)</Option>
                        <Option value="9K">9K (37.5%)</Option>
                        <Option value="SILVER_999">Silver 999 (99.9%)</Option>
                        <Option value="SILVER_925">Silver 925 (92.5%)</Option>
                        <Option value="SILVER_800">Silver 800 (80.0%)</Option>
                        <Option value="SILVER_750">Silver 750 (75.0%)</Option>
                        <Option value="SILVER_700">Silver 700 (70.0%)</Option>
                        <Option value="SILVER_650">Silver 650 (65.0%)</Option>
                    </Select>
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={8}>
                  <Form.Item name="meltingLossPercent" label={t('meltingLossP')} initialValue={2.5}>
                    <InputNumber min={0} max={10} precision={1} style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={8}>
                  <Form.Item name="purityDeductionPercent" label={t('purityDeductP')} initialValue={0}>
                    <InputNumber min={0} max={10} precision={1} style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
              </Row>
              <Form.Item name="goldRatePerGram" label={`${t('goldRatePerGram')} (₹/gram — from MongoDB)`} rules={[{ required: true }]}>
                <InputNumber min={0} precision={2} style={{ width: '100%' }} size="large" />
              </Form.Item>
              <Button type="primary" htmlType="submit" block icon={<CalculatorOutlined />}
                style={{ background: '#B8860B', borderColor: '#B8860B' }} size="large">
                {t('calcNow')}
              </Button>
            </Form>

            {calcResult && (
              <Card style={{ marginTop: 16, background: '#fffbe6', borderColor: '#ffd666' }}>
                <Row gutter={16}>
                  <Col xs={24} sm={12} md={8}>
                    <Statistic title={t('metalWeight')} value={calcResult.metalWeight} suffix="g" precision={3} />
                  </Col>
                  <Col xs={24} sm={12} md={8}>
                    <Statistic title={t('pureMetalWeight')} value={calcResult.pureMetalWeight} suffix="g" precision={3} />
                  </Col>
                  <Col xs={24} sm={12} md={8}>
                    <Statistic title={t('exchangeValue')} value={calcResult.exchangeValue}
                      prefix="₹" precision={2}
                      valueStyle={{ color: '#B8860B', fontWeight: 700, fontSize: 20 }} />
                  </Col>
                </Row>
              </Card>
            )}
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card title={<><PlusOutlined /> {t('saveEntry2')}</>} style={{ borderRadius: 8 }}>
            <Form form={saveForm} onFinish={handleSave} layout="vertical">
              <Row gutter={8}>
                <Col span={24}>
                  <Form.Item name="customerSelect" label={
                    <span>
                      {t('selectCustomer') || "ग्राहक निवडा"}
                      <a href="/crm/customer" target="_blank" style={{ marginLeft: 16, fontSize: 12, color: '#B8860B', fontWeight: 600 }}>+ Add Customer</a>
                    </span>
                  }>
                    <Select showSearch filterOption={false} loading={custLoading}
                      placeholder={t('searchCustPlaceholder') || "नाव किंवा मोबाईल टाइप करा..."}
                      onSearch={loadCustomers}
                      onChange={(val, opt) => {
                        saveForm.setFieldsValue({
                          customerName: opt.cname,
                          customerMobile: opt.cmobile
                        });
                      }}
                      notFoundContent={custLoading ? 'Loading...' : t('noCustomerFound') || 'ग्राहक सापडला नाही'}>
                      {customers.map(c => {
                        const name = c.name || c.nameHindi || [c.firstName, c.middleName, c.lastName].filter(Boolean).join(' ') || '';
                        const labelText = c.mobile ? `${name} - ${c.mobile}` : name;
                        return (
                          <Option key={c.id} value={c.id} cname={name} cmobile={c.mobile || ''}>
                            <span style={{ fontWeight: 600 }}>{name}</span>
                            {c.mobile && <span style={{ color: '#B8860B', marginLeft: 8, fontSize: 12 }}>📱 {c.mobile}</span>}
                          </Option>
                        );
                      })}
                    </Select>
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item name="customerName" label={t('customerName')} rules={[{ required: true }]}>
                    <Input />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item name="customerMobile" label={t('customerMobile')}>
                    <Input />
                  </Form.Item>
                </Col>
              </Row>
              <Form.Item name="itemDescription" label={t('itemDesc')} rules={[{ required: true }]}>
                <Input />
              </Form.Item>
              <Form.Item name="entryDate" label={t('date')}>
                <DatePicker style={{ width: '100%' }} defaultValue={dayjs()} format="DD/MM/YYYY" />
              </Form.Item>
              <Form.Item name="remarks" label={t('remarks')}>
                <Input.TextArea rows={2} />
              </Form.Item>
              <Form.Item name="action" label={t('oldGoldAction', 'Action (कृती)')} initialValue="STANDALONE">
                <Select>
                  <Option value="STANDALONE">{t('keepAsCredit', 'Keep as Credit (खात्यात जमा ठेवा)')}</Option>
                  <Option value="SETTLED_CASH">{t('payCash', 'Pay Cash (रोख रक्कम दिली)')}</Option>
                </Select>
              </Form.Item>
              <Button type="primary" htmlType="submit" block
                disabled={!calcResult}
                style={{ background: calcResult ? '#52c41a' : undefined,
                         borderColor: calcResult ? '#52c41a' : undefined }}>
                {calcResult
                  ? `${t('saveEntry2')} — ₹${Number(calcResult.exchangeValue).toLocaleString('en-IN')}`
                  : t('calcFirst')}
              </Button>
              <Button icon={<PrinterOutlined />} block onClick={handlePrintReceipt}
                disabled={!createdEntry} style={{ marginTop: 8 }}>
                {createdEntry
                  ? `${t('printReceipt', 'Print Receipt')} — ${createdEntry.entryNumber}`
                  : t('printReceipt', 'Print Receipt')}
              </Button>
            </Form>
          </Card>
        </Col>
      </Row>

      {/* ── PRINT AREA (offscreen — react-to-print v2 needs rendered DOM, not display:none) ── */}
      <div style={{ position: 'absolute', top: '-9999px', left: '-9999px', width: '210mm', background: '#fff' }}>
        <OldGoldPrint ref={printRef} entry={createdEntry} />
      </div>

      <Divider />
      <Title level={5} style={{ color: '#c41d7f' }}>📋 {t('history')}</Title>
      <Card style={{ borderRadius: 8, borderTop: '3px solid #c41d7f' }}>
        <Table dataSource={entries} columns={columns} rowKey="id" scroll={{ x: true }}
          loading={loading} size="small" pagination={{ pageSize: 15 }}
          rowClassName={() => 'old-gold-row'} />
      </Card>
      <style>{`
        .old-gold-row td { background: #fffafc; }
        .old-gold-row:hover td { background: #fff0f6 !important; }
      `}</style>
    </div>
  );
}
