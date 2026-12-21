import React, { useEffect, useState } from 'react';
import {
  Card, Table, Button, Modal, Form, Input, InputNumber,
  Select, Tag, message, Row, Col, DatePicker, Spin, Space, Popconfirm
} from 'antd';
import { PlusOutlined, ClockCircleOutlined, FileDoneOutlined, PrinterOutlined, CloseCircleOutlined, MinusCircleOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLocalizedField } from '../../hooks/useLocalizedField';
import { formatNumber, formatCurrency } from '../../utils/format';
import { useReactToPrint } from 'react-to-print';
import OrderPrint from '../../components/print/OrderPrint';
import { useRef } from 'react';
import { useSelector } from 'react-redux';
import { ordersApi, crmApi, inventoryApi } from '../../services/api';
import dayjs from 'dayjs';

const { Option } = Select;
const accent = '#37474F';

const STATUS_COLOR = {
  PENDING: 'orange', IN_PROGRESS: 'blue', READY: 'green',
  DELIVERED: 'default', CANCELLED: 'red'
};

export default function OrdersPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language || 'en';
  const { getItemName, getCustomerName } = useLocalizedField();
  const printRef = useRef();
  const [printData, setPrintData] = React.useState(null);
  const [printTrigger, setPrintTrigger] = React.useState(0);

  const handlePrint = useReactToPrint({
    content: () => printRef.current,
    documentTitle: printData ? `${printData.id}-Print` : 'Document',
  });

  React.useEffect(() => {
    if (printData && printTrigger > 0) {
      const t = setTimeout(() => handlePrint(), 150);
      return () => clearTimeout(t);
    }
  }, [printData, printTrigger]);

  const triggerPrint = (data) => {
    setPrintData(data);
    setPrintTrigger(prev => prev + 1);
  };
  const [orders,  setOrders]  = useState([]);
  const [loading, setLoading] = useState(false);
  const [modal,   setModal]   = useState(false);
  const [saving,  setSaving]  = useState(false);
  const [customers, setCustomers] = useState([]);
  const [custLoading, setCustLoading] = useState(false);
  const [form] = Form.useForm();
  const [convertForm] = Form.useForm();
  const [convertModal, setConvertModal] = useState(null);
  const [converting, setConverting] = useState(false);
  const navigate = useNavigate();
  const ratesObj = useSelector(s => s.rates) || {};
  const settingsObj = useSelector(s => s.settings?.data) || {};
  
  const getMetalRate = (metal, purity) => {
    if (metal === 'SILVER' || purity?.includes('Silver') || purity?.includes('SILVER')) {
      return ratesObj.silver?.silverRatePerGram ? Number(ratesObj.silver.silverRatePerGram) : (ratesObj.silver?.rate1KG / 1000 || 90);
    }
    if (purity === '24K') return ratesObj.gold?.rate24K || 7500;
    if (purity === '23K') return ratesObj.gold?.rate23K || 7200;
    if (purity === '22K') return ratesObj.gold?.rate22K || 7000;
    if (purity === '20K') return ratesObj.gold?.rate20K || 6500;
    if (purity === '18K') return ratesObj.gold?.rate18K || 5800;
    if (purity === '15K') return ratesObj.gold?.rate15K || 5000;
    if (purity === '14K') return ratesObj.gold?.rate14K || 4600;
    if (purity === '10K') return ratesObj.gold?.rate10K || 3500;
    if (purity === '9K')  return ratesObj.gold?.rate9K  || 3000;
    return ratesObj.gold?.rate22K || 7000;
  };

  const formItems = Form.useWatch('items', form) || [];
  
  const liveTotals = React.useMemo(() => {
    let subtotal = 0;
    formItems.forEach(it => {
      if (!it) return;
      const total = Number(it.estimatedTotal) || 0;
      subtotal += total;
    });
    const gst = subtotal * 0.03;
    const grandTotal = subtotal + gst;
    return { subtotal, gst, grandTotal };
  }, [formItems]);

  const calculateItemTotal = (index) => {
    const items = form.getFieldValue('items') || [];
    const it = items[index];
    if (!it) return;
    const approx = Number(it.approxWeight) || 0;
    const stone = Number(it.stoneWeight) || 0;
    const rate = it.metalRate !== undefined && it.metalRate !== null ? Number(it.metalRate) : getMetalRate(it.metalType || 'GOLD', it.purity || '22K');
    const netWt = Math.max(0, approx - stone);
    const metalValue = rate * netWt;
    
    // Auto-making charges logic
    let making = Number(it.makingCharges) || 0;
    const makingPerGram = (it.metalType === 'SILVER') ? settingsObj.defaultSilverMakingPerGram : settingsObj.defaultGoldMakingPerGram;
    // We update making charge based on the new weight
    if (makingPerGram && netWt > 0) {
      making = netWt * makingPerGram;
      items[index].makingCharges = making;
    }
    
    const qty = Number(it.quantity) || 1;
    const total = (metalValue + making) * qty;
    items[index].estimatedTotal = total;
    // We also forcefully set metalRate so it gets saved on submit even if untouched
    items[index].metalRate = rate;
    form.setFieldsValue({ items: [...items] });
  };

  const recalcRate = (index) => {
    const items = form.getFieldValue('items') || [];
    const it = items[index];
    if (!it) return;
    const newRate = getMetalRate(it.metalType || 'GOLD', it.purity || '22K');
    items[index].metalRate = newRate;
    form.setFieldsValue({ items: [...items] });
    calculateItemTotal(index);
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

  const load = async () => {
    setLoading(true);
    try { 
      const r = await ordersApi.getAll(); 
      let list = Array.isArray(r.data) ? r.data : (r.data?.content || []);
      list.sort((a,b) => dayjs(b.createdAt || b.orderDate).valueOf() - dayjs(a.createdAt || a.orderDate).valueOf());
      setOrders(list); 
    }
    catch { message.error(t('errOrdersLoad')); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  
  const handleConvert = async (values) => {
    setConverting(true);
    try {
      const items = convertModal.items && convertModal.items.length > 0 ? convertModal.items : [convertModal];
      const pendingItems = [];
      for (let i = 0; i < items.length; i++) {
          const metalType = items[i].metalType || convertModal.metalType || 'GOLD';
          const makingPerGram = (metalType === 'SILVER') ? settingsObj.defaultSilverMakingPerGram : settingsObj.defaultGoldMakingPerGram;
          const finalWeight = values[`finalWeight_${i}`] || 0;
          const makingCharges = (makingPerGram && finalWeight > 0) ? (finalWeight * makingPerGram) : (items[i].makingCharges || 0);

          pendingItems.push({
            itemCode: 'ORD-' + (convertModal.orderNumber || Date.now()) + '-' + i,
            descriptionHindi: items[i].descriptionHindi || items[i].descriptionEnglish || convertModal.itemDescription,
            descriptionEnglish: items[i].descriptionEnglish || items[i].descriptionHindi || convertModal.itemDescription,
            metalType: metalType,
            purity: items[i].purity || convertModal.purity || '22K',
            grossWeight: finalWeight,
            netWeight: finalWeight, // We will map this properly in SalesInvoicePage
            stoneWeight: items[i].stoneWeight || 0,
            metalRate: items[i].metalRate || getMetalRate(items[i].metalType || 'GOLD', items[i].purity || '22K'),
            makingCharges: makingCharges,
          quantity: items[i].quantity || convertModal.quantity || 1,
          huid: values[`huid_${i}`],
          status: 'IN_STOCK',
          itemType: 'CUSTOM_ORDER'
        });
      }
      
      setConvertModal(null);
      navigate('/sales/billing', { 
        state: { 
          orderToConvert: convertModal, 
          pendingItems: pendingItems 
        } 
      });
    } catch(e) {
      message.error(t('errSaveGeneric') || 'Failed to convert order');
    } finally {
      setConverting(false);
    }
  };

  const handleCreate = async (values) => {
    setSaving(true);
    try {
      const items = (values.items || []).map(it => ({
        descriptionEnglish: it.itemDescription,
        descriptionHindi: it.itemDescription,
        metalType: it.metalType || 'GOLD',
        purity: it.purity || '22K',
        approxWeight: it.approxWeight || 0,
        stoneWeight: it.stoneWeight || 0,
        metalRate: it.metalRate || 0,
        makingCharges: it.makingCharges || 0,
        quantity: it.quantity || 1,
        estimatedTotal: it.estimatedTotal || 0,
      }));
      
      const subTotal = items.reduce((sum, it) => sum + (it.estimatedTotal || 0), 0);
      const estimatedAmount = subTotal * 1.03; // Include 3% GST in the saved amount
      
      await ordersApi.create({
        ...values,
        customerId: values.customerSelect,
        customerNameHi: form.getFieldValue('customerNameHi'),
        customerNameMr: form.getFieldValue('customerNameMr'),
        customerAddress: form.getFieldValue('customerAddress'),
        customerAddressHi: form.getFieldValue('customerAddressHi'),
        customerAddressMr: form.getFieldValue('customerAddressMr'),
        items,
        descriptionEnglish: items[0]?.descriptionEnglish || '', // fallback
        descriptionHindi: items[0]?.descriptionHindi || '', // fallback
        approxWeight: items.reduce((s, it) => s + it.approxWeight, 0), // fallback total
        estimatedAmount,
        advanceAmount: values.advancePaid || 0,
        expectedDeliveryDate: values.deliveryDate?.format('YYYY-MM-DD'),
        orderDate: dayjs().format('YYYY-MM-DD'),
      });
      message.success(t('saved'));
      setModal(false); form.resetFields(); load();
    } catch { message.error(t('errSaveGeneric')); }
    finally { setSaving(false); }
  };

  const updateStatus = async (id, status) => {
    try { await ordersApi.updateStatus(id, status); load(); }
    catch { message.error(t('errStatusUpdate')); }
  };

  const columns = [
    { title: t('orderNo2'), dataIndex: 'orderNumber', width: 130 },
    { title: t('customer'), key: 'customerName', width: 150, 
      render: (_, rec) => lang === 'mr' ? (rec.customerNameMr || rec.customerName) : lang === 'hi' ? (rec.customerNameHi || rec.customerName) : rec.customerName },
    { title: t('mobile'), dataIndex: 'customerMobile', width: 120 },
    { title: t('item2'), dataIndex: 'descriptionEnglish', ellipsis: true },
    { title: t('amountRs'), dataIndex: 'estimatedAmount', width: 110,
      render: (v, rec) => {
        if (!v) return '—';
        const subTotal = (rec.items || []).reduce((s, it) => s + (Number(it.estimatedTotal) || 0), 0);
        let val = Number(v);
        if (subTotal > 0 && Math.abs(val - subTotal) < 1) {
          val = val * 1.03; // old order without GST
        }
        return `₹${formatNumber(val, lang)}`;
      }
    },
    { title: t('advanceAmt'), dataIndex: 'advanceAmount', width: 110,
      render: v => v ? `₹${formatNumber(Number(v), lang)}` : '—' },
    { title: t('delivery2'), dataIndex: 'expectedDeliveryDate', width: 110 },
    { title: t('status'), dataIndex: 'status', width: 140,
      render: (v, rec) => (
        <Select value={v} size="small" style={{ width: 120 }}
          onChange={s => updateStatus(rec.id, s)}>
          {Object.keys(STATUS_COLOR).map(s => (
            <Option key={s} value={s}>
              <Tag color={STATUS_COLOR[s]} style={{ margin: 0 }}>{s}</Tag>
            </Option>
          ))}
        </Select>
      )
    },
    { title: t('action'), key: 'action', width: 280,
      render: (_, rec) => (
        <Space>
          <Button size="small" icon={<PrinterOutlined />} onClick={() => triggerPrint(rec)}>{t('print')}</Button>
          {rec.status !== 'DELIVERED' && rec.status !== 'CANCELLED' && (
            <>
              <Button size="small" type="primary" icon={<FileDoneOutlined />}
                onClick={() => { 
                  setConvertModal(rec); 
                  const fields = {};
                  const items = rec.items && rec.items.length > 0 ? rec.items : [rec];
                  items.forEach((it, i) => { fields[`finalWeight_${i}`] = it.approxWeight || 0; fields[`huid_${i}`] = ''; });
                  convertForm.setFieldsValue(fields); 
                }}>
                {t('convertToBill', 'Convert')}
              </Button>
              <Popconfirm title={t('cancelOrderConfirm', 'Are you sure you want to cancel this order?')} onConfirm={() => updateStatus(rec.id, 'CANCELLED')}>
                <Button size="small" danger icon={<CloseCircleOutlined />}>{t('cancel')}</Button>
              </Popconfirm>
            </>
          )}
        </Space>
      )
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
        <span style={{ fontSize: 15, fontWeight: 600 }}>
          <ClockCircleOutlined /> {t('salesOrdersTab')}
        </span>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setModal(true)}
          style={{ background: accent, borderColor: accent }}>{t('newOrder')}</Button>
      </div>
      <Card>
        <Table dataSource={orders} columns={columns} rowKey="id"
          loading={loading} size="small" scroll={{ x: 1100 }} pagination={{ pageSize: 15 }} />
      </Card>

      <Modal open={modal} 
        title={<div style={{ background: `linear-gradient(135deg, ${accent}, #546e7a)`, color: '#fff', padding: '12px 16px', margin: '-20px -24px 20px -24px', borderRadius: '8px 8px 0 0' }}><PlusOutlined /> {t('modalNewSalesOrder')}</div>}
        onCancel={() => setModal(false)}
        onOk={() => form.submit()} confirmLoading={saving}
        okButtonProps={{ style: { background: accent, borderColor: accent } }}
        width={1100}>
        <Form form={form} layout="vertical" onFinish={handleCreate}>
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
                    form.setFieldsValue({
                      customerName: opt.cname,
                      customerMobile: opt.cmobile,
                      customerNameHi: opt.data.firstNameHi ? `${opt.data.firstNameHi} ${opt.data.lastNameHi || ''}`.trim() : '',
                      customerNameMr: opt.data.firstNameMr ? `${opt.data.firstNameMr} ${opt.data.lastNameMr || ''}`.trim() : '',
                      customerAddress: [opt.data.addressLine1, opt.data.city].filter(Boolean).join(', '),
                      customerAddressHi: [opt.data.addressLine1Hi, opt.data.cityHi].filter(Boolean).join(', '),
                      customerAddressMr: [opt.data.addressLine1Mr, opt.data.cityMr].filter(Boolean).join(', '),
                    });
                  }}
                  notFoundContent={custLoading ? 'Loading...' : t('noCustomerFound') || 'ग्राहक सापडला नाही'}>
                  {customers.map(c => {
                    const name = c.name || c.nameHindi || [c.firstName, c.middleName, c.lastName].filter(Boolean).join(' ') || '';
                    const labelText = c.mobile ? `${name} - ${c.mobile}` : name;
                    return (
                      <Option key={c.id} value={c.id} cname={name} cmobile={c.mobile || ''} data={c}>
                        <span style={{ fontWeight: 600 }}>{name}</span>
                        {c.mobile && <span style={{ color: '#B8860B', marginLeft: 8, fontSize: 12 }}>📱 {c.mobile}</span>}
                        {c.city && <span style={{ color: '#888', marginLeft: 8, fontSize: 11 }}>- {c.city}</span>}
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
              <Form.Item name="customerMobile" label={t('mobile')} rules={[{ required: true }]}>
                <Input maxLength={10} />
              </Form.Item>
            </Col>
            <Form.List name="items" initialValue={[{}]}>
              {(fields, { add, remove }) => (
                <Col span={24}>
                  {fields.map((field, index) => (
                    <div key={field.key} style={{ background: '#fcfcfc', padding: '10px', marginBottom: '10px', borderRadius: '8px', border: '1px solid #eee' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                        <span style={{ fontWeight: 'bold' }}>Item {index + 1}</span>
                        {fields.length > 1 && (
                          <Popconfirm title={t('cancelConfirm', 'Remove this item?')} onConfirm={() => remove(field.name)}>
                            <MinusCircleOutlined style={{ color: 'red', cursor: 'pointer' }} />
                          </Popconfirm>
                        )}
                      </div>
                      <Row gutter={[8, 8]}>
                        <Col span={24}>
                          <Form.Item name={[field.name, 'itemDescription']} label={t('itemDesc')} rules={[{ required: true }]}>
                            <Input.TextArea rows={2} placeholder={t('phGoldDesc')} />
                          </Form.Item>
                        </Col>
                        <Col xs={12} sm={8}>
                          <Form.Item name={[field.name, 'metalType']} label={t('metal') || 'Metal'} initialValue="GOLD">
                            <Select onChange={() => recalcRate(field.name)}>
                              <Option value="GOLD">{t('gold') || 'Gold'}</Option>
                              <Option value="SILVER">{t('silver') || 'Silver'}</Option>
                            </Select>
                          </Form.Item>
                        </Col>
                        <Col xs={12} sm={8}>
                          <Form.Item name={[field.name, 'purity']} label={t('purity') || 'Purity'} initialValue="22K">
                            <Select onChange={() => recalcRate(field.name)}>
                              <Option value="24K">24K</Option>
                              <Option value="23K">23K</Option>
                              <Option value="22K">22K</Option>
                              <Option value="20K">20K</Option>
                              <Option value="18K">18K</Option>
                              <Option value="15K">15K</Option>
                              <Option value="14K">14K</Option>
                              <Option value="10K">10K</Option>
                              <Option value="9K">9K</Option>
                              <Option value="SILVER_999">SILVER_999</Option>
                              <Option value="SILVER_925">SILVER_925</Option>
                              <Option value="SILVER_800">SILVER_800</Option>
                              <Option value="SILVER_750">SILVER_750</Option>
                              <Option value="SILVER_700">SILVER_700</Option>
                              <Option value="SILVER_650">SILVER_650</Option>
                            </Select>
                          </Form.Item>
                        </Col>
                        <Col xs={12} sm={8}>
                          <Form.Item name={[field.name, 'approxWeight']} label={t('approxWeight') || 'Gross Wt (Approx) (g)'}>
                            <InputNumber min={0} step={1} precision={3} stringMode addonAfter="g" placeholder="1.000" style={{ width: '100%' }} onChange={() => calculateItemTotal(field.name)} />
                          </Form.Item>
                        </Col>
                        <Col xs={12} sm={8}>
                          <Form.Item name={[field.name, 'stoneWeight']} label={t('stoneWeight') || 'Stone Wt (g)'}>
                            <InputNumber min={0} step={0.01} style={{ width: '100%' }} onChange={() => calculateItemTotal(field.name)} />
                          </Form.Item>
                        </Col>
                        <Col xs={12} sm={6}>
                          <Form.Item name={[field.name, 'metalRate']} label={t('metalRate')} initialValue={ratesObj.gold?.rate22K || 7000}>
                            <InputNumber style={{ width: '100%' }} prefix="₹" onChange={() => calculateItemTotal(field.name)} />
                          </Form.Item>
                        </Col>
                        <Col xs={12} sm={6}>
                          <Form.Item name={[field.name, 'makingCharges']} label={t('makingCharges')}>
                            <InputNumber style={{ width: '100%' }} prefix="₹" min={0} onChange={() => calculateItemTotal(field.name)} />
                          </Form.Item>
                        </Col>
                        <Col xs={12} sm={6}>
                          <Form.Item name={[field.name, 'quantity']} label={t('quantity') || 'Qty'} initialValue={1}>
                            <InputNumber style={{ width: '100%' }} min={1} onChange={() => calculateItemTotal(field.name)} />
                          </Form.Item>
                        </Col>
                        <Col xs={12} sm={6}>
                          <Form.Item name={[field.name, 'estimatedTotal']} label={t('estimatedTotal')}>
                            <InputNumber style={{ width: '100%' }} prefix="₹" min={0} disabled />
                          </Form.Item>
                        </Col>
                      </Row>
                    </div>
                  ))}
                  <Button type="dashed" onClick={() => add()} block icon={<PlusOutlined />} style={{ marginBottom: 16 }}>
                    {t('addItems', 'Add Item')}
                  </Button>
                </Col>
              )}
            </Form.List>

            <Col span={24}>
              <div style={{ background: '#f5f5f5', padding: '16px', borderRadius: 8, textAlign: 'right', marginBottom: 16 }}>
                <p style={{ margin: 0, color: '#555' }}>Subtotal: <strong>₹{liveTotals.subtotal.toFixed(2)}</strong></p>
                <p style={{ margin: 0, color: '#555' }}>GST (3%): <strong>₹{liveTotals.gst.toFixed(2)}</strong></p>
                <h3 style={{ margin: '8px 0 0 0', color: '#B8860B' }}>Grand Total: ₹{liveTotals.grandTotal.toFixed(2)}</h3>
              </div>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item name="advancePaid" label={t('advancePaid')}>
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="deliveryDate" label={t('expectedDelivery')}>
                <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="karigarName" label={t('assignKarigar')}>
                <Input placeholder={t('karigarName2')} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="remarks" label={t('remarks')}>
                <Input.TextArea rows={2} />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      {/* Convert to Bill / Add to Stock Modal */}
      <Modal open={!!convertModal} title={t('convertOrderAndAddStock', 'Convert Order & Add to Stock')} onCancel={() => setConvertModal(null)}
        onOk={() => convertForm.submit()} confirmLoading={converting} okText={t('addToStockAndBill', 'Add to Stock & Bill')}>
        <div style={{ marginBottom: 16 }}>
          <Tag color="blue">{t('orderPrefix', 'Order:')} {convertModal?.orderNumber}</Tag>
        </div>
        <Form form={convertForm} layout="vertical" onFinish={handleConvert}>
          {(convertModal?.items && convertModal.items.length > 0 ? convertModal.items : [convertModal || {}]).map((it, i) => (
            <div key={i} style={{ marginBottom: 12, padding: 12, border: '1px solid #e8e8e8', borderRadius: 6, background: '#fafafa' }}>
              <div style={{ fontWeight: 600, color: accent, marginBottom: 8 }}>
                {it.descriptionEnglish || it.descriptionHindi || convertModal?.itemDescription} (Approx: {it.approxWeight}g)
              </div>
              <Row gutter={12}>
                <Col xs={24} sm={12}>
                  <Form.Item name={`finalWeight_${i}`} label={t('finalWeightG', 'Final Weight (g)')} rules={[{ required: true }]}>
                    <InputNumber style={{ width: '100%' }} min={0} step={0.001} />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item name={`huid_${i}`} label={t('huidOptional', 'HUID (Optional)')}>
                    <Input placeholder="e.g. AB1234" />
                  </Form.Item>
                </Col>
              </Row>
            </div>
          ))}
        </Form>
      </Modal>
  

      <div style={{ display: 'none' }}>
        <OrderPrint ref={printRef} orderData={printData} />
      </div>
    </div>
  );
}
