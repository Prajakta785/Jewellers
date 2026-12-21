// src/pages/inventory/StockListPage.jsx
import React, { useEffect, useState, useCallback } from 'react';
import {
  Card, Table, Button, Select, Row, Col, Modal, Form, Input,
  InputNumber, message, Tag, Statistic, Space, Tooltip, Popconfirm,
  Divider, Alert, Typography,
} from 'antd';
import {
  PlusOutlined, ReloadOutlined, EditOutlined, DeleteOutlined,
  SearchOutlined, AppstoreOutlined, InboxOutlined,
} from '@ant-design/icons';
import { inventoryApi } from '../../services/api';
import { useTranslation } from 'react-i18next';
import { useItemName, useLocalizedField } from '../../hooks/useLocalizedField';

const { Option } = Select;
const { Text } = Typography;

const GOLD  = '#B8860B';
const BLUE  = '#1565c0';

const PURITY_MAP = { 
  '24K': 0.999, '23K': 0.958, '22K': 0.916, '20K': 0.833, '18K': 0.750, '15K': 0.625, '14K': 0.585, '10K': 0.417, '9K': 0.375, 
  'SILVER_999': 0.999, 'SILVER_925': 0.925, 'SILVER_800': 0.800, 'SILVER_750': 0.750, 'SILVER_700': 0.700, 'SILVER_650': 0.650 
};
const STATUS_COLOR = { IN_STOCK: 'green', SOLD: 'red', RESERVED: 'orange', IN_REPAIR: 'blue', RETURNED: 'purple' };
const STATUS_LABEL = { IN_STOCK: 'In Stock', SOLD: 'Sold', RESERVED: 'Reserved', IN_REPAIR: 'In Repair', RETURNED: 'Returned' };
const METAL_COLOR  = { GOLD: GOLD, SILVER: '#607D8B', PLATINUM: '#455A64' };

const DEFAULT_CATEGORIES = [
  'NECKLACE','HAAR','CHAIN','RING','EARRING','BANGLE','BRACELET',
  'PENDANT','MANGALSUTRA','ANKLET','NOSE_PIN','KADA','PAYAL',
  'COIN','BAR','OTHER',
];

