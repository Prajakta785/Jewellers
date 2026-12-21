// src/pages/girvi/tabs/NewGirviTab.jsx
// CHANGES:
// 1. Customer search dropdown (searchable, shows all fields) — no manual typing
// 2. Photo upload: Customer Photo, Aadhaar Card, PAN Card, Jewellery Photos per item
// 3. Market value from MetalRates module — ratesApi.getGoldToday() (same as Settings > Metal Rates)
//    NO live/internet API. Rate comes only from what admin manually enters in Metal Rates tab.
// 4. Print Receipt right after Create — uses GirviPrint

import React, { useState, useEffect, useRef } from 'react';
import GirviPrint from '../../../components/print/GirviPrint';
import {
  Card, Form, Input, InputNumber, Select, DatePicker, Button,
  Row, Col, Table, message, Alert, Tag, Space, Upload, Avatar, Tooltip,
} from 'antd';
import {
  PlusOutlined, DeleteOutlined, SaveOutlined, PrinterOutlined,
  UserOutlined, CameraOutlined, IdcardOutlined, SearchOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';
import { girviApi, crmApi, ratesApi } from '../../../services/api';
import { useSelector } from 'react-redux';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { useReactToPrint } from 'react-to-print';

const { Option } = Select;
const gold = '#7B2D8B';

const SectionTitle = ({ children }) => (
  <div style={{
    fontSize: 10, fontWeight: 600, color: '#888', textTransform: 'uppercase',
    letterSpacing: '0.05em', borderBottom: '0.5px solid #eee',
    paddingBottom: 4, margin: '14px 0 8px',
  }}>{children}</div>
);

/* ─── Tiny photo-upload widget ────────────────────────────────────────────── */
function PhotoUpload({ label, icon, value, onChange }) {
  return (
    <div style={{ textAlign: 'center' }}>
      <Upload
        listType="picture-card"
        showUploadList={false}
        beforeUpload={file => {
          const reader = new FileReader();
          reader.onload = e => onChange(e.target.result);
          reader.readAsDataURL(file);
          return false; // prevent actual upload
        }}
        accept="image/*"
      >
        {value ? (
          <img src={value} alt={label} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 6 }} />
        ) : (
          <div style={{ fontSize: 11, color: '#888' }}>
            {icon}<br />{label}
          </div>
        )}
      </Upload>
    </div>
  );
}

