// src/pages/settings/tabs/CompanySetupTab.jsx
import React, { useEffect, useState } from 'react';
import { Card, Form, Input, Select, Button, Row, Col, message, Spin, Alert, Upload, Collapse } from 'antd';
import { SaveOutlined, EyeOutlined, PrinterOutlined, UploadOutlined } from '@ant-design/icons';
import { settingsApi } from '../../../services/api';
import { useSelector, useDispatch } from 'react-redux';
import { updateSettings } from '../../../store/slices/settingsSlice';
import { useTranslation } from 'react-i18next';

const { Option } = Select;
const accent = '#37474F';

const SectionTitle = ({ children }) => (
  <div style={{ fontSize: 10, fontWeight: 600, color: '#888', textTransform: 'uppercase',
    letterSpacing: '0.05em', borderBottom: '0.5px solid #eee', paddingBottom: 4, margin: '14px 0 8px' }}>
    {children}
  </div>
);

const GSTIN_REGEX    = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const PAN_REGEX      = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
const MOBILE_REGEX   = /^[6-9][0-9]{9}$/;
const PINCODE_REGEX  = /^[1-9][0-9]{5}$/;
const HEX_COLOR_REGEX = /^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})$/;
const URL_REGEX      = /^(https?:\/\/)?([\w-]+\.)+[\w-]+(\/[\w\-./?%&=]*)?$/;
// Fix C3: IFSC = 4 alpha + 0 + 6 alphanumeric = 11 chars total
const IFSC_REGEX     = /^[A-Z]{4}0[A-Z0-9]{6}$/;
// Fix C4: Bank account = 9–18 digits
const BANK_ACC_REGEX = /^[0-9]{9,18}$/;

const upperCaseEvent = (e) => e.target.value.toUpperCase();