export default function StockListPage() {
  const { t } = useTranslation();
  const getItemName = useItemName();
  const lf = useLocalizedField();

  const [items,      setItems]      = useState([]);
  const [summary,    setSummary]    = useState({});
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [loading,    setLoading]    = useState(false);
  const [total,      setTotal]      = useState(0);
  const [page,       setPage]       = useState(0);
  const [error,      setError]      = useState(null);

  const [filters, setFilters] = useState({
    metalType: '', category: '', status: 'IN_STOCK', search: '',
  });

  const [addModal,  setAddModal]  = useState(false);
  const [editModal, setEditModal] = useState(false);
  const [catModal,  setCatModal]  = useState(false);
  const [selected,  setSelected]  = useState(null);
  const [newCat,    setNewCat]    = useState('');

  const [addForm]  = Form.useForm();
  const [editForm] = Form.useForm();

  // ── Load ────────────────────────────────────────────────────────────────────
  const load = useCallback(async (pg = 0) => {
    setLoading(true); setError(null);
    try {
      const params = { page: pg, size: 20 };
      if (filters.status)    params.status    = filters.status;
      if (filters.metalType) params.metalType = filters.metalType;
      if (filters.category)  params.category  = filters.category;
      if (filters.search)    params.search    = filters.search;

      const [invRes, sumRes] = await Promise.all([
        inventoryApi.search(params),
        inventoryApi.getSummary(),
      ]);

      const raw = invRes?.data;
      setItems(Array.isArray(raw) ? raw : (raw?.content || raw?.items || []));
      setTotal(raw?.totalElements || (Array.isArray(raw) ? raw.length : 0));
      setSummary(sumRes?.data || {});
    } catch (e) {
      setError('Server शी connection नाही. Backend चालू आहे का तपासा.');
      setItems([]);
    } finally { setLoading(false); }
  }, [filters]);

  useEffect(() => { load(0); setPage(0); }, [filters]);

  // ── Add ─────────────────────────────────────────────────────────────────────
  const handleAdd = async (values) => {
    const gross = Number(values.grossWeight) || 0;
    const stone = Number(values.stoneWeight) || 0;
    const pf    = PURITY_MAP[values.purity] || 0.916;
    // Net weight: manual override ला priority, otherwise auto-calculate
    const netWt = values.netWeight != null && values.netWeight > 0
      ? parseFloat(Number(values.netWeight).toFixed(3))
      : parseFloat((gross - stone).toFixed(3));
    const payload = {
      ...values,
      huid:         values.huid ? values.huid.toUpperCase() : undefined,
      hsnCode:      values.hsnCode || undefined,
      carat:        values.carat || undefined,
      netWeight:    netWt,
      pureGoldGram: parseFloat((netWt * pf).toFixed(3)),
      purityFactor: pf,
      status:       'IN_STOCK',
      source:       values.source || 'MANUAL',
      quantity:     values.quantity || 1,
    };
    try {
      await inventoryApi.add(payload);
      message.success('✅ Item stock मध्ये add झाला!');
      setAddModal(false); addForm.resetFields(); load(0);
    } catch (e) { message.error(e?.response?.data?.message || 'Error'); }
  };

  // ── Edit ────────────────────────────────────────────────────────────────────
  const openEdit = (rec) => {
    setSelected(rec);
    editForm.setFieldsValue({ ...rec, quantity: rec.quantity ?? 1 });
    setEditModal(true);
  };

  const handleEdit = async (values) => {
    try {
      const payload = { ...selected, ...values, quantity: values.quantity ?? 1 };
      if (selected && selected.productName !== values.productName) {
        payload.productNameHindi = null;
        payload.productNameMarathi = null;
      }
      if (selected && selected.category !== values.category) {
        payload.categoryHindi = null;
        payload.categoryMarathi = null;
      }
      await inventoryApi.update(selected.id, payload);
      message.success('✅ Item updated!');
      setEditModal(false); load(page);
    } catch (e) { message.error(e?.response?.data?.message || 'Error'); }
  };

  // ── Delete ──────────────────────────────────────────────────────────────────
  const handleDelete = async (id) => {
    try {
      await inventoryApi.delete(id);
      message.success('✅ Item deleted!');
      load(page);
    } catch (e) { message.error(e?.response?.data?.message || 'Cannot delete'); }
  };

  // ── Category Management ─────────────────────────────────────────────────────
  const addCategory = () => {
    const cat = newCat.trim().toUpperCase();
    if (!cat) return;
    if (categories.includes(cat)) { message.warning('Category already exists'); return; }
    setCategories(prev => [...prev, cat]);
    setNewCat('');
    message.success(`✅ "${cat}" category add झाली!`);
  };

  // ── Columns — फक्त important ────────────────────────────────────────────────
  const columns = [
    {
      title: t('srNo') || 'Sr', key: 'sr', width: 44, fixed: 'left',
      render: (_, __, i) => <Text type="secondary" style={{ fontSize: 11 }}>{(page * 20) + i + 1}</Text>,
    },
    {
      title: t('itemName') || 'Item Name', key: 'name', width: 160, fixed: 'left',
      render: (_, r) => (
        <Text strong style={{ fontSize: 12 }}>{getItemName(r)}</Text>
      ),
    },
    {
      title: t('quantity') || 'Qty', dataIndex: 'quantity', key: 'qty', width: 60, align: 'center',
      render: v => (
        <Tag color={(v ?? 1) > 1 ? 'blue' : 'default'} style={{ fontSize: 13, fontWeight: 'bold', minWidth: 32, textAlign: 'center' }}>
          {v ?? 1}
        </Tag>
      ),
    },
    {
      title: t('category') || 'Category', key: 'cat', width: 110,
      render: (_, r) => <Tag color="blue" style={{ fontSize: 10 }}>{lf(r, 'category') || '—'}</Tag>,
    },
    {
      title: t('metal') || 'Metal', dataIndex: 'metalType', key: 'metal', width: 75,
      render: v => <Text strong style={{ color: METAL_COLOR[v] || '#555', fontSize: 12 }}>{v || '—'}</Text>,
    },
    {
      title: t('purity') || 'Purity', dataIndex: 'purity', key: 'purity', width: 65,
      render: v => <Tag color={v?.includes('22') ? 'gold' : v?.includes('24') ? 'orange' : 'default'} style={{ fontSize: 10 }}>{v || '—'}</Tag>,
    },
    {
      title: t('huid') || 'HUID', dataIndex: 'huid', key: 'huid', width: 90,
      render: v => v ? <Text code style={{ fontSize: 10 }}>{v}</Text> : <Text type="secondary" style={{ fontSize: 10 }}>—</Text>,
    },
    {
      title: t('hsn') || 'HSN', dataIndex: 'hsnCode', key: 'hsn', width: 70,
      render: v => v ? <Text style={{ fontSize: 10 }}>{v}</Text> : <Text type="secondary" style={{ fontSize: 10 }}>—</Text>,
    },
    {
      title: t('carat') || 'Carat', key: 'carat', width: 65,
      render: (_, r) => {
        const val = r.carat || (r.purity ? r.purity.replace('K','') : null);
        return val ? <Tag color="gold" style={{ fontSize: 10 }}>{val}K</Tag> : '—';
      },
    },
    {
      title: t('grossWeight') || 'Gross Wt', dataIndex: 'grossWeight', key: 'gross', width: 85, align: 'right',
      render: v => v ? <Text style={{ fontSize: 11 }}>{Number(v).toFixed(3)}g</Text> : '—',
    },
    {
      title: t('netWeight') || 'Net Wt', dataIndex: 'netWeight', key: 'net', width: 80, align: 'right',
      render: v => v ? <Text strong style={{ fontSize: 12 }}>{Number(v).toFixed(3)}g</Text> : '—',
    },
    {
      title: t('status') || 'Status', dataIndex: 'status', key: 'status', width: 95,
      render: v => (
        <Tag color={STATUS_COLOR[v] || 'default'} style={{ fontSize: 10 }}>
          {t(STATUS_LABEL[v]) || STATUS_LABEL[v] || v || '—'}
        </Tag>
      ),
    },
    {
      title: t('actions') || 'Actions', key: 'act', width: 80, fixed: 'right',
      render: (_, r) => (
        <Space size={4}>
          <Tooltip title={t('editQtyTooltip') || "Edit / Qty बदला"}><Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)} /></Tooltip>
          <Popconfirm title={t('confirmItemDelete') || "हे item delete करायचा आहे?"} okText={t('yes') || "हो"} cancelText={t('no') || "नाही"} onConfirm={() => handleDelete(r.id)}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  // ── Summary Cards ───────────────────────────────────────────────────────────
  const totalGoldPieces   = items.filter(i => i.metalType === 'GOLD'   && i.status === 'IN_STOCK').reduce((s, i) => s + (i.quantity ?? 1), 0);
  const totalSilverPieces = items.filter(i => i.metalType === 'SILVER' && i.status === 'IN_STOCK').reduce((s, i) => s + (i.quantity ?? 1), 0);
  const totalPieces       = items.filter(i => i.status === 'IN_STOCK').reduce((s, i) => s + (i.quantity ?? 1), 0);
  const soldPieces        = items.filter(i => i.status === 'SOLD').reduce((s, i) => s + (i.quantity ?? 1), 0);

  const statsCards = [
    { title: t('goldInStock') || 'Gold In Stock',   value: summary.goldItems      ?? totalGoldPieces,   color: GOLD,      suffix: t('items') || 'items' },
    { title: t('silverInStock') || 'Silver In Stock', value: summary.silverItems    ?? totalSilverPieces, color: '#607D8B', suffix: t('items') || 'items' },
    { title: t('totalStock') || 'Total Stock',     value: summary.totalAvailable ?? totalPieces,       color: BLUE,      suffix: t('items') || 'items' },
    { title: t('sold') || 'Sold',            value: summary.goldSold       ?? soldPieces,        color: '#c62828', suffix: t('items') || 'items' },
  ];

  // ── Auto-set carat when purity is selected ─────────────────────────────────
  const PURITY_TO_CARAT = { 
    '24K': 24, '23K': 23, '22K': 22, '20K': 20, '18K': 18, '15K': 15, '14K': 14, '10K': 10, '9K': 9, 
    'SILVER_999': 999, 'SILVER_925': 925, 'SILVER_800': 800, 'SILVER_750': 750, 'SILVER_700': 700, 'SILVER_650': 650 
  };

  // ── Shared Item Form (Add & Edit) ───────────────────────────────────────────
  const ItemForm = ({ form, onFinish, title }) => (
    <Form form={form} layout="vertical" size="small" onFinish={onFinish}>

      {/* ── Row 1: Item Name ── */}
      <Row gutter={8}>
        <Col span={24}>
          <Form.Item name="productName" label={`${t('itemName') || 'Item Name'} *`} rules={[{ required: true, message: t('enterItemNameError') || 'Item नाव द्या' }]}>
            <Input placeholder={t('phItemNameEnglish', "e.g. Gold Ring / सोन्याची अंगठी")} />
          </Form.Item>
        </Col>
      </Row>

      {/* ── Row 2: HSN Code + HUID ── */}
      <Row gutter={8}>
        <Col xs={24} sm={12}>
          <Form.Item
            name="hsnCode"
            label={t('hsnCode') || "HSN Code"}
            tooltip={t('hsnTooltip') || "Harmonized System Code — उदा. 7113 (Gold Jewellery), 7114 (Silver Jewellery)"}
          >
            <Input placeholder={t('phHsn', "उदा. 7113")} maxLength={8} />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12}>
          <Form.Item
            name="huid"
            label={t('huidLabel') || "HUID (Hallmark Unique ID)"}
            tooltip={t('huidTooltip') || "BIS Hallmark चा 6-character unique ID"}
          >
            <Input
              placeholder={t('phHuid', "उदा. AA1B23")}
              maxLength={6}
              onChange={e => form.setFieldValue('huid', e.target.value.toUpperCase())}
              style={{ textTransform: 'uppercase' }}
            />
          </Form.Item>
        </Col>
      </Row>

      {/* ── Row 3: Metal + Purity + Carat + Category ── */}
      <Row gutter={8}>
        <Col xs={12} sm={8} md={6}>
          <Form.Item name="metalType" label={`${t('metal') || 'Metal'} *`} rules={[{ required: true }]}>
            <Select placeholder={t('select') || "Select"}>
              <Option value="GOLD">{t('gold') || 'Gold'}</Option>
              <Option value="SILVER">{t('silver') || 'Silver'}</Option>
              <Option value="PLATINUM">{t('platinum') || 'Platinum'}</Option>
            </Select>
          </Form.Item>
        </Col>
        <Col xs={12} sm={8} md={6}>
          <Form.Item name="purity" label={`${t('purity') || 'Purity'} *`} rules={[{ required: true }]}>
            <Select
              placeholder={t('select') || "Select"}
              onChange={val => {
                const c = PURITY_TO_CARAT[val];
                if (c) form.setFieldValue('carat', c);
              }}
            >
              <Option value="24K">24K (999)</Option>
              <Option value="23K">23K (958)</Option>
              <Option value="22K">22K (916)</Option>
              <Option value="20K">20K (833)</Option>
              <Option value="18K">18K (750)</Option>
              <Option value="15K">15K (625)</Option>
              <Option value="14K">14K (585)</Option>
              <Option value="10K">10K (417)</Option>
              <Option value="9K">9K (375)</Option>
              <Option value="SILVER_999">Silver (999)</Option>
              <Option value="SILVER_925">Silver (925)</Option>
              <Option value="SILVER_800">Silver (800)</Option>
              <Option value="SILVER_750">Silver (750)</Option>
              <Option value="SILVER_700">Silver (700)</Option>
              <Option value="SILVER_650">Silver (650)</Option>
            </Select>
          </Form.Item>
        </Col>
        <Col xs={12} sm={8} md={6}>
          <Form.Item name="carat" label={t('carat') || "Carat"} tooltip={t('caratTooltip') || "Purity निवडल्यावर auto fill होतो"}>
            <InputNumber min={1} max={999} precision={0} style={{ width: '100%' }} placeholder="22" />
          </Form.Item>
        </Col>
        <Col xs={12} sm={8} md={6}>
          <Form.Item name="category" label={`${t('category') || 'Category'} *`} rules={[{ required: true }]}>
            <Select placeholder={t('select') || "Select"} showSearch>
              {categories.map(c => <Option key={c} value={c}>{c}</Option>)}
            </Select>
          </Form.Item>
        </Col>
      </Row>

      {/* ── Row 4: Gross Wt + Stone Wt + Net Wt ── */}
      <Row gutter={8}>
        <Col xs={24} sm={12} md={8}>
          <Form.Item name="grossWeight" label={`${t('grossWeightG', 'Gross Weight (g)')} *`} rules={[{ required: true }]}>
            <InputNumber min={0} precision={3} style={{ width: '100%' }} placeholder="0.000" />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Form.Item name="stoneWeight" label={t('stoneWeightG', 'Stone Weight (g)')} initialValue={0}>
            <InputNumber min={0} precision={3} style={{ width: '100%' }} placeholder="0.000" />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Form.Item
            name="netWeight"
            label={t('netWeightG', 'Net Weight (g)')}
            tooltip={t('netWeightTooltip', "Gross - Stone — Auto-calculated if left blank")}
          >
            <InputNumber min={0} precision={3} style={{ width: '100%' }} placeholder={t('auto', "Auto")} />
          </Form.Item>
        </Col>
      </Row>

      {/* ── Row 5: Quantity + Remarks ── */}
      <Row gutter={8}>
        <Col xs={24} sm={12} md={8}>
          <Form.Item name="quantity" label={`${t('quantity') || 'Quantity'} (${t('pcs') || 'नग'})`} initialValue={1} rules={[{ required: true }]}>
            <InputNumber min={0} precision={0} style={{ width: '100%' }} placeholder="1" />
          </Form.Item>
        </Col>
        <Col xs={24} sm={16}>
          <Form.Item name="remarks" label={t('remarks') || 'Remarks'}>
            <Input placeholder={t('phRemarks', "टीप / नोट (optional)")} />
          </Form.Item>
        </Col>
      </Row>

      <Button type="primary" htmlType="submit" block style={{ background: BLUE, borderColor: BLUE, marginTop: 8 }}>
        {title}
      </Button>
    </Form>
  );

  return (
    <div>
      {/* Stats */}
      <Row gutter={[10, 10]} style={{ marginBottom: 12 }}>
        {statsCards.map(s => (
          <Col xs={12} sm={6} key={s.title}>
            <Card size="small" style={{ borderRadius: 8, borderTop: `3px solid ${s.color}` }}>
              <Statistic title={s.title} value={s.value ?? 0}
                suffix={s.suffix} valueStyle={{ color: s.color, fontSize: 20 }} />
            </Card>
          </Col>
        ))}
      </Row>

      {error && <Alert message={error} type="error" showIcon style={{ marginBottom: 10 }} />}

      <Card size="small" style={{ borderRadius: 8 }}>
        {/* Filter Bar */}
        <Row gutter={8} align="middle" style={{ marginBottom: 10 }}>
          <Col>
            <Input placeholder={t('searchItem') || "Search item..."} prefix={<SearchOutlined />} style={{ width: 200 }}
              allowClear onChange={e => setFilters(f => ({ ...f, search: e.target.value }))} />
          </Col>
          <Col>
            <Select placeholder={t('metal') || "Metal"} style={{ width: 110 }} allowClear
              onChange={v => setFilters(f => ({ ...f, metalType: v || '' }))}>
              <Option value="GOLD">{t('gold') || 'Gold'}</Option>
              <Option value="SILVER">{t('silver') || 'Silver'}</Option>
              <Option value="PLATINUM">{t('platinum') || 'Platinum'}</Option>
            </Select>
          </Col>
          <Col>
            <Select placeholder={t('category') || "Category"} style={{ width: 140 }} allowClear showSearch
              onChange={v => setFilters(f => ({ ...f, category: v || '' }))}>
              {categories.map(c => <Option key={c} value={c}>{c}</Option>)}
            </Select>
          </Col>
          <Col>
            <Select placeholder={t('status') || "Status"} style={{ width: 120 }} allowClear
              value={filters.status || undefined}
              onChange={v => setFilters(f => ({ ...f, status: v || '' }))}>
              <Option value="IN_STOCK">{t('inStock') || 'In Stock'}</Option>
              <Option value="SOLD">{t('sold') || 'Sold'}</Option>
              <Option value="RESERVED">{t('reserved') || 'Reserved'}</Option>
              <Option value="IN_REPAIR">{t('inRepair') || 'In Repair'}</Option>
            </Select>
          </Col>
          <Col><Button icon={<ReloadOutlined />} onClick={() => load(0)}>{t('refresh')}</Button></Col>
          <Col style={{ marginLeft: 'auto' }}>
            <Space>
              <Button icon={<AppstoreOutlined />} onClick={() => setCatModal(true)}>{t('categories') || 'Categories'}</Button>
              <Button type="primary" icon={<PlusOutlined />}
                style={{ background: BLUE, borderColor: BLUE }}
                onClick={() => setAddModal(true)}>
                {t('addStock') || 'Add Stock'}
              </Button>
            </Space>
          </Col>
        </Row>

        {/* Table */}
        <Table
          dataSource={items}
          columns={columns}
          rowKey="id"
          loading={loading}
          size="small"
          scroll={{ x: 1100 }}
          pagination={{
            current: page + 1,
            pageSize: 20,
            total: total,
            showTotal: (t) => `${t} items`,
            onChange: (p) => { setPage(p - 1); load(p - 1); },
          }}
          rowClassName={(r) =>
            r.status === 'SOLD' ? 'row-sold' :
            r.status === 'RESERVED' ? 'row-reserved' : ''
          }
        />
      </Card>

      {/* Add Stock Modal */}
      <Modal title={t('addStock', 'Add Stock')}
        open={addModal} onCancel={() => { setAddModal(false); addForm.resetFields(); }}
        footer={null} width={800} destroyOnHidden>
        <div style={{ background: '#e3f2fd', border: '1px solid #90caf9', borderRadius: 6, padding: '8px 12px', marginBottom: 14, fontSize: 12, color: '#0d47a1' }}>
          💡 {t('addStockHint', 'Purchase Invoice save केल्यावर stock automatically येतो. हे फक्त manual entry साठी आहे.')}
        </div>
        <ItemForm form={addForm} onFinish={handleAdd} title={t('addStockBtn', "Add Stock")} />
      </Modal>

      {/* Edit Modal */}
      <Modal title={<><EditOutlined /> {t('editItem') || 'Edit Item'}</>}
        open={editModal} onCancel={() => setEditModal(false)}
        footer={null} width={700} destroyOnHidden>
        <div style={{ background: '#fff8e1', border: '1px solid #ffe082', borderRadius: 6, padding: '8px 12px', marginBottom: 14, fontSize: 12, color: '#5d4037' }}>
          💡 {t('editItemHint') || 'Quantity वाढवायची असेल तर जास्त number टाका, कमी करायची असेल तर कमी number टाका.'}
        </div>
        <ItemForm form={editForm} onFinish={handleEdit} title={t('update') || "Update करा"} />
      </Modal>

      {/* Category Management Modal */}
      <Modal title={<><AppstoreOutlined /> {t('categoryManagement') || 'Category Management'}</>}
        open={catModal} onCancel={() => setCatModal(false)}
        footer={null} width={500}>
        <div style={{ marginBottom: 14 }}>
          <Row gutter={8}>
            <Col flex="auto">
              <Input placeholder={t('phCategoryName', "नवीन category नाव (उदा. HAAR, TIKKA)")}
                value={newCat}
                onChange={e => setNewCat(e.target.value.toUpperCase())}
                onPressEnter={addCategory}
                style={{ textTransform: 'uppercase' }} />
            </Col>
            <Col>
              <Button type="primary" icon={<PlusOutlined />} onClick={addCategory}
                style={{ background: BLUE, borderColor: BLUE }}>{t('add') || 'Add'}</Button>
            </Col>
          </Row>
        </div>
        <Divider style={{ margin: '10px 0' }} />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {categories.map(cat => (
            <Tag key={cat} closable onClose={() => setCategories(prev => prev.filter(c => c !== cat))}
              color="blue" style={{ padding: '4px 10px', fontSize: 12 }}>
              {cat}
            </Tag>
          ))}
        </div>
      </Modal>

      <style>{`
        .row-sold td { background: #fff5f5 !important; color: #999; }
        .row-reserved td { background: #fff8e1 !important; }
      `}</style>
    </div>
  );
}
