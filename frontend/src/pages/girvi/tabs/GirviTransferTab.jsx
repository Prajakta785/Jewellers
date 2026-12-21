// src/pages/girvi/tabs/GirviTransferTab.jsx
// CHANGES:
// 1. Girvi No is now a DROPDOWN (searchable) showing loanNumber + customer name
// 2. Print Transfer Deed button works after transfer

import GirviPrint from '../../../components/print/GirviPrint';
import React, { useState, useEffect, useRef } from 'react';
import {
  Card, Form, Input, Select, DatePicker, Button,
  Row, Col, Table, message, Descriptions, Tag, Space, Alert,
} from 'antd';
import { SwapOutlined, PrinterOutlined, ReloadOutlined } from '@ant-design/icons';
import { girviApi, crmApi } from '../../../services/api';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { useReactToPrint } from 'react-to-print';
import { useCustomerName, useLocalizedField, useTranslateDescription } from '../../../hooks/useLocalizedField';

const { Option } = Select;
const gold = '#7B2D8B';

const SectionTitle = ({ children }) => (
  <div style={{
    fontSize: 10, fontWeight: 600, color: '#888', textTransform: 'uppercase',
    letterSpacing: '0.05em', borderBottom: '0.5px solid #eee',
    paddingBottom: 4, margin: '14px 0 8px',
  }}>{children}</div>
);