export default function NewGirviTab({ onSuccess }) {
  const [form] = Form.useForm();
  const { t } = useTranslation();
  const printRef = useRef();

  // Items table
  const [items, setItems] = useState([
    { key: 1, itemDescription: '', purity: '22K', grossWeight: 0, stoneWeight: 0,
      netWeight: 0, marketValue: 0, loanValue: 0, photo: null }
  ]);

  // Customer search
  const [customers, setCustomers] = useState([]);   // fetched list
  const [custSearch, setCustSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [custLoading, setCustLoading] = useState(false);

  // ── Gold rate from Metal Rates module (same source as Settings > Metal Rates tab)
  // Rate is ONLY what admin manually enters — no internet/live API ever used.
  // Priority: Redux store (already loaded by app) → API call → warn if missing
  const storeGoldRate = useSelector(s => s.rates?.gold);
  const silverStore   = useSelector(s => s.rates?.silver);
  const [goldRateObj, setGoldRateObj]   = useState(null);  // full MetalRate object
  const [rateWarning, setRateWarning]   = useState(false); // true if no rate entered today

  // Derived: rate22K per gram (used for market value calculation)
  const goldRate22k = goldRateObj?.rate22K
    ? parseFloat(goldRateObj.rate22K)
    : storeGoldRate?.rate22K
      ? parseFloat(storeGoldRate.rate22K)
      : 0;

  // Photos (KYC)
  const [customerPhoto, setCustomerPhoto] = useState(null);
  const [aadhaarPhoto, setAadhaarPhoto]   = useState(null);
  const [panPhoto, setPanPhoto]           = useState(null);

  // Submission
  const [submitting, setSubmitting] = useState(false);
  const [createdLoan, setCreatedLoan] = useState(null); // after create → for print
  const [printTrigger, setPrintTrigger] = useState(0);

  // Fire print only after createdLoan is set in DOM
  useEffect(() => {
    if (createdLoan && printTrigger > 0) {
      const t = setTimeout(() => handlePrint(), 150);
      return () => clearTimeout(t);
    }
  }, [createdLoan, printTrigger]);

  // ── Load gold rate from Metal Rates module on mount ────────────────────────
  // This calls GET /api/rates/gold/today — same endpoint as MetalRatesTab.
  // If admin has not entered today's rate, shows a warning to enter it first.
  useEffect(() => {
    const loadRate = async () => {
      // 1. Use Redux store if already loaded (e.g. dashboard already fetched it)
      if (storeGoldRate?.rate22K) {
        setGoldRateObj(storeGoldRate);
        setRateWarning(false);
        return;
      }
      // 2. Otherwise fetch directly
      try {
        const res = await ratesApi.getGoldToday();
        if (res.data?.rate22K) {
          setGoldRateObj(res.data);
          setRateWarning(false);
        } else {
          setRateWarning(true);
        }
      } catch {
        setRateWarning(true);
      }
    };
    loadRate();
  }, [storeGoldRate]);

  // ── Customer search (debounced) ────────────────────────────────────────────
  useEffect(() => {
    const timer = setTimeout(async () => {
      setCustLoading(true);
      try {
        const res = await crmApi.searchCustomers(custSearch);
        // Backend returns Page<CrmCustomer> — extract .content array
        const list = res.data?.content ?? res.data ?? [];
        setCustomers(list);
      } catch {
        setCustomers([]);
      } finally {
        setCustLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [custSearch]);

  // ── When a customer is selected, pre-fill form ─────────────────────────────
  const handleCustomerSelect = (custId) => {
    const cust = customers.find(c => c.id === custId);
    if (!cust) return;
    setSelectedCustomer(cust);
    // Field mapping: CrmCustomer → GirviLoan
    // CrmCustomer uses: aadhaarNumber, panNumber, addressLine1, idProofFrontUrl, idProofBackUrl
    const address = [cust.addressLine1, cust.addressLine2].filter(Boolean).join(', ');
    form.setFieldsValue({
      customerName: [cust.firstName, cust.middleName, cust.lastName].filter(Boolean).join(' '),
      customerMobile: cust.mobile,
      fatherHusbandName: cust.fatherHusbandName || '',
      dateOfBirth: cust.dateOfBirth ? dayjs(cust.dateOfBirth) : undefined,
      gender: cust.gender,
      occupation: cust.occupation,
      pincode: cust.pincode,
      customerAddress: address,
      city: cust.city,
      aadhaarNo: cust.aadhaarNumber,   // CrmCustomer field is aadhaarNumber
      panNo: cust.panNumber,            // CrmCustomer field is panNumber
      secondIdType: cust.idProofType,
    });
    // Profile photo from CrmCustomer
    if (cust.photoUrl) setCustomerPhoto(cust.photoUrl);
    // Aadhaar & PAN photos stored as idProofFrontUrl / addressProofUrl in CrmCustomer
    if (cust.idProofFrontUrl) setAadhaarPhoto(cust.idProofFrontUrl);
    if (cust.idProofBackUrl) setPanPhoto(cust.idProofBackUrl);
  };

  // ── Item calculations ──────────────────────────────────────────────────────
  // Use the exact purity rate from MetalRate object (admin-entered in Metal Rates tab).
  // Fallback order: goldRateObj field → storeGoldRate field → ratio from 22K → 0
  const getRateForPurity = (purity) => {
    const src = goldRateObj || storeGoldRate;
    if (!src) return 0;
      if (purity === '24K') return parseFloat(src.rate24K || 0);
      if (purity === '23K') return parseFloat(src.rate23K || 0);
      if (purity === '22K') return parseFloat(src.rate22K || 0);
      if (purity === '20K') return parseFloat(src.rate20K || 0);
      if (purity === '18K') return parseFloat(src.rate18K || 0);
      if (purity === '15K') return parseFloat(src.rate15K || 0);
      if (purity === '14K') return parseFloat(src.rate14K || 0);
      if (purity === '10K') return parseFloat(src.rate10K || 0);
      if (purity === '9K')  return parseFloat(src.rate9K  || 0);
      
      const silverSrc = silverStore || {};
      if (purity === '999') return parseFloat(silverSrc.silverRate999PerKg || 0) / 1000;
      if (purity === '925') return parseFloat(silverSrc.silverRate925PerKg || 0) / 1000;
      if (purity === '800') return parseFloat(silverSrc.silverRate800PerKg || 0) / 1000;
      if (purity === '750') return parseFloat(silverSrc.silverRate750PerKg || 0) / 1000;
      if (purity === '700') return parseFloat(silverSrc.silverRate700PerKg || 0) / 1000;
      if (purity === '650') return parseFloat(silverSrc.silverRate650PerKg || 0) / 1000;
      
      return parseFloat(src.rate22K || 0); // default
  };

  const updateItem = (key, field, value) => {
    setItems(prev => prev.map(it => {
      if (it.key !== key) return it;
      const updated = { ...it, [field]: value };
      if (field === 'grossWeight' || field === 'stoneWeight') {
        updated.netWeight = parseFloat(((updated.grossWeight || 0) - (updated.stoneWeight || 0)).toFixed(3));
      }
      // Recalc market value using live rate & purity
      const ratePerG = getRateForPurity(updated.purity);
      if (['netWeight', 'grossWeight', 'stoneWeight', 'purity'].includes(field)) {
        updated.marketValue = Math.round((updated.netWeight || 0) * ratePerG);
        updated.loanValue = Math.round(updated.marketValue * 0.75);
      }
      return updated;
    }));
  };

  const addItem = () => {
    const newKey = Math.max(...items.map(i => i.key), 0) + 1;
    setItems(prev => [...prev, {
      key: newKey, itemDescription: '', purity: '22K',
      grossWeight: 0, stoneWeight: 0, netWeight: 0, marketValue: 0, loanValue: 0, photo: null
    }]);
  };

  const removeItem = (key) => {
    if (items.length === 1) { message.warning('At least one item required'); return; }
    setItems(prev => prev.filter(i => i.key !== key));
  };

  const totalGross = items.reduce((s, i) => s + (i.grossWeight || 0), 0).toFixed(3);
  const totalNet   = items.reduce((s, i) => s + (i.netWeight || 0), 0).toFixed(3);
  const totalMktV  = items.reduce((s, i) => s + (i.marketValue || 0), 0);
  const totalLoanV = items.reduce((s, i) => s + (i.loanValue || 0), 0);

  // ── Print handler ──────────────────────────────────────────────────────────
  // react-to-print v2.x API — content is a function returning the DOM node
  const handlePrint = useReactToPrint({
    content: () => printRef.current,
    documentTitle: createdLoan ? `Girvi-${createdLoan.loanNumber}` : 'Girvi-Receipt',
    onAfterPrint: () => {
      if (onSuccess) {
        onSuccess();
      }
    }
  });

  const handlePrintReceipt = () => {
    if (!createdLoan) { message.warning('Please create the loan first'); return; }
    handlePrint();
  };

  // ── Submit ─────────────────────────────────────────────────────────────────
  const onFinish = async (values) => {
    if (items.some(i => !i.itemDescription)) {
      message.error('Please fill item descriptions'); return;
    }
    setSubmitting(true);
    try {
      const payload = {
        ...values,
        loanDate: values.loanDate ? values.loanDate.format('YYYY-MM-DD') : dayjs().format('YYYY-MM-DD'),
        dateOfBirth: values.dateOfBirth ? values.dateOfBirth.format('YYYY-MM-DD') : undefined,
        pledgedItems: items.map(i => ({
          itemDescription: i.itemDescription,
          metalType: ['999','925','800','700'].includes(i.purity) ? 'SILVER' : 'GOLD',
          purity: i.purity,
          grossWeight: i.grossWeight,
          stoneWeight: i.stoneWeight,
          netWeight: i.netWeight,
          marketValue: i.marketValue,
          // photos stored as base64 or URL — backend can persist to GridFS/S3
          itemPhotoBase64: i.photo || null,
        })),
        totalGrossWeight: parseFloat(totalGross),
        totalNetWeight: parseFloat(totalNet),
        goldRateAtLoan: goldRate22k,          // 22K rate at time of loan (for record)
        goldRateAtLoanFull: goldRateObj || storeGoldRate,  // full rate object snapshot
        // KYC photos
        customerPhotoBase64: customerPhoto || null,
        aadhaarPhotoBase64: aadhaarPhoto || null,
        panPhotoBase64: panPhoto || null,
      };
      const res = await girviApi.createLoan(payload);
      setCreatedLoan(res.data);
      message.success(`✅ Girvi Loan ${res.data.loanNumber} created!`);
      // Trigger print via useEffect (avoids race condition with setTimeout)
      setPrintTrigger(prev => prev + 1);
      form.resetFields();
      setItems([{ key: 1, itemDescription: '', purity: '22K', grossWeight: 0, stoneWeight: 0, netWeight: 0, marketValue: 0, loanValue: 0, photo: null }]);
      setSelectedCustomer(null);
      setCustomerPhoto(null); setAadhaarPhoto(null); setPanPhoto(null);
    } catch (e) {
      message.error('Error: ' + (e.response?.data?.message || e.message));
    } finally { setSubmitting(false); }
  };

  // ── Columns for jewellery table ────────────────────────────────────────────
  const itemColumns = [
    { title: t('srNo') || '#', dataIndex: 'key', width: 36, render: (_, __, i) => i + 1 },
    {
      title: t('photo') || 'Photo', key: 'photo', width: 64,
      render: (_, rec) => (
        <Upload
          showUploadList={false}
          beforeUpload={file => {
            const reader = new FileReader();
            reader.onload = e => updateItem(rec.key, 'photo', e.target.result);
            reader.readAsDataURL(file);
            return false;
          }}
          accept="image/*"
        >
          {rec.photo
            ? <img src={rec.photo} alt="" style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 4, cursor: 'pointer' }} />
            : <Tooltip title={t('uploadPhoto') || "Upload jewellery photo"}>
                <Button size="small" icon={<CameraOutlined />} style={{ fontSize: 10 }} />
              </Tooltip>
          }
        </Upload>
      )
    },
    {
      title: t('itemDesc') || 'Item Description', dataIndex: 'itemDescription', width: 180,
      render: (v, rec) => (
        <Input size="small" value={v} placeholder={t('phExGoldNecklace') || "e.g. Gold Necklace"}
          onChange={e => updateItem(rec.key, 'itemDescription', e.target.value)} />
      )
    },
    {
      title: t('purity') || 'Purity', dataIndex: 'purity', width: 90,
      render: (v, rec) =>          <Select size="small" value={v} style={{ width: '100%' }}
            onChange={val => updateItem(rec.key, 'purity', val)}>
              <Select.OptGroup label="Gold">
                <Option value="24K">24K</Option>
                <Option value="23K">23K</Option>
                <Option value="22K">22K</Option>
                <Option value="20K">20K</Option>
                <Option value="18K">18K</Option>
                <Option value="15K">15K</Option>
                <Option value="14K">14K</Option>
                <Option value="10K">10K</Option>
                <Option value="9K">9K</Option>
              </Select.OptGroup>
            <Select.OptGroup label="Silver">
              <Option value="999">Silver 999</Option>
              <Option value="925">Silver 925</Option>
              <Option value="800">Silver 800</Option>
              <Option value="750">Silver 750</Option>
              <Option value="700">Silver 700</Option>
              <Option value="650">Silver 650</Option>
            </Select.OptGroup>
          </Select>
    },
    {
      title: t('grossWtG') || 'Gross Wt (g)', dataIndex: 'grossWeight', width: 100,
      render: (v, rec) => (
        <InputNumber size="small" min={0} precision={3} value={v} style={{ width: '100%' }}
          onChange={val => updateItem(rec.key, 'grossWeight', val || 0)} />
      )
    },
    {
      title: t('stoneWtG') || 'Stone Wt (g)', dataIndex: 'stoneWeight', width: 100,
      render: (v, rec) => (
        <InputNumber size="small" min={0} precision={3} value={v} style={{ width: '100%' }}
          onChange={val => updateItem(rec.key, 'stoneWeight', val || 0)} />
      )
    },
    {
      title: t('netGoldG') || 'Net Gold (g)', dataIndex: 'netWeight', width: 100,
      render: v => <b>{v}</b>
    },
    {
      title: () => {
        const src = goldRateObj || storeGoldRate;
        const rateDate = src?.rateDate
          ? dayjs(src.rateDate).format('DD/MM/YY')
          : '—';
        return (
          <span>
            {t('marketValue') || 'Market Value'} ₹
            <Tooltip title={
              goldRate22k > 0
                ? `22K: ₹${goldRate22k.toLocaleString('en-IN')}/g — ${t('metalRates') || 'Metal Rates'} (${rateDate})`
                : t('rateNotEntered') || "Rate not entered yet — please go to Settings > Metal Rates and enter today's rate"
            }>
              <Tag
                color={goldRate22k > 0 ? 'orange' : 'red'}
                style={{ marginLeft: 4, fontSize: 10 }}
              >
                {goldRate22k > 0 ? `₹${goldRate22k.toLocaleString('en-IN')}/g` : 'Rate ?'}
              </Tag>
            </Tooltip>
          </span>
        );
      },
      dataIndex: 'marketValue', width: 130,
      render: v => `₹${Number(v).toLocaleString('en-IN')}`
    },
    {
      title: (t('loanValue') || 'Loan Value') + ' ₹', dataIndex: 'loanValue', width: 120,
      render: v => <b style={{ color: gold }}>₹{Number(v).toLocaleString('en-IN')}</b>
    },
    {
      key: 'del', width: 36,
      render: (_, rec) => (
        <Button danger size="small" icon={<DeleteOutlined />} onClick={() => removeItem(rec.key)} />
      )
    },
  ];

  return (
    <Form form={form} layout="vertical" onFinish={onFinish} initialValues={{ interestRatePercent: 2, loanPeriodMonths: 6, interestType: 'SIMPLE', disbursementMode: 'CASH', girviType: 'GOLD' }}>
      <Alert
        message={t('rbiGuideline') || "RBI Guidelines: Girvi sathi KYC 100% mandatory — Aadhaar + Live Photo + Signature shivay loan deta yet nahi."}
        type="warning" showIcon style={{ marginBottom: 8, fontSize: 12 }}
      />

      {/* Rate missing warning */}
      {rateWarning && (
        <Alert
          type="error"
          showIcon
          icon={<ExclamationCircleOutlined />}
          message={
            <span>
              <b>{t('goldRateAlert') || "Gold Rate entered nahi!"}</b> — {t('rateNotEntered') || "Rate not entered yet — please go to Settings > Metal Rates and enter today's rate"}
            </span>
          }
          style={{ marginBottom: 8, fontSize: 12 }}
        />
      )}

      {/* ── GIRVI HEADER ──────────────────────────────────────────────── */}
      <Card size="small" style={{ marginBottom: 10 }}>
        <SectionTitle>{t('girviHeader') || "GIRVI HEADER"}</SectionTitle>
        <Row gutter={8}>
          <Col xs={24} sm={12} md={6}>
            <Form.Item label={t('girviNo') || "Girvi No"} style={{ marginBottom: 6 }}>
              <Input disabled placeholder={t('autoGirviNo') || "Auto: GRV-26-XXXX"} style={{ background: '#f5f5f5' }} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="loanDate" label={t('girviDate') || "Girvi Date"} style={{ marginBottom: 6 }}>
              <DatePicker style={{ width: '100%' }} defaultValue={dayjs()} format="DD/MM/YYYY" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="branch" label={t('branch') || "Branch"} style={{ marginBottom: 6 }}>
              <Select defaultValue="MAIN">
                <Option value="MAIN">{t('mainBranch') || "Main Branch"}</Option>
                <Option value="BRANCH1">{t('branch') + " 1"}</Option>
              </Select>
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="girviType" label={t('girviType') || "Girvi Type"} style={{ marginBottom: 6 }}>
              <Select defaultValue="REGULAR">
                <Option value="REGULAR">{t('regular') || "Regular"}</Option>
                <Option value="EMERGENCY">{t('emergency') || "Emergency"}</Option>
                <Option value="VIP">{t('vip') || "VIP"}</Option>
              </Select>
            </Form.Item>
          </Col>
        </Row>
      </Card>

      {/* ── CUSTOMER KYC ──────────────────────────────────────────────── */}
      <Card size="small" style={{ marginBottom: 10 }}>
        <SectionTitle>{t('customerKyc')}</SectionTitle>

        {/* Customer Search Dropdown */}
        <Row gutter={8} style={{ marginBottom: 8 }}>
          <Col span={24}>
            <Form.Item label={t('searchCustomer') || "🔍 Search Customer (by Name / Mobile / Aadhaar)"} style={{ marginBottom: 6 }}>
              <Select
                showSearch
                filterOption={false}
                placeholder={t('searchCustomerPlaceholder') || "Type name, mobile or Aadhaar to search..."}
                loading={custLoading}
                onSearch={setCustSearch}
                onSelect={handleCustomerSelect}
                notFoundContent={custSearch?.length >= 2 ? (t('noCustomerFound') || 'No customer found') : (t('searchHelp') || 'Type 2+ characters to search')}
                size="middle"
                suffixIcon={<SearchOutlined />}
                style={{ width: '100%' }}
                allowClear
                onClear={() => { setSelectedCustomer(null); form.resetFields(); }}
              >
                {customers.map(c => (
                  <Option key={c.id} value={c.id}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Avatar size={24} icon={<UserOutlined />} src={c.photoUrl}
                        style={{ flexShrink: 0, background: gold }} />
                      <div>
                        <div style={{ fontWeight: 600, lineHeight: 1.3 }}>
                          {[c.firstName, c.middleName, c.lastName].filter(Boolean).join(' ')}
                          {c.kycStatus === 'VERIFIED' && <Tag color="green" style={{ marginLeft: 6, fontSize: 10 }}>{t('kycVerified') || 'KYC ✓'}</Tag>}
                          {c.kycStatus !== 'VERIFIED' && <Tag color="red" style={{ marginLeft: 6, fontSize: 10 }}>{t('kycPending') || 'KYC Pending'}</Tag>}
                        </div>
                        <div style={{ fontSize: 11, color: '#888' }}>{c.mobile} • {c.city}</div>
                      </div>
                    </div>
                  </Option>
                ))}
              </Select>
            </Form.Item>
          </Col>
        </Row>

        {selectedCustomer && (
          <Alert
            message={`${t('customerLoaded') || 'Customer loaded'}: ${selectedCustomer.firstName} ${selectedCustomer.lastName} — Mobile: ${selectedCustomer.mobile}`}
            type="success" showIcon style={{ marginBottom: 8, fontSize: 12 }}
          />
        )}

        <Row gutter={8}>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="customerName" label={"* " + (t('customerName2') || "Customer Name")} rules={[{ required: true }]} style={{ marginBottom: 6 }}>
              <Input placeholder={t('fullNamePlaceholder') || "Full name as per ID"} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="customerMobile" label={"* " + (t('mobile') || "Mobile")}
              rules={[{ required: true, len: 10, pattern: /^[6-9]\d{9}$/ }]} style={{ marginBottom: 6 }}>
              <Input maxLength={10} placeholder={t('mobile10Digit') || "10-digit"} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="fatherHusbandName" label={"* " + (t('fatherHusbandName') || "Father / Husband Name")}
              rules={[{ required: true }]} style={{ marginBottom: 6 }}>
              <Input />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="dateOfBirth" label={t('dateOfBirth') || "Date of Birth"} style={{ marginBottom: 6 }}>
              <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="gender" label={"* " + (t('gender') || "Gender")} rules={[{ required: true }]} style={{ marginBottom: 6 }}>
              <Select>
                <Option value="MALE">{t('male') || "Male"}</Option>
                <Option value="FEMALE">{t('female') || "Female"}</Option>
                <Option value="OTHER">{t('other') || "Other"}</Option>
              </Select>
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="occupation" label={t('occupation') || "Occupation"} style={{ marginBottom: 6 }}>
              <Select allowClear>
                <Option value="BUSINESS">{t('business') || "Business"}</Option>
                <Option value="SERVICE">{t('service') || "Service"}</Option>
                <Option value="HOMEMAKER">{t('homemaker') || "Homemaker"}</Option>
                <Option value="FARMER">{t('farmer') || "Farmer"}</Option>
              </Select>
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="pincode" label={t('pincode') || "Pincode"} style={{ marginBottom: 6 }}>
              <Input maxLength={6} placeholder={t('pincodePlaceholder') || "6-digit"} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={16}>
            <Form.Item name="customerAddress" label={"* " + (t('address') || "Address")}
              rules={[{ required: true }]} style={{ marginBottom: 6 }}>
              <Input.TextArea rows={1} placeholder={t('addressPlaceholder') || "Complete residential address"} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="city" label={"* " + (t('city') || "City")} rules={[{ required: true }]} style={{ marginBottom: 6 }}>
              <Input />
            </Form.Item>
          </Col>
        </Row>

        <SectionTitle>{t('identityDocuments') || "IDENTITY DOCUMENTS"}</SectionTitle>
        <Row gutter={8}>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="aadhaarNo" label={"* " + (t('aadhaarNo') || "Aadhaar No")}
              rules={[{ required: true, len: 12 }]} style={{ marginBottom: 6 }}>
              <Input maxLength={12} placeholder="XXXX XXXX XXXX" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="panNo" label={t('panNo') || "PAN No"} style={{ marginBottom: 6 }}>
              <Input maxLength={10} placeholder="ABCDE1234F" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="secondIdType" label={t('secondIdType') || "Second ID Proof"} style={{ marginBottom: 6 }}>
              <Select allowClear>
                <Option value="VOTER_ID">{t('voter_id') || "Voter ID"}</Option>
                <Option value="PASSPORT">{t('passport') || "Passport"}</Option>
                <Option value="DL">{t('drivingLicence') || "Driving Licence"}</Option>
              </Select>
            </Form.Item>
          </Col>
        </Row>

        {/* ── KYC PHOTO UPLOADS ─────────────────────────────────────── */}
        <SectionTitle>{t('kycPhotos') || "KYC PHOTOS (Required for Compliance)"}</SectionTitle>
        <Row gutter={16} style={{ marginTop: 8 }}>
          <Col xs={24} sm={12} md={8} style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: '#555', marginBottom: 6 }}>
              <UserOutlined /> {t('customerLivePhoto') || "Customer Live Photo *"}
            </div>
            <PhotoUpload
              label={t('uploadPhoto') || "Upload Photo"}
              icon={<CameraOutlined style={{ fontSize: 22, color: gold }} />}
              value={customerPhoto}
              onChange={setCustomerPhoto}
            />
            {!customerPhoto && (
              <div style={{ fontSize: 10, color: '#cf1322', marginTop: 4 }}>{t('requiredRbi') || "Required (RBI)"}</div>
            )}
          </Col>
          <Col xs={24} sm={12} md={8} style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: '#555', marginBottom: 6 }}>
              <IdcardOutlined /> {t('aadhaarPhoto') || "Aadhaar Card Photo *"}
            </div>
            <PhotoUpload
              label={t('uploadAadhaar') || "Upload Aadhaar"}
              icon={<IdcardOutlined style={{ fontSize: 22, color: gold }} />}
              value={aadhaarPhoto}
              onChange={setAadhaarPhoto}
            />
            {!aadhaarPhoto && (
              <div style={{ fontSize: 10, color: '#cf1322', marginTop: 4 }}>{t('requiredRbi') || "Required (RBI)"}</div>
            )}
          </Col>
          <Col xs={24} sm={12} md={8} style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: '#555', marginBottom: 6 }}>
              <IdcardOutlined /> {t('panPhotoLabel') || "PAN Card Photo"}
            </div>
            <PhotoUpload
              label={t('uploadPan') || "Upload PAN"}
              icon={<IdcardOutlined style={{ fontSize: 22 }} />}
              value={panPhoto}
              onChange={setPanPhoto}
            />
          </Col>
        </Row>
      </Card>

      {/* ── JEWELLERY PLEDGED DETAILS ─────────────────────────────────── */}
      <Card size="small" style={{ marginBottom: 10 }}
        title={<span style={{ fontSize: 12, fontWeight: 600 }}>{t('jewelleryPledged') || "Jewellery Pledged Details"}</span>}
        extra={
          <Space>
            {goldRate22k > 0
              ? (
                <Tooltip title={t('metalRateTooltip') || "Settings > Metal Rates tab madhe manually entered rate"}>
                  <Tag color="orange" style={{ fontSize: 11 }}>
                    22K: ₹{goldRate22k.toLocaleString('en-IN')}/g
                  </Tag>
                </Tooltip>
              )
              : (
                <Tag color="red" style={{ fontSize: 11 }}>
                  ⚠ {t('rateNotEntered') || "Rate not set — go to Settings → Metal Rates"}
                </Tag>
              )
            }
            <Button size="small" icon={<PlusOutlined />} onClick={addItem}
              style={{ borderColor: gold, color: gold }}>
              + {t('addItem2') || "Add Item"}
            </Button>
          </Space>
        }
      >
        <div style={{ overflowX: 'auto' }}>
          <Table scroll={{ x: true }}
            dataSource={items} columns={itemColumns}
            rowKey="key" pagination={false} size="small"
            summary={() => (
              <Table.Summary.Row style={{ background: '#fdf3e7', fontWeight: 600 }}>
                <Table.Summary.Cell colSpan={4}>{t('total') || "Total"} ({items.length} {t('items') || "items"})</Table.Summary.Cell>
                <Table.Summary.Cell>{totalGross}g</Table.Summary.Cell>
                <Table.Summary.Cell>—</Table.Summary.Cell>
                <Table.Summary.Cell>{totalNet}g</Table.Summary.Cell>
                <Table.Summary.Cell>₹{Number(totalMktV).toLocaleString('en-IN')}</Table.Summary.Cell>
                <Table.Summary.Cell><b style={{ color: gold }}>₹{Number(totalLoanV).toLocaleString('en-IN')}</b></Table.Summary.Cell>
                <Table.Summary.Cell />
              </Table.Summary.Row>
            )}
          />
        </div>
      </Card>

      {/* ── LOAN TERMS ───────────────────────────────────────────────── */}
      <Card size="small" style={{ marginBottom: 10 }}>
        <SectionTitle>{t('loanTerms') || "LOAN TERMS"}</SectionTitle>
        <Row gutter={8}>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="loanAmount" label={"* " + (t('loanAmount') || "Loan Amount ₹")}
              rules={[
                { required: true },
                () => ({
                  validator(_, value) {
                    if (!value) return Promise.resolve();
                    if (value > totalLoanV) {
                      return Promise.reject(new Error(`Amount exceeds limit (Max: ₹${Math.round(totalLoanV).toLocaleString('en-IN')})`));
                    }
                    return Promise.resolve();
                  }
                })
              ]} style={{ marginBottom: 6 }}>
              <InputNumber min={0} max={Math.round(totalLoanV)} style={{ width: '100%' }}
                formatter={v => `₹ ${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="interestRatePercent" label={"* " + (t('interestRatePercent') || "Interest Rate % / Month")}
              rules={[{ required: true }]} style={{ marginBottom: 6 }}>
              <InputNumber min={0} max={10} precision={2} defaultValue={2} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="interestType" label={t('interestType') || "Interest Type"} style={{ marginBottom: 6 }}>
              <Select defaultValue="SIMPLE">
                <Option value="SIMPLE">{t('simpleInterest') || "Simple Interest"}</Option>
                <Option value="COMPOUND">{t('compoundInterest') || "Compound Interest"}</Option>
              </Select>
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="loanPeriodMonths" label={"* " + (t('loanPeriod') || "Loan Period (Months)")}
              rules={[{ required: true }]} style={{ marginBottom: 6 }}>
              <Select defaultValue={6}>
                <Option value={3}>3 {t('months') || "Months"}</Option>
                <Option value={6}>6 {t('months') || "Months"}</Option>
                <Option value={12}>12 {t('months') || "Months"}</Option>
              </Select>
            </Form.Item>
          </Col>
        </Row>
      </Card>

      {/* ── DISBURSEMENT & SAFE CUSTODY ──────────────────────────────── */}
      <Card size="small" style={{ marginBottom: 10 }}>
        <SectionTitle>{t('disbursement') || "DISBURSEMENT & SAFE CUSTODY"}</SectionTitle>
        <Row gutter={8}>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="disbursementMode" label={"* " + (t('disbursementMode') || "Disbursement Mode")}
              rules={[{ required: true }]} style={{ marginBottom: 6 }}>
              <Select>
                <Option value="CASH">{t('cash') || "Cash"}</Option>
                <Option value="BANK_TRANSFER">{t('bankTransfer') || "Bank Transfer"}</Option>
                <Option value="UPI">{t('upi')}</Option>
              </Select>
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="processingFee" label={t('processingFee') || "Processing Fee"} style={{ marginBottom: 6 }}>
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="lockerNo" label={t('lockerNo') || "Locker / Safe No"} style={{ marginBottom: 6 }}>
              <Input placeholder={t('safeLocation') || "Safe location"} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="packetNo" label={t('packetNo') || "Packet No"} style={{ marginBottom: 6 }}>
              <Input placeholder={t('sealedPacketNumber') || "Sealed packet number"} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="remarks" label={t('remarks') || "Remarks"} style={{ marginBottom: 6 }}>
              <Input.TextArea rows={1} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item label={t('goldRateAtLoan') || "Gold Rate at Loan (Metal Rates)"} style={{ marginBottom: 6 }}>
              <Input
                disabled
                value={
                  goldRate22k > 0
                    ? `₹${goldRate22k.toLocaleString('en-IN')}/g (22K)`
                    : (t('rateNotEntered') || 'Rate not entered — see Metal Rates tab')
                }
                style={{
                  background: '#f5f5f5',
                  color: goldRate22k > 0 ? 'inherit' : '#cf1322',
                  fontWeight: goldRate22k > 0 ? 400 : 600,
                }}
              />
            </Form.Item>
          </Col>
        </Row>
      </Card>

      {/* ── ACTIONS ──────────────────────────────────────────────────── */}
      <Space>
        <Button type="primary" htmlType="submit" loading={submitting} icon={<SaveOutlined />}
          style={{ background: gold, borderColor: gold }}>
          {t('createGirviLoan') || "Create Girvi Loan"}
        </Button>
        <Button icon={<PrinterOutlined />} onClick={handlePrintReceipt}
          disabled={!createdLoan}>
          {t('printGirviReceipt') || "Print Girvi Receipt"}
        </Button>
        <Button>{t('saveDraft') || "Save Draft"}</Button>
      </Space>

      {/* ── PRINT AREA (offscreen — react-to-print v2 needs rendered DOM, not display:none) ── */}
      <div style={{ position: 'absolute', top: '-9999px', left: '-9999px', width: '210mm', background: '#fff' }}>
        <GirviPrint ref={printRef} loan={createdLoan} type="PATTI" />
      </div>
    </Form>
  );
}
