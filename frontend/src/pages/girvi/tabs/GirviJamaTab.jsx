// src/pages/girvi/tabs/GirviJamaTab.jsx
import GirviPrint from '../../../components/print/GirviPrint';
import React, { useState, useRef, useEffect } from 'react';
import {
  Card, Form, Input, InputNumber, Select, DatePicker, Button,
  Row, Col, Table, message, Descriptions, Tag, Space, Divider, Alert,
} from 'antd';
import { SearchOutlined, SaveOutlined, PrinterOutlined } from '@ant-design/icons';
import { girviApi, ratesApi } from '../../../services/api';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { useReactToPrint } from 'react-to-print';
import { useSelector } from 'react-redux';

const { Option } = Select;
const gold = '#7B2D8B';

const SectionTitle = ({ children }) => (
  <div style={{
    fontSize: 10, fontWeight: 600, color: '#888', textTransform: 'uppercase',
    letterSpacing: '0.05em', borderBottom: '0.5px solid #eee',
    paddingBottom: 4, margin: '14px 0 8px',
  }}>{children}</div>
);

const STATUS_COLOR = { ACTIVE: 'blue', PAID: 'green', PARTIAL: 'orange', OVERDUE: 'red', RELEASED: 'default' };

export default function GirviJamaTab({ initialSearchNo }) {
  const [form] = Form.useForm();
  const { t } = useTranslation();
  const printRef = useRef();
  const [searchNo, setSearchNo] = useState(initialSearchNo || '');
  const [loan, setLoan] = useState(null);
  const [interest, setInterest] = useState(null);
  const [searching, setSearching] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [jamaType, setJamaType] = useState('INTEREST_PAYMENT');
  const [savedPayment, setSavedPayment] = useState(null); // for print
  const [printTrigger, setPrintTrigger] = useState(0);

  const storeGoldRate = useSelector(s => s.rates?.gold);
  const silverStore   = useSelector(s => s.rates?.silver);
  const [goldRateObj, setGoldRateObj]   = useState(null);
  const [silverRateObj, setSilverRateObj] = useState(null);

  useEffect(() => {
    if (storeGoldRate?.rate22K || storeGoldRate?.rate22k) setGoldRateObj(storeGoldRate);
    else ratesApi.getGoldToday().then(res => setGoldRateObj(res.data)).catch(console.warn);

    if (silverStore) setSilverRateObj(silverStore);
    else ratesApi.getSilverToday().then(res => setSilverRateObj(res.data)).catch(console.warn);
  }, [storeGoldRate, silverStore]);

  // react-to-print v2.x API
  const handlePrint = useReactToPrint({
    content: () => printRef.current,
    documentTitle: savedPayment ? `Jama-${savedPayment.loanNumber}` : 'Jama-Receipt',
  });

  // Fire print only after savedPayment is in DOM
  useEffect(() => {
    if ((savedPayment || loan) && printTrigger > 0) {
      const t = setTimeout(() => handlePrint(), 150);
      return () => clearTimeout(t);
    }
  }, [savedPayment, printTrigger]);

  useEffect(() => {
    if (initialSearchNo) {
      searchLoan(initialSearchNo);
    }
  }, [initialSearchNo]);

  const searchLoan = async (searchStr) => {
    const s = searchStr || searchNo;
    if (!s) { message.warning(t('warnGirviNoEnter')); return; }
    setSearching(true);
    try {
      const [loanRes, intRes] = await Promise.all([
        girviApi.getByLoanNumber(s.toUpperCase()),
        girviApi.calculateInterest(s.toUpperCase()),
      ]);
      setLoan(loanRes.data);
      setInterest(intRes.data);
      form.setFieldsValue({ interestAmount: Math.round(intRes.data.totalInterest || 0) });
    } catch {
      message.error(t('girviNotFound') + searchNo);
      setLoan(null); setInterest(null);
    } finally { setSearching(false); }
  };

  const onFinish = async (values) => {
    if (!loan) { message.error(t('errSearchFirst')); return; }
    setSubmitting(true);
    try {
      const payload = {
        paymentDate: values.paymentDate ? values.paymentDate.format('YYYY-MM-DD') : dayjs().format('YYYY-MM-DD'),
        interestPaid: jamaType === 'INTEREST_PAYMENT' ? values.interestAmount : 0,
        principalPaid: jamaType === 'TOPUP' ? 0 : (values.principalAmount || 0),
        lateFee: values.lateFee || 0,
        totalPaid: (values.interestAmount || 0) + (values.principalAmount || 0) + (values.lateFee || 0),
        paymentMode: values.paymentMode,
        jamaType: jamaType,
        additionalLoanAmount: jamaType === 'TOPUP' ? values.additionalAmount : 0,
        remarks: values.remarks,
      };
      const res = await girviApi.recordJama(loan.id, payload);
      const updatedLoan = res.data;
      setSavedPayment({ ...updatedLoan, paymentAmount: payload.totalPaid });
      message.success(t('saved'));
      // Trigger print via useEffect
      setPrintTrigger(prev => prev + 1);
      form.resetFields();
      setLoan(null); setInterest(null); setSearchNo('');
    } catch (e) {
      message.error(t('errorColon') + (e.response?.data?.message || e.message));
    } finally { setSubmitting(false); }
  };

  const jamaHistoryColumns = [
    { title: t('date'), dataIndex: 'paymentDate', render: v => v ? dayjs(v).format('DD/MM/YY') : '—' },
    { title: t('jamaType'), dataIndex: 'jamaType', render: v => v || 'Payment' },
    { title: t('interestRs'), dataIndex: 'interestPaid', render: v => `₹${Number(v || 0).toLocaleString('en-IN')}` },
    { title: t('principalRs'), dataIndex: 'principalPaid', render: v => `₹${Number(v || 0).toLocaleString('en-IN')}` },
    { title: t('totalRs'), dataIndex: 'totalPaid', render: v => <b>₹{Number(v || 0).toLocaleString('en-IN')}</b> },
    { title: t('mode'), dataIndex: 'paymentMode' },
    { title: t('receipt'), dataIndex: 'receiptNumber' },
  ];

  return (
    <Form form={form} layout="vertical" onFinish={onFinish} initialValues={{ paymentDate: dayjs(), paymentMode: 'CASH' }}>

      {/* SEARCH */}
      <Card size="small" style={{ marginBottom: 10 }}>
        <SectionTitle>{t('secJamaSearch')}</SectionTitle>
        <Row gutter={8} align="middle">
          <Col xs={24} sm={12} md={6}>
            <Form.Item label={t('jamaType')} style={{ marginBottom: 0 }}>
              <Select value={jamaType} onChange={setJamaType}>
                <Option value="INTEREST_PAYMENT">{t('secInterestJama')}</Option>
                <Option value="PARTIAL_PAYMENT">{t('optPartialPayment')}</Option>
                <Option value="TOPUP">{t('optTopUp')}</Option>
              </Select>
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Form.Item label={t('girviNoSearch')} style={{ marginBottom: 0 }}>
              <Input value={searchNo} onChange={e => setSearchNo(e.target.value)}
                placeholder="GRV-26-XXXX" onPressEnter={searchLoan} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={8} md={4} style={{ paddingTop: 22 }}>
            <Button icon={<SearchOutlined />} onClick={searchLoan} loading={searching}
              style={{ borderColor: gold, color: gold }}>
              Search
            </Button>
          </Col>
        </Row>
      </Card>

      {/* LOAN DETAILS */}
      {loan && (
        <>
          <Card size="small" style={{ marginBottom: 10, background: '#fdf3e7', borderColor: '#f0c060' }}>
            <SectionTitle>{t('secExistingLoan')}</SectionTitle>
            <Descriptions size="small" column={3} bordered>
              <Descriptions.Item label={t('customer2')}>{loan.customerName}</Descriptions.Item>
              <Descriptions.Item label={t('mobile')}>{loan.customerMobile}</Descriptions.Item>
              <Descriptions.Item label={t('status')}>
                <Tag color={STATUS_COLOR[loan.status]}>{loan.status}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label={t('originalLoan')}>₹{Number(loan.loanAmount || 0).toLocaleString('en-IN')}</Descriptions.Item>
              <Descriptions.Item label={t('rate')}>{loan.interestRatePercent}% / Month</Descriptions.Item>
              <Descriptions.Item label={t('loanDate2')}>{loan.loanDate ? dayjs(loan.loanDate).format('DD/MM/YYYY') : '—'}</Descriptions.Item>
              {interest && (
                <>
                  <Descriptions.Item label={t('daysElapsed')}>{interest.daysElapsed} days</Descriptions.Item>
                  <Descriptions.Item label={t('interestAccrued')}>
                    <b style={{ color: '#cf1322' }}>₹{Number(interest.totalInterest || 0).toLocaleString('en-IN')}</b>
                  </Descriptions.Item>
                  <Descriptions.Item label={t('totalOutstanding')}>
                    <b style={{ color: gold }}>₹{Number(interest.totalDue || 0).toLocaleString('en-IN')}</b>
                  </Descriptions.Item>
                </>
              )}
            </Descriptions>
          </Card>

          {/* INTEREST PAYMENT FORM */}
          {(jamaType === 'INTEREST_PAYMENT' || jamaType === 'PARTIAL_PAYMENT') && (
            <Card size="small" style={{ marginBottom: 10 }}>
              <SectionTitle>{t('secInterestJama')}</SectionTitle>
              <Row gutter={8}>
                <Col xs={24} sm={12} md={6}>
                  <Form.Item name="paymentDate" label={t('jamaDate')} rules={[{ required: true }]} style={{ marginBottom: 6 }}>
                    <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                  <Form.Item name="interestAmount" label={t('interestAmtPaying')} rules={[{ required: jamaType === 'INTEREST_PAYMENT' }]} style={{ marginBottom: 6 }}>
                    <InputNumber min={0} max={interest ? Math.ceil(interest.totalInterest || 0) : undefined} style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
                {jamaType === 'PARTIAL_PAYMENT' && (
                  <Col xs={24} sm={12} md={6}>
                    <Form.Item name="principalAmount" label={t('principalAmt')} rules={[{ validator: (_, value) => { if (jamaType === 'PARTIAL_PAYMENT' && value >= loan?.loanAmount) return Promise.reject(new Error('पूर्ण कर्ज फेडायचे असल्यास कृपया डॅशबोर्डवरील Release बटण वापरा. Partial Payment मूळ कर्जापेक्षा कमी असावे.')); return Promise.resolve(); } }]} style={{ marginBottom: 6 }}>
                      <InputNumber min={0} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                )}
                <Col xs={24} sm={12} md={6}>
                  <Form.Item name="lateFee" label={t('lateFee', 'Penalty / Dand')} style={{ marginBottom: 6 }}>
                    <InputNumber min={0} style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                  <Form.Item name="paymentMode" label={t('paymentMode')} rules={[{ required: true }]} style={{ marginBottom: 6 }}>
                    <Select>
                      <Option value="CASH">{t('cash')}</Option>
                      <Option value="UPI">{t('upi')}</Option>
                      <Option value="CARD">{t('card')}</Option>
                      <Option value="CHEQUE">{t('optCheque')}</Option>
                    </Select>
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={8}>
                <Col xs={24} sm={16}>
                  <Form.Item name="remarks" label={t('remarks')} style={{ marginBottom: 6 }}>
                    <Input />
                  </Form.Item>
                </Col>
              </Row>
            </Card>
          )}

          {/* TOP-UP FORM */}
          {jamaType === 'TOPUP' && (() => {
            const items = loan.pledgedItems || loan.items || [];
            
            const getRateForPurity = (purity) => {
              const src = goldRateObj || {};
              if (purity === '24K') return parseFloat(src.rate24K || src.rate24k || 0);
              if (purity === '22K') return parseFloat(src.rate22K || src.rate22k || 0);
              if (purity === '20K') return parseFloat(src.rate20K || src.rate20k || 0);
              if (purity === '18K') return parseFloat(src.rate18K || src.rate18k || 0);
              if (purity === '14K') return parseFloat(src.rate14K || src.rate14k || 0);
              if (purity === '10K') return parseFloat(src.rate10K || src.rate10k || 0);
              if (purity === '9K')  return parseFloat(src.rate9K  || src.rate9k  || 0);
              
              const silverSrc = silverRateObj || {};
              if (purity === '999') return parseFloat(silverSrc.silverRate999PerKg || 0) / 1000;
              if (purity === '925') return parseFloat(silverSrc.silverRate925PerKg || 0) / 1000;
              if (purity === '800') return parseFloat(silverSrc.silverRate800PerKg || 0) / 1000;
              if (purity === '700') return parseFloat(silverSrc.silverRate700PerKg || 0) / 1000;
              
              return parseFloat(src.rate22K || src.rate22k || 0); // default
            };

            const currentValuation = items.reduce((sum, i) => {
              const rate = getRateForPurity(i.purity || '22K');
              return sum + (Number(i.netWeight) || 0) * rate;
            }, 0);
            
            const maxAllowableLoan = currentValuation * 0.70; // 70% LTV
            const totalOutstanding = (interest?.totalDue || 0);
            const eligibleTopUp = Math.max(maxAllowableLoan - totalOutstanding, 0);

            return (
              <Card size="small" style={{ marginBottom: 10 }}>
                <SectionTitle>{t('secTopUp')}</SectionTitle>
                
                <div style={{ background: '#f6ffed', border: '1px solid #b7eb8f', padding: '10px 16px', borderRadius: 6, marginBottom: 12 }}>
                  <Row gutter={16}>
                    <Col xs={24} sm={12} md={6}>
                      <div style={{ fontSize: 11, color: '#555' }}>Items Pledged</div>
                      <div style={{ fontWeight: 600 }}>{items.length} {t('items')}</div>
                    </Col>
                    <Col xs={24} sm={12} md={6}>
                      <div style={{ fontSize: 11, color: '#555' }}>Total LTV Applied</div>
                      <div style={{ fontWeight: 600 }}>70%</div>
                    </Col>
                    <Col xs={24} sm={12} md={6}>
                      <div style={{ fontSize: 11, color: '#555' }}>Current Valuation (Exact)</div>
                      <div style={{ fontWeight: 600 }}>{currentValuation > 0 ? `₹${Math.round(currentValuation).toLocaleString('en-IN')}` : '—'}</div>
                    </Col>
                    <Col xs={24} sm={12} md={6}>
                      <div style={{ fontSize: 11, color: '#555' }}>Eligible Top-Up (70%)</div>
                      <div style={{ fontWeight: 700, fontSize: 15, color: eligibleTopUp > 0 ? '#237804' : '#cf1322' }}>
                        {currentValuation > 0 ? (eligibleTopUp > 0 ? `₹${Math.round(eligibleTopUp).toLocaleString('en-IN')}` : '₹0 (Not Eligible)') : 'Rate Missing'}
                      </div>
                    </Col>
                  </Row>
                </div>

                <Row gutter={8}>
                <Col xs={24} sm={12} md={6}>
                  <Form.Item name="paymentDate" label={t('topUpDate')} rules={[{ required: true }]} style={{ marginBottom: 6 }}>
                    <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                  <Form.Item name="additionalAmount" label={t('additionalLoanAmt')}
                    rules={[
                      { required: true },
                      () => ({
                        validator(_, value) {
                          if (!value) return Promise.resolve();
                          if (value > eligibleTopUp) {
                            return Promise.reject(new Error(`Amount exceeds 70% limit (Max: ₹${Math.round(eligibleTopUp).toLocaleString('en-IN')})`));
                          }
                          return Promise.resolve();
                        }
                      })
                    ]} style={{ marginBottom: 6 }}>
                    <InputNumber min={0} style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                  <Form.Item name="paymentMode" label={t('disbursementMode')} rules={[{ required: true }]} style={{ marginBottom: 6 }}>
                    <Select>
                      <Option value="CASH">{t('cash')}</Option>
                      <Option value="UPI">{t('upi')}</Option>
                      <Option value="BANK_TRANSFER">{t('optBankTransfer')}</Option>
                    </Select>
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                  <Form.Item name="remarks" label={t('remarks')} style={{ marginBottom: 6 }}>
                    <Input />
                  </Form.Item>
                </Col>
              </Row>
              </Card>
            );
          })()}

          {/* JAMA HISTORY */}
          {loan.payments?.length > 0 && (
            <Card size="small" style={{ marginBottom: 10 }}>
              <SectionTitle>{t('jamaHistory')}</SectionTitle>
              <Table scroll={{ x: true }} dataSource={loan.payments} columns={jamaHistoryColumns}
                rowKey="paymentId" size="small" pagination={false} />
            </Card>
          )}

          <Space>
            <Button type="primary" htmlType="submit" loading={submitting} icon={<SaveOutlined />}
              style={{ background: gold, borderColor: gold }}>
              Save Jama
            </Button>
            <Button icon={<PrinterOutlined />}
              onClick={() => { if (savedPayment || loan) handlePrint(); else message.warning('Save Jama first to print receipt'); }}
              disabled={!savedPayment && !loan}>
              {t('printJamaReceipt')}
            </Button>
            <Button>{t('updatedGirviStatement')}</Button>
          </Space>

          {/* Print area — offscreen, not display:none (react-to-print v2 needs rendered DOM) */}
          <div style={{ position: 'absolute', top: '-9999px', left: '-9999px', width: '210mm', background: '#fff' }}>
            <GirviPrint ref={printRef} loan={savedPayment || loan} type="JAMA" />
          </div>
        </>
      )}
    </Form>
  );
}