export default function GirviTransferTab() {
  const [form] = Form.useForm();
  const { t } = useTranslation();
  const printRef = useRef();
  const getCustomerName = useCustomerName();
  const lf = useLocalizedField();
  const translateDesc = useTranslateDescription();
  const [customerLookup, setCustomerLookup] = useState({});

  const [activeLoans, setActiveLoans] = useState([]);
  const [loansLoading, setLoansLoading] = useState(false);
  const [loan, setLoan] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [transferredLoan, setTransferredLoan] = useState(null);
  const [printTrigger, setPrintTrigger] = useState(0);

  // react-to-print v2 API
  const handlePrint = useReactToPrint({
    content: () => printRef.current,
    documentTitle: 'Girvi-Transfer-Receipt',
  });

  // Race-condition-free print trigger
  useEffect(() => {
    if (transferredLoan && printTrigger > 0) {
      const id = requestAnimationFrame(() => handlePrint());
      return () => cancelAnimationFrame(id);
    }
  }, [transferredLoan, printTrigger]); // eslint-disable-line

  const loadActiveLoans = async () => {
    setLoansLoading(true);
    try {
      const [all, custRes] = await Promise.all([
        girviApi.getAll(),
        crmApi.searchCustomers('', 0, 1000).catch(() => ({ data: [] }))
      ]);
      const list = (all.data || []).filter(l =>
        ['ACTIVE', 'PARTIAL'].includes(l.status)
      );
      setActiveLoans(list);

      const custs = custRes.data?.content || custRes.data || [];
      const map = {};
      custs.forEach(c => {
        if (c.mobile) map[c.mobile] = c;
        map[c.id] = c;
      });
      setCustomerLookup(map);
    } catch (e) {
      message.error('Could not load loans: ' + e.message);
    } finally { setLoansLoading(false); }
  };

  useEffect(() => { loadActiveLoans(); }, []);

  const handleLoanSelect = async (loanId) => {
    if (!loanId) { setLoan(null); return; }
    setLoading(true);
    try {
      const selected = activeLoans.find(l => l.id === loanId);
      if (!selected) return;
      if (selected.status === 'RELEASED') {
        message.warning('This Girvi is already closed.');
        setLoan(null); return;
      }
      setLoan(selected);
    } catch (e) {
      message.error('Error: ' + e.message);
    } finally { setLoading(false); }
  };

  const onFinish = async (values) => {
    if (!loan) { message.error('Please select a Girvi first'); return; }
    setSubmitting(true);
    try {
      const payload = {
        ...values,
        transferDate: values.transferDate ? values.transferDate.format('YYYY-MM-DD') : dayjs().format('YYYY-MM-DD'),
        originalGirviId: loan.id,
        originalGirviNo: loan.loanNumber,
      };
      const res = await girviApi.transferLoan(loan.id, payload);
      setTransferredLoan({ ...loan, newCustomerName: values.newCustomerName });
      message.success('✅ Girvi transferred successfully!');
      setPrintTrigger(prev => prev + 1);
      form.resetFields();
      setLoan(null);
      loadActiveLoans();
    } catch (e) {
      message.error('Error: ' + (e.response?.data?.message || e.message));
    } finally { setSubmitting(false); }
  };

  const itemColumns = [
    { title: t('itemDesc', 'Item'), dataIndex: 'itemDescription', render: v => translateDesc(v) },
    { title: t('purity', 'Purity'), dataIndex: 'purity' },
    { title: t('netGoldG', 'Net Wt'), dataIndex: 'netWeight', render: v => `${v}g` },
    {
      title: t('loanValue', 'Loan Value'), render: (_, r, i) => {
        const loanAmt = loan?.loanAmount || 0;
        const cnt = loan?.pledgedItems?.length || 1;
        return `₹${Math.round(loanAmt / cnt).toLocaleString('en-IN')}`;
      }
    },
  ];

  return (
    <Form form={form} layout="vertical" onFinish={onFinish}>
      <Alert
        message={t('alertGirviTransfer', 'Girvi Transfer: Both original and new customer must complete KYC. Interest must be cleared before transfer.')}
        type="warning" showIcon style={{ marginBottom: 12, fontSize: 12 }}
      />

      {/* ── GIRVI DROPDOWN ────────────────────────────────────────────── */}
      <Card size="small" style={{ marginBottom: 10 }}>
        <SectionTitle>{t('secTransferSearch', 'SELECT GIRVI TO TRANSFER')}</SectionTitle>
        <Row gutter={8} align="middle">
          <Col xs={24} sm={12}>
            <Form.Item label={t('originalGirviNoCustomer', 'Original Girvi No / Customer Name')} style={{ marginBottom: 0 }}>
              <Select
                showSearch
                placeholder={t('searchHelp', 'Type girvi no or customer name...')}
                loading={loansLoading}
                filterOption={(input, option) => {
                  const l = activeLoans.find(x => x.id === option.value);
                  if (!l) return false;
                  const q = input.toLowerCase();
                  return (
                    (l.loanNumber || '').toLowerCase().includes(q) ||
                    (l.customerName || '').toLowerCase().includes(q) ||
                    (l.customerMobile || '').includes(q)
                  );
                }}
                onSelect={handleLoanSelect}
                allowClear
                onClear={() => setLoan(null)}
                notFoundContent={t('noActiveLoans', 'No active loans')}
              >
                {activeLoans.map(l => {
                  const cust = customerLookup[l.customerMobile];
                  const name = cust ? getCustomerName(cust) : (lf(l, 'customerName') || l.customerName);
                  return (
                    <Option key={l.id} value={l.id}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>
                          <b style={{ color: gold }}>{l.loanNumber}</b>
                          {' — '}{name}
                        </span>
                        <span style={{ fontSize: 11, color: '#888' }}>
                          {l.customerMobile} &nbsp;
                          ₹{Number(l.outstandingAmount || 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </Option>
                  );
                })}
              </Select>
            </Form.Item>
          </Col>
          <Col xs={12} sm={4} md={2} style={{ paddingTop: 22 }}>
            <Button icon={<ReloadOutlined />} onClick={loadActiveLoans}
              loading={loansLoading} style={{ borderColor: gold, color: gold }} />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="transferDate" label={t('transferDate', 'Transfer Date')}
              rules={[{ required: true }]} style={{ marginBottom: 0 }}>
              <DatePicker style={{ width: '100%' }} defaultValue={dayjs()} format="DD/MM/YYYY" />
            </Form.Item>
          </Col>
        </Row>
      </Card>

      {loan && (
        <>
          {/* FROM — ORIGINAL CUSTOMER */}
          <Card size="small" style={{ marginBottom: 10, background: '#fff8e6', borderColor: '#f0c060' }}>
            <SectionTitle>{t('secFromOriginalCustomer', 'FROM (ORIGINAL CUSTOMER)')}</SectionTitle>
            <Descriptions size="small" column={3} bordered>
              <Descriptions.Item label={t('customer2', 'Customer')}>
                {customerLookup[loan.customerMobile] ? getCustomerName(customerLookup[loan.customerMobile]) : (lf(loan, 'customerName') || loan.customerName)}
              </Descriptions.Item>
              <Descriptions.Item label={t('mobile', 'Mobile')}>{loan.customerMobile}</Descriptions.Item>
              <Descriptions.Item label={t('girviNo', 'Girvi No')}>{loan.loanNumber}</Descriptions.Item>
              <Descriptions.Item label={t('originalLoanAmt', 'Original Loan Amt')}>
                ₹{Number(loan.loanAmount || 0).toLocaleString('en-IN')}
              </Descriptions.Item>
              <Descriptions.Item label={t('outstanding', 'Outstanding')}>
                ₹{Number(loan.outstandingAmount || 0).toLocaleString('en-IN')}
              </Descriptions.Item>
              <Descriptions.Item label={t('status', 'Status')}>
                <Tag color="blue">{loan.status === 'ACTIVE' ? t('active') : (loan.status === 'OVERDUE' ? t('overdue') : loan.status)}</Tag>
              </Descriptions.Item>
            </Descriptions>
            <Row gutter={8} style={{ marginTop: 8 }}>
              <Col xs={24} sm={12} md={8}>
                <Form.Item name="interestCleared" label={t('interestClearedQuestion', 'Interest Cleared?')}
                  rules={[{ required: true }]} style={{ marginBottom: 6 }}>
                  <Select placeholder={t('select', 'Select')}>
                    <Option value="YES">✅ {t('clearedBeforeTransfer', 'Cleared Before Transfer')}</Option>
                    <Option value="NO">❌ {t('cannotTransferPending', 'Cannot Transfer (Pending)')}</Option>
                  </Select>
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={8}>
                <Form.Item name="nocObtained" label={t('nocFromOriginalCustomer', 'NOC from Original Customer')}
                  rules={[{ required: true }]} style={{ marginBottom: 6 }}>
                  <Select placeholder={t('select', 'Select')}>
                    <Option value="YES">{t('optWrittenConsent', 'Written Consent Obtained')}</Option>
                    <Option value="UPLOADED">{t('optConsentUploaded', 'Consent Uploaded')}</Option>
                  </Select>
                </Form.Item>
              </Col>
            </Row>
          </Card>

          {/* TO — NEW CUSTOMER KYC */}
          <Card size="small" style={{ marginBottom: 10 }}>
            <SectionTitle>{t('secToNewCustomer', 'TO (NEW CUSTOMER KYC)')}</SectionTitle>
            <Row gutter={8}>
              <Col xs={24} sm={12} md={8}>
                <Form.Item name="newCustomerName" label={t('newCustomerName', 'New Customer Name')}
                  rules={[{ required: true }]} style={{ marginBottom: 6 }}>
                  <Input placeholder={t('fullNamePlaceholder', 'Full name')} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={8}>
                <Form.Item name="newCustomerMobile" label={t('mobile', 'Mobile')}
                  rules={[{ required: true, len: 10 }]} style={{ marginBottom: 6 }}>
                  <Input maxLength={10} placeholder={t('mobile10Digit', '10-digit')} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={8}>
                <Form.Item name="relationToOriginal" label={t('relationToOriginal', 'Relation to Original Customer')}
                  style={{ marginBottom: 6 }}>
                  <Select allowClear>
                    <Option value="SON">{t('son', 'Son')}</Option>
                    <Option value="DAUGHTER">{t('daughter', 'Daughter')}</Option>
                    <Option value="WIFE">{t('wife', 'Wife')}</Option>
                    <Option value="HUSBAND">{t('husband', 'Husband')}</Option>
                    <Option value="FRIEND">{t('friend', 'Friend')}</Option>
                    <Option value="OTHER">{t('other', 'Other')}</Option>
                  </Select>
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={8}>
                <Form.Item name="newAadhaarNo" label={t('newCustomerAadhaar', 'New Customer Aadhaar')}
                  rules={[{ required: true, len: 12 }]} style={{ marginBottom: 6 }}>
                  <Input maxLength={12} placeholder={t('aadhaarMandatoryPlaceholder', '12-digit MANDATORY')} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={8}>
                <Form.Item name="newCustomerAddress" label={t('newCustomerAddress', 'New Customer Address')}
                  rules={[{ required: true }]} style={{ marginBottom: 6 }}>
                  <Input.TextArea rows={1} placeholder={t('addressPlaceholder', 'Full address')} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={8}>
                <Form.Item name="newCustomerSignature" label={t('newCustomerSignature', 'New Customer Signature')}
                  rules={[{ required: true }]} style={{ marginBottom: 6 }}>
                  <Select>
                    <Option value="YES">{t('consentObtained', 'Consent Obtained')}</Option>
                    <Option value="DIGITAL">{t('digital', 'Digital')}</Option>
                  </Select>
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={8}>
                <Form.Item name="transferFee" label={t('transferFee', 'Transfer Fee')} style={{ marginBottom: 6 }}>
                  <Input type="number" placeholder={t('ifAnyPlaceholder', 'If any')} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={8}>
                <Form.Item name="approvedBy" label={t('approvedBy', 'Approved By')} style={{ marginBottom: 6 }}>
                  <Input placeholder={t('approverPlaceholder', 'Approver name')} />
                </Form.Item>
              </Col>
            </Row>
          </Card>

          {/* JEWELLERY BEING TRANSFERRED */}
          {loan.pledgedItems?.length > 0 && (
            <Card size="small" style={{ marginBottom: 10 }}>
              <SectionTitle>{t('secJewelleryTransferred', 'JEWELLERY BEING TRANSFERRED')}</SectionTitle>
              <Table scroll={{ x: true }} dataSource={loan.pledgedItems} columns={itemColumns}
                rowKey={(_, i) => i} size="small" pagination={false} />
            </Card>
          )}

          <Space>
            <Button type="primary" htmlType="submit" loading={submitting} icon={<SwapOutlined />}
              style={{ background: gold, borderColor: gold }}>
              {t('confirmTransfer', 'Confirm Transfer')}
            </Button>
            <Button icon={<PrinterOutlined />} onClick={() => transferredLoan && handlePrint()}
              disabled={!transferredLoan}>
              {t('printTransferDeed', 'Print Transfer Deed')}
            </Button>
            <Button>{t('newGirviReceipt', 'New Girvi Receipt')}</Button>
          </Space>
        </>
      )}

      {/* HIDDEN PRINT */}
      <div style={{ position: 'absolute', top: '-9999px', left: '-9999px', width: '210mm', background: '#fff' }}>
        <GirviPrint ref={printRef} loan={transferredLoan} type="TRANSFER" />
      </div>
    </Form>
  );
}
