// src/pages/crm/tabs/LedgerTab.jsx
import React, { useState, useEffect } from 'react';
import {
  Card, Table, Button, Row, Col, Input, DatePicker, Select,
  Tag, message, Statistic, Descriptions, Alert, Space, Typography, Empty,
} from 'antd';
import { SearchOutlined, FileTextOutlined, PrinterOutlined } from '@ant-design/icons';
import { crmApi } from '../../../services/api';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';

const { RangePicker } = DatePicker;
const { Option } = Select;
const { Text } = Typography;
const gold = '#B8860B';

export default function LedgerTab() {
  const { t } = useTranslation();
  const [searchQ,   setSearchQ]   = useState('');
  const [customers, setCustomers] = useState([]);
  const [selected,  setSelected]  = useState(null);
  const [ledger,    setLedger]    = useState(null);
  const [loading,   setLoading]   = useState(false);
  const [searching, setSearching] = useState(false);
  const [dateRange, setDateRange] = useState(null);
  const [showType,  setShowType]  = useState('ALL');

  const fetchCustomers = async (q = '') => {
    setSearching(true);
    try {
      const res = await crmApi.searchCustomers({ q, page: 0, size: 500 });
      setCustomers(res.data.content || res.data || []);
    } catch { }
    finally { setSearching(false); }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  const loadLedger = async (custId) => {
    setLoading(true);
    setLedger(null);
    try {
      const params = {};
      if (dateRange?.[0]) params.from = dateRange[0].format('YYYY-MM-DD');
      if (dateRange?.[1]) params.to   = dateRange[1].format('YYYY-MM-DD');
      const res = await crmApi.getLedger(custId, params);
      setLedger(res.data);
    } catch (e) { message.error(e.response?.data?.message || 'Failed to load ledger'); }
    finally { setLoading(false); }
  };

  const handleSelect = (val) => {
    const c = customers.find(x => x.id === val);
    setSelected(c);
    if (c) {
      setSearchQ([c.firstName, c.middleName, c.lastName].filter(Boolean).join(' ').trim());
      loadLedger(c.id);
    }
  };

  // Filter entries by type
  const filteredEntries = ledger?.entries?.filter(e => {
    if (showType === 'ALL') return true;
    if (showType === 'SALES')    return e.type === 'Sale';
    if (showType === 'PAYMENTS') return e.type === 'Payment';
    if (showType === 'RETURNS')  return e.type === 'Return';
    return true;
  }) || [];

  const columns = [
    { title: t('date'),       dataIndex: 'date',        key: 'date', width: 105 },
    { title: t('type'),       dataIndex: 'type',        key: 'type', width: 90,
      render: v => {
        const color = v === 'Sale' ? 'blue' : v === 'Payment' ? 'green' : v === 'Return' ? 'orange' : 'default';
        return <Tag color={color}>{t(v) || v}</Tag>;
      },
    },
    { title: t('reference'),  dataIndex: 'reference',   key: 'ref',  width: 120 },
    { title: t('description'),dataIndex: 'description', key: 'desc' },
    { title: t('debitRs'),    dataIndex: 'debit',       key: 'dr',   width: 110,
      render: v => v ? <Text type="danger">₹{Number(v).toLocaleString('en-IN')}</Text> : <Text type="secondary">—</Text>,
    },
    { title: t('creditRs'),   dataIndex: 'credit',      key: 'cr',   width: 110,
      render: v => v ? <Text type="success">₹{Number(v).toLocaleString('en-IN')}</Text> : <Text type="secondary">—</Text>,
    },
    { title: t('balanceRs'),  dataIndex: 'balance',     key: 'bal',  width: 120,
      render: v => {
        const n = Number(v);
        const color = n > 0 ? '#ff4d4f' : n < 0 ? '#52c41a' : '#888';
        return (
          <Text style={{ color, fontWeight: 600 }}>
            ₹{Math.abs(n).toLocaleString('en-IN')} {n > 0 ? (t('dr') || 'Dr') : n < 0 ? (t('cr') || 'Cr') : ''}
          </Text>
        );
      },
    },
  ];

  return (
    <div>
      {/* Search */}
      <Card size="small" style={{ borderRadius: 8, marginBottom: 10 }}>
        <Row gutter={8} align="middle">
          <Col flex="auto">
            <Select
              showSearch
              allowClear
              placeholder={t('phSearchCustomer') || "Search Customer by Name or Mobile"}
              loading={searching}
              onSearch={fetchCustomers}
              onChange={handleSelect}
              filterOption={false}
              style={{ width: '100%' }}
              value={selected ? selected.id : undefined}
            >
              {customers.map(c => (
                <Option key={c.id} value={c.id} label={
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>{[c.firstName, c.middleName, c.lastName].filter(Boolean).join(' ')}</span>
                    <span style={{ color: '#888' }}>{c.mobile}</span>
                  </div>
                }>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>{[c.firstName, c.middleName, c.lastName].filter(Boolean).join(' ')}</span>
                    <span style={{ color: '#888', fontSize: 12 }}>{c.mobile}</span>
                  </div>
                </Option>
              ))}
            </Select>
          </Col>
          <Col>
            <RangePicker size="small" format="DD/MM/YYYY"
              onChange={v => { setDateRange(v); if (selected) loadLedger(selected.id); }}
              placeholder={[t('from') || 'From', t('to') || 'To']} />
          </Col>
          <Col>
            <Select value={showType} onChange={setShowType} size="small" style={{ width: 130 }}>
              <Option value="ALL">{t('optAllTransactions')}</Option>
              <Option value="SALES">{t('optSalesOnly')}</Option>
              <Option value="PAYMENTS">{t('optPaymentsOnly')}</Option>
              <Option value="RETURNS">{t('optReturnsOnly')}</Option>
            </Select>
          </Col>
        </Row>
      </Card>

      {/* Ledger */}
      {ledger ? (
        <>
          {/* Customer Info */}
          <Card size="small" style={{ borderRadius: 8, marginBottom: 10,
            borderLeft: `4px solid ${gold}` }}>
            <Row gutter={16} align="middle">
              <Col>
                <div style={{ fontWeight: 600, fontSize: 15 }}>
                  {[ledger.customer?.firstName, ledger.customer?.middleName, ledger.customer?.lastName].filter(Boolean).join(' ')}
                </div>
                <div style={{ color: '#888', fontSize: 12 }}>
                  {ledger.customer?.mobile} · {ledger.customer?.city}
                </div>
              </Col>
              <Col flex="auto" />
              <Col>
                <Row gutter={24}>
                  <Col>
                    <Statistic title={t('totalPurchased')} prefix="₹"
                      value={Number(ledger.totalPurchased || 0).toLocaleString('en-IN')}
                      valueStyle={{ color: '#ff4d4f', fontSize: 16 }} />
                  </Col>
                  <Col>
                    <Statistic title={t('totalPaid3')} prefix="₹"
                      value={Number(ledger.totalPaid || 0).toLocaleString('en-IN')}
                      valueStyle={{ color: '#52c41a', fontSize: 16 }} />
                  </Col>
                  <Col>
                    <Statistic title={t('outstandingStat')} prefix="₹"
                      value={Number(ledger.outstanding || 0).toLocaleString('en-IN')}
                      valueStyle={{ color: Number(ledger.outstanding) > 0 ? '#ff4d4f' : '#52c41a', fontSize: 16 }} />
                  </Col>
                  {Number(ledger.advanceBalance) > 0 && (
                    <Col>
                      <Statistic title={t('advanceCredit')} prefix="₹"
                        value={Number(ledger.advanceBalance).toLocaleString('en-IN')}
                        valueStyle={{ color: '#1890ff', fontSize: 16 }} />
                    </Col>
                  )}
                </Row>
              </Col>
              <Col>
                <Space direction="vertical" size={4}>
                  <Button size="small" icon={<FileTextOutlined />}
                    onClick={() => window.print()}>{t('generatePdf')}</Button>
                  <Button size="small" icon={<PrinterOutlined />}
                    onClick={() => window.print()}>{t('print')}</Button>
                </Space>
              </Col>
            </Row>
          </Card>

          {Number(ledger.outstanding) > 0 && (
            <Alert
              message={`${t('outstandingBalance') || 'Outstanding Balance'}: ₹${Number(ledger.outstanding).toLocaleString('en-IN')} — ${t('pleaseCollectPayment') || 'please collect payment'}`}
              type="warning" showIcon style={{ marginBottom: 10, borderRadius: 8 }} />
          )}

          <Card size="small" style={{ borderRadius: 8 }}>
            <Table scroll={{ x: true }} dataSource={filteredEntries} columns={columns}
              rowKey={(r, i) => `${r.reference}-${i}`}
              loading={loading} size="small" pagination={{ pageSize: 20 }}
              summary={pageData => {
                const totalDr = pageData.reduce((s, r) => s + Number(r.debit || 0), 0);
                const totalCr = pageData.reduce((s, r) => s + Number(r.credit || 0), 0);
                return (
                  <Table.Summary.Row>
                    <Table.Summary.Cell colSpan={4} index={0}>
                      <Text strong>{t('secPageTotal')}</Text>
                    </Table.Summary.Cell>
                    <Table.Summary.Cell index={4}>
                      <Text type="danger" strong>₹{totalDr.toLocaleString('en-IN')}</Text>
                    </Table.Summary.Cell>
                    <Table.Summary.Cell index={5}>
                      <Text type="success" strong>₹{totalCr.toLocaleString('en-IN')}</Text>
                    </Table.Summary.Cell>
                    <Table.Summary.Cell index={6} />
                  </Table.Summary.Row>
                );
              }}
            />
          </Card>
        </>
      ) : (
        !loading && <Card style={{ borderRadius: 8, textAlign: 'center' }}>
          <Empty description={t('emptySelectCustomerLedger')} />
        </Card>
      )}
    </div>
  );
}