export default function CompanySetupTab() {
  const [form] = Form.useForm();
  const { t }  = useTranslation();
  const [loading, setLoading]       = useState(true);
  const [saving, setSaving]         = useState(false);
  const [incomplete, setIncomplete] = useState(false);
  const user    = useSelector((s) => s.auth.user);
  const isAdmin = user?.roles?.some(r => ['OWNER'].includes(r));
  const dispatch = useDispatch();

  const [logoUrl, setLogoUrl]           = useState('');
  const [signatureUrl, setSignatureUrl] = useState('');

  const toBase64 = (file) => new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(file);
  });

  const handleLogoUpload = async ({ file }) => {
    const rawFile = file.originFileObj || file;
    if (!rawFile || typeof rawFile.size === 'undefined') return false;
    const b64 = await toBase64(rawFile);
    setLogoUrl(b64);
    form.setFieldValue('logoUrl', b64);
    return false;
  };

  const handleSignatureUpload = async ({ file }) => {
    const rawFile = file.originFileObj || file;
    if (!rawFile || typeof rawFile.size === 'undefined') return false;
    const b64 = await toBase64(rawFile);
    setSignatureUrl(b64);
    form.setFieldValue('signatureUrl', b64);
    return false;
  };

  const checkIncomplete = (d) =>
    setIncomplete(!d.shopName || !d.gstin || !d.mobile || !d.addressLine1);

  useEffect(() => {
    settingsApi.get()
      .then(res => {
        const d = res.data;
        form.setFieldsValue({ ...d });
        if (d.logoUrl)      setLogoUrl(d.logoUrl);
        if (d.signatureUrl) setSignatureUrl(d.signatureUrl);
        checkIncomplete(d);
      })
      .catch(() => message.error(t('errSettingsLoad')))
      .finally(() => setLoading(false));
  }, []);



  const translateText = async (text, targetLang) => {
    if (!text) return '';
    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${targetLang}&dt=t&q=${encodeURIComponent(text)}`;
      const res = await fetch(url);
      const json = await res.json();
      let translated = '';
      if (json && json[0]) {
        json[0].forEach(t => { if (t[0]) translated += t[0]; });
      }
      return translated;
    } catch (err) {
      console.error('Translation failed', err);
      return text;
    }
  };


  const onSave = async (values) => {
    setSaving(true);
    try {
      const payload = { ...values };

            // Auto translate
      const translateFields = ['shopName', 'ownerName', 'tagline', 'addressLine1', 'addressLine2', 'area', 'city', 'district'];
      const isDevanagari = (str) => /[\u0900-\u097F]/.test(str);

      for (const field of translateFields) {
        if (payload[field]) {
          const isMarathi = isDevanagari(payload[field]);
          
          if (isMarathi) {
            // User typed in Marathi/Hindi
            if (!payload[`${field}Marathi`]) {
              payload[`${field}Marathi`] = payload[field];
            }
            if (!payload[`${field}Hindi`]) {
              payload[`${field}Hindi`] = payload[field];
            }
            // Translate the main field to English
            payload[field] = await translateText(payload[field], 'en');
          } else {
            // User typed in English
            if (!payload[`${field}Marathi`]) {
              payload[`${field}Marathi`] = await translateText(payload[field], 'mr');
            }
            if (!payload[`${field}Hindi`]) {
              payload[`${field}Hindi`] = await translateText(payload[field], 'hi');
            }
          }
        }
      }

      const res = await settingsApi.saveCompany(payload);

      dispatch(updateSettings(res.data)); form.setFieldsValue(res.data);
      message.success(t('saved'));
      checkIncomplete(payload);
    } catch { message.error(t('errSaveCame')); }
    finally { setSaving(false); }
  };

  const handlePreview = async () => {
    try {
      const res = await settingsApi.printPreview();
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url  = window.URL.createObjectURL(blob);
      window.open(url, '_blank');
      setTimeout(() => window.URL.revokeObjectURL(url), 10000);
    } catch { message.error('Preview failed. Check print settings.'); }
  };

  if (loading) return <Spin style={{ display: 'block', marginTop: 40 }} />;

  return (
    <Form form={form} layout="vertical" onFinish={onSave}>
      {incomplete && (
        <Alert message={t('alertCompanyIncomplete')} description={t('alertCompanyIncompleteDesc')}
          type="warning" showIcon closable onClose={() => setIncomplete(false)} style={{ marginBottom: 10 }} />
      )}

      {/* ── Firm Basic Info — Fix C1: split 7 cols into rows of 3+3+1 so each row ≤ 24 ── */}
      <Card size="small" style={{ marginBottom: 10 }}>
        <SectionTitle>{t('firmBasicInfo')}</SectionTitle>
        <Row gutter={8}>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="shopName" label={t('firmShopName')} rules={[{ required: true }]} style={{ marginBottom: 6 }}>
              <Input placeholder={t('phLegalName', 'Legal Name of Shop')} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="tradeName" label={t('tradeName')} style={{ marginBottom: 6 }}>
              <Input placeholder={t('displayNameOnBills', 'Display Name on Bills')} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="businessType" label={t('businessType')} rules={[{ required: true }]} style={{ marginBottom: 6 }}>
              <Select placeholder={t('selectType2', 'Select Type')}>
                <Option value="Proprietorship">{t('optProprietorship')}</Option>
                <Option value="Partnership">{t('optPartnership')}</Option>
                <Option value="Pvt Ltd">{t('optPvtLtd')}</Option>
                <Option value="LLP">{t('llp')}</Option>
                <Option value="HUF">{t('huf')}</Option>
              </Select>
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={8}>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="natureOfBusiness" label={t('natureOfBusiness')} style={{ marginBottom: 6 }}>
              <Select placeholder={t('select2', 'Select')}>
                <Option value="Retail">{t('optRetail')}</Option>
                <Option value="Wholesale">{t('optWholesale')}</Option>
                <Option value="Manufacturing">{t('optManufacturing')}</Option>
                <Option value="All">{t('optAll')}</Option>
              </Select>
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="ownerName" label={t('ownerPartnerNames')} style={{ marginBottom: 6 }}>
              <Input placeholder={t('phBillFooter', 'Name at bottom of bills')} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="tagline" label={t('tagline')} style={{ marginBottom: 6 }}>
              <Input placeholder={t('phSlogan', 'e.g. 100% Hallmark Jewellery')} />
            </Form.Item>
          </Col>
        </Row>
      </Card>

      {/* ── Address & Contact ── */}
      <Card size="small" style={{ marginBottom: 10 }}>
        <SectionTitle>{t('addressContact')}</SectionTitle>
        <Row gutter={8}>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="addressLine1" label={t('addressLine1')} rules={[{ required: true }]} style={{ marginBottom: 6 }}>
              <Input placeholder={t('phShopNo', 'Shop No / Building')} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="addressLine2" label={t('addressLine2')} style={{ marginBottom: 6 }}>
              <Input placeholder={t('phStreet', 'Street / Landmark')} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="area" label={t('areaLocality')} style={{ marginBottom: 6 }}>
              <Input placeholder={t('phLocality', 'Area / Locality')} />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={8}>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="city" label={t('city')} rules={[{ required: true }]} style={{ marginBottom: 6 }}>
              <Input />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="district" label={t('district')} style={{ marginBottom: 6 }}>
              <Input />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="state" label={t('stateName')} rules={[{ required: true }]} style={{ marginBottom: 6 }}>
              <Input />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="pincode" label={t('pincode')}
              rules={[{ required: true }, { pattern: PINCODE_REGEX, message: 'Valid 6-digit pincode required' }]}
              style={{ marginBottom: 6 }}>
              <Input maxLength={6} placeholder="e.g. 416001" />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={8}>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="mobile" label={t('primaryMobile')}
              rules={[{ required: true }, { pattern: MOBILE_REGEX, message: 'Valid 10-digit mobile required' }]}
              style={{ marginBottom: 6 }}>
              <Input maxLength={10} placeholder="10-digit mobile" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="alternateMobile" label={t('alternatePhone')}
              rules={[{ pattern: MOBILE_REGEX, message: 'Valid 10-digit number' }]}
              style={{ marginBottom: 6 }}>
              <Input maxLength={10} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="email" label={t('email')} rules={[{ required: true, type: 'email' }]} style={{ marginBottom: 6 }}>
              <Input />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={8}>
          <Col xs={24} sm={12}>
            <Form.Item name="website" label={t('website')}
              rules={[{ pattern: URL_REGEX, message: 'Enter a valid website URL' }]}
              style={{ marginBottom: 6 }}>
              <Input placeholder="https://www.yourshop.com" />
            </Form.Item>
          </Col>
        </Row>
        
        {/* Local Language Overrides */}
        <div style={{ marginTop: 15 }}>
          <Collapse size="small">
            <Collapse.Panel header="Local Language Details (Marathi / Hindi)" key="1">
              <div style={{ fontSize: 11, color: '#666', marginBottom: 10 }}>If left blank, the system will try to auto-translate. Fill these to ensure correct Marathi/Hindi spellings on prints.</div>
              <Row gutter={8}>
                <Col xs={24} sm={12}>
                  <Form.Item name="shopNameMarathi" label="Shop Name (Marathi)" style={{ marginBottom: 6 }}>
                    <Input placeholder="उदा. तुमचं दागिन्यांचं दुकान" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item name="shopNameHindi" label="Shop Name (Hindi)" style={{ marginBottom: 6 }}>
                    <Input placeholder="उदा. आपका आभूषण स्टोर" />
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={8}>
                <Col xs={24} sm={12}>
                  <Form.Item name="ownerNameMarathi" label="Owner Name (Marathi)" style={{ marginBottom: 6 }}>
                    <Input placeholder="उदा. मालकाचे नाव" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item name="ownerNameHindi" label="Owner Name (Hindi)" style={{ marginBottom: 6 }}>
                    <Input placeholder="उदा. मालिक का नाम" />
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={8}>
                <Col xs={24} sm={12}>
                  <Form.Item name="addressLine1Marathi" label="Address (Marathi)" style={{ marginBottom: 6 }}>
                    <Input placeholder="उदा. पत्ता" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item name="addressLine1Hindi" label="Address (Hindi)" style={{ marginBottom: 6 }}>
                    <Input placeholder="उदा. पता" />
                  </Form.Item>
                </Col>
              </Row>
            </Collapse.Panel>
          </Collapse>
        </div>
      </Card>

      {/* ── Tax & License ── */}
      <Card size="small" style={{ marginBottom: 10 }}>
        <SectionTitle>{t('taxLicenseNumbers')}</SectionTitle>
        <Row gutter={8}>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="gstin" label={t('gstNo')}
              rules={[{ pattern: GSTIN_REGEX, message: 'Invalid GSTIN (e.g. 27AABCU9603R1ZX)' }]}
              getValueFromEvent={upperCaseEvent} style={{ marginBottom: 6 }}>
              <Input maxLength={15} placeholder="27AABCU9603R1ZX"
                style={{ fontFamily: 'monospace', textTransform: 'uppercase' }} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="gstRegistrationType" label={t('gstRegType')} style={{ marginBottom: 6 }}>
              <Select>
                <Option value="Regular">{t('optRegular')}</Option>
                <Option value="Composition">{t('optComposition')}</Option>
                <Option value="SEZ">{t('sez')}</Option>
              </Select>
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="panNumber" label={t('panNo')}
              rules={[{ required: true }, { pattern: PAN_REGEX, message: 'Invalid PAN (e.g. ABCDE1234F)' }]}
              getValueFromEvent={upperCaseEvent} style={{ marginBottom: 6 }}>
              <Input maxLength={10} placeholder="ABCDE1234F"
                style={{ fontFamily: 'monospace', textTransform: 'uppercase' }} />
            </Form.Item>
          </Col>

        </Row>
      </Card>

      {/* ── Bank Account ── */}
      <Card size="small" style={{ marginBottom: 10 }}>
        <SectionTitle>{t('bankAccountDetails')}</SectionTitle>
        <Row gutter={8}>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="bankName" label={t('bankName')} rules={[{ required: true }]} style={{ marginBottom: 6 }}>
              <Input />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8}>
            {/* Fix C4: bankAccountNo now validates 9-18 digits */}
            <Form.Item name="bankAccountNo" label={t('accountNo')}
              rules={[
                { required: true },
                { pattern: BANK_ACC_REGEX, message: 'Enter valid account number (9–18 digits)' },
              ]}
              style={{ marginBottom: 6 }}>
              <Input placeholder={t('phAccountNo', 'Bank Account Number')} maxLength={18} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8}>
            {/* Fix C3: IFSC now validates proper format */}
            <Form.Item name="ifscCode" label={t('ifscCode')}
              rules={[
                { required: true },
                { pattern: IFSC_REGEX, message: 'Invalid IFSC (e.g. SBIN0001234)' },
              ]}
              getValueFromEvent={upperCaseEvent} style={{ marginBottom: 6 }}>
              <Input placeholder="e.g. SBIN0001234" maxLength={11}
                style={{ fontFamily: 'monospace', textTransform: 'uppercase' }} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="accountType" label={t('accountType')} style={{ marginBottom: 6 }}>
              <Select>
                <Option value="Current">{t('optCurrentAccount')}</Option>
                <Option value="Savings">{t('optSavingsAccount')}</Option>
                <Option value="OD">OD</Option>
                <Option value="CC">CC</Option>
              </Select>
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Form.Item name="upiId" label={t('upiId')} style={{ marginBottom: 6 }}>
              <Input placeholder="shopname@upi" />
            </Form.Item>
          </Col>

        </Row>
      </Card>

      {/* ── Branding ── */}
      <Card size="small" style={{ marginBottom: 10 }}>
         <SectionTitle>{t('branding')}</SectionTitle>
         <Row gutter={8}>
           {/* Logo Upload */}
           <Col xs={24} sm={12} md={8}>
             <Form.Item name="logoUrl" label={t('shopLogoLabel') || "Shop Logo (Bill वर दिसेल)"} style={{ marginBottom: 6 }}>
               <Upload accept="image/*" showUploadList={false} beforeUpload={() => false} onChange={handleLogoUpload}>
                 <Button icon={<UploadOutlined />} style={{ width: '100%' }}>{t('selectLogo') || "Logo निवडा"}</Button>
               </Upload>
               {logoUrl && (
                 <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
                   <img src={logoUrl} alt="logo preview" style={{ height: 40, objectFit: 'contain', border: '1px solid #eee', borderRadius: 4 }} />
                   <Button size="small" danger onClick={() => { setLogoUrl(''); form.setFieldValue('logoUrl', ''); }}>{t('remove') || "काढा"}</Button>
                 </div>
               )}
             </Form.Item>
           </Col>
           {/* Signature Upload */}
           <Col xs={24} sm={12} md={8}>
             <Form.Item name="signatureUrl" label={t('signatureLabel') || "Authorised Signature (Bill footer)"} style={{ marginBottom: 6 }}>
               <Upload accept="image/*" showUploadList={false} beforeUpload={() => false} onChange={handleSignatureUpload}>
                 <Button icon={<UploadOutlined />} style={{ width: '100%' }}>{t('selectSignature') || "Signature निवडा"}</Button>
               </Upload>
               {signatureUrl && (
                 <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
                   <img src={signatureUrl} alt="signature preview" style={{ height: 40, objectFit: 'contain', border: '1px solid #eee', borderRadius: 4 }} />
                   <Button size="small" danger onClick={() => { setSignatureUrl(''); form.setFieldValue('signatureUrl', ''); }}>{t('remove') || "काढा"}</Button>
                 </div>
               )}
             </Form.Item>
           </Col>
           <Col xs={24} sm={12} md={8}>
             <Form.Item name="logoPosition" label={t('logoPosition')} style={{ marginBottom: 6 }}>
               <Select>
                 <Option value="LEFT">{t('optLeft')}</Option>
                 <Option value="CENTER">{t('optCenter')}</Option>
                 <Option value="RIGHT">{t('optRight')}</Option>
               </Select>
             </Form.Item>
             <Form.Item name="partnerNames" label={t('partnerNames')} style={{ marginBottom: 6 }}>
               <Input placeholder={t('phCommaSep', 'Comma separated names')} />
             </Form.Item>
           </Col>
         </Row>
       </Card>

       {!isAdmin && (
         <div style={{ padding: '8px 12px', background: '#fffbe6', border: '0.5px solid #ffe58f', borderRadius: 6, marginBottom: 8, fontSize: 12, color: '#614700' }}>
           🔒 {t('onlyAdminSettingsWarning') || "फक्त Admin / Owner हे settings बदलू शकतो."}
         </div>
       )}
       <div style={{ display: 'flex', gap: 8, paddingTop: 8, borderTop: '0.5px solid #eee' }}>
         <Button type="primary" htmlType="submit" loading={saving} icon={<SaveOutlined />}
           disabled={!isAdmin}
           style={{ background: isAdmin ? accent : undefined, borderColor: isAdmin ? accent : undefined }}>
           {t('saveCompanyInfo', 'Save Company Info')}
         </Button>
         <Button icon={<EyeOutlined />} onClick={handlePreview}>{t('previewBillHeader', 'Preview Bill Header')}</Button>
         <Button icon={<PrinterOutlined />} onClick={() => window.print()}>{t('testPrint', 'Test Print')}</Button>
       </div>
    </Form>
  );
}
