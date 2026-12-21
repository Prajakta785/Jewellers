// src/pages/girvi/GirviPage.jsx
import React, { useState, useEffect } from 'react';
import { Typography, Card, Table, Button, Modal, Tag, Space, message, Input, Popconfirm } from 'antd';
import { LockOutlined, PlusOutlined, BankOutlined, UnlockOutlined, SearchOutlined, PrinterOutlined, DeleteOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import { useReactToPrint } from 'react-to-print';
import { useRef } from 'react';
import GirviPrint from '../../components/print/GirviPrint';

import NewGirviTab      from './tabs/NewGirviTab';
import GirviJamaTab     from './tabs/GirviJamaTab';
import GirviReleaseTab  from './tabs/GirviReleaseTab';
import { girviApi } from '../../services/api';

const { Title } = Typography;
const accent = '#7B2D8B';

const STATUS_COLOR = { ACTIVE: 'blue', PAID: 'green', PARTIAL: 'orange', OVERDUE: 'red', RELEASED: 'default' };

export default function GirviPage() {
  const { t } = useTranslation();
  const [loans, setLoans] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [loading, setLoading] = useState(false);
  
  const [newModal, setNewModal] = useState(false);
  const [jamaModal, setJamaModal] = useState(false);
  const [releaseModal, setReleaseModal] = useState(false);
  
  const [selectedLoanNo, setSelectedLoanNo] = useState(null);
  
  const printRef = useRef();
  const [printData, setPrintData] = useState(null);
  const [printTrigger, setPrintTrigger] = useState(0);

  const handlePrint = useReactToPrint({
    content: () => printRef.current,
    documentTitle: printData ? `Girvi-${printData.loanNumber}` : 'Girvi-Print',
  });

  useEffect(() => {
    if (printData && printTrigger > 0) {
      const t = setTimeout(() => handlePrint(), 150);
      return () => clearTimeout(t);
    }
  }, [printData, printTrigger]);

  const triggerPrint = (data) => {
    setPrintData(data);
    setPrintTrigger(prev => prev + 1);
  };

  const loadLoans = async () => {
    setLoading(true);
    try {
      const res = await girviApi.getAll();
      // Ensure we have an array
      let data = res.data?.content || res.data || [];
      // Sort latest first
      data.sort((a, b) => new Date(b.loanDate) - new Date(a.loanDate));
      setLoans(data);
    } catch {
      message.error(t('errorLoadingLoans') || 'Failed to load Girvi loans');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadLoans(); }, []);

  const openJama = (loanNo) => {
    setSelectedLoanNo(loanNo);
    setJamaModal(true);
  };

  const openRelease = (loanNo) => {
    setSelectedLoanNo(loanNo);
    setReleaseModal(true);
  };

  const handleDelete = async (id) => {
    try {
      await girviApi.deleteLoan(id);
      message.success(t('msgDeleteGirviSuccess', 'Girvi Loan deleted successfully!'));
      loadLoans();
    } catch (e) {
      message.error(t('msgDeleteGirviError', 'Failed to delete Girvi Loan: ') + (e.response?.data?.message || e.message));
    }
  };

  const columns = [
    { title: t('girviNo') || 'Girvi No', dataIndex: 'loanNumber', width: 140, render: v => <b style={{color: accent}}>{v}</b> },
    { title: t('date'), dataIndex: 'loanDate', render: v => dayjs(v).format('DD/MM/YYYY') },
    { title: t('customerName'), dataIndex: 'customerName' },
    { title: t('mobile'), dataIndex: 'customerMobile' },
    { title: t('loanAmount'), dataIndex: 'loanAmount', render: v => `₹${Number(v||0).toLocaleString('en-IN')}` },
    { title: t('status'), dataIndex: 'status', render: v => <Tag color={STATUS_COLOR[v]}>{v}</Tag> },
    {
      title: t('action'), key: 'action', width: 280,
      render: (_, rec) => (
        <Space>
          <Button size="small" icon={<PrinterOutlined />} onClick={() => triggerPrint(rec)}>
            {t('print')}
          </Button>
          {rec.status !== 'RELEASED' && (
            <>
              <Button size="small" type="primary" style={{ background: '#333333', borderColor: '#333333', color: '#fff' }} icon={<BankOutlined />} onClick={() => openJama(rec.loanNumber)}>
                {t('jama') || 'Jama'}
              </Button>
              <Button size="small" type="primary" danger icon={<UnlockOutlined />} onClick={() => openRelease(rec.loanNumber)}>
                {t('release') || 'Release'}
              </Button>
            </>
          )}
          <Popconfirm
            title={t('confirmDeleteGirvi', 'Are you sure you want to permanently delete this Girvi Loan? (This cannot be undone)')}
            onConfirm={() => handleDelete(rec.id)}
            okText={t('yes') || 'Yes'}
            cancelText={t('no') || 'No'}
            okButtonProps={{ danger: true }}
          >
            <Button size="small" danger icon={<DeleteOutlined />}>
              {t('delete') || 'Delete'}
            </Button>
          </Popconfirm>
        </Space>
      )
    }
  ];

  const filteredLoans = loans.filter(l => {
    if (!searchText) return true;
    const txt = searchText.toLowerCase();
    return (
      (l.loanNumber && l.loanNumber.toLowerCase().includes(txt)) ||
      (l.customerName && l.customerName.toLowerCase().includes(txt)) ||
      (l.customerMobile && l.customerMobile.includes(txt))
    );
  });

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <LockOutlined style={{ fontSize: 24, color: accent }} />
          <Title level={4} style={{ margin: 0, color: '#3d2b0a' }}>
            {t('girviMenu')} — Jewellery Mortgage
          </Title>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setNewModal(true)} style={{ background: accent, borderColor: accent }}>
          {t('newGirviLoan') || 'New Girvi Loan'}
        </Button>
      </div>

      <Card size="small" 
        title={
          <Input.Search 
            placeholder={t('searchGirvi') || "Search by Name, Mobile, or Girvi No (e.g. GRV-...)"} 
            allowClear 
            onChange={e => setSearchText(e.target.value)} 
            style={{ width: '100%', maxWidth: 400 }} 
          />
        }
      >
        <Table 
          dataSource={filteredLoans} 
          columns={columns} 
          rowKey="id" 
          loading={loading}
          pagination={{ pageSize: 15 }}
          size="small"
          scroll={{ x: true }}
        />
      </Card>

      {/* New Girvi Modal */}
      <Modal
        open={newModal}
        title={<div style={{ background: `linear-gradient(135deg, ${accent}, #9c27b0)`, color: '#fff', padding: '12px 16px', margin: '-20px -24px 20px -24px', borderRadius: '8px 8px 0 0' }}><PlusOutlined /> {t('newGirviLoan') || 'New Girvi Loan'}</div>}
        onCancel={() => { setNewModal(false); loadLoans(); }}
        closeIcon={<span style={{ color: '#fff', fontSize: '18px' }}>×</span>}
        footer={null}
        width={1100}
        destroyOnHidden
      >
        <NewGirviTab onSuccess={() => { setNewModal(false); loadLoans(); }} />
      </Modal>

      {/* Jama Modal */}
      <Modal
        open={jamaModal}
        title={<div style={{ background: '#000000', color: '#fff', padding: '12px 16px', margin: '-20px -24px 20px -24px', borderRadius: '8px 8px 0 0' }}><BankOutlined /> {t('jama') || 'Jama Entry'}</div>}
        onCancel={() => { setJamaModal(false); setSelectedLoanNo(null); loadLoans(); }}
        closeIcon={<span style={{ color: '#fff', fontSize: '18px' }}>×</span>}
        footer={null}
        width={1000}
        destroyOnHidden
      >
        <GirviJamaTab initialSearchNo={selectedLoanNo} />
      </Modal>

      {/* Release Modal */}
      <Modal
        open={releaseModal}
        title={<div style={{ background: `linear-gradient(135deg, #ff4d4f, #d9363e)`, color: '#fff', padding: '12px 16px', margin: '-20px -24px 20px -24px', borderRadius: '8px 8px 0 0' }}><UnlockOutlined /> {t('release') || 'Release Girvi'}</div>}
        onCancel={() => { setReleaseModal(false); setSelectedLoanNo(null); loadLoans(); }}
        closeIcon={<span style={{ color: '#fff', fontSize: '18px' }}>×</span>}
        footer={null}
        width={1000}
        destroyOnHidden
      >
        <GirviReleaseTab initialSearchNo={selectedLoanNo} />
      </Modal>

      <div style={{ position: 'absolute', top: '-9999px', left: '-9999px', width: '210mm', background: '#fff' }}>
        <GirviPrint ref={printRef} loan={printData} type="PATTI" />
      </div>

    </div>
  );
}
