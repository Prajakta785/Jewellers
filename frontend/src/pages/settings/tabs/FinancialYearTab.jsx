// src/pages/settings/tabs/FinancialYearTab.jsx
// Simple view — Current FY + All Years table + Lock previous FY
import React, { useEffect, useState } from 'react';
import { Card, Button, Table, Tag, message, Spin } from 'antd';
import { LockOutlined } from '@ant-design/icons';
import { settingsApi } from '../../../services/api';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

const statusColor = { Active: 'green', Closing: 'orange', Locked: 'default' };

export default function FinancialYearTab() {
  const { t } = useTranslation();
  const user    = useSelector((s) => s.auth.user);
  const isOwner = user?.roles?.some(r => r === 'OWNER');

  const [loading,    setLoading]    = useState(true);
  const [years,      setYears]      = useState([]);
  const [settings,   setSettings]   = useState(null);
  const [lockingFy,  setLockingFy]  = useState(false);

  const fetchData = () => {
    setLoading(true);
    Promise.all([
      settingsApi.get(),
      settingsApi.getFinancialYears().catch(() => ({ data: [] })),
    ]).then(([settRes, yearsRes]) => {
      setSettings(settRes.data || {});
      setYears(yearsRes.data || []);
    }).catch(() => message.error(t('errorLoadingData') || 'Data load करता आला नाही'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchData(); }, []);

  // Current FY — from backend or auto-calculate
  const currentFy = settings?.currentFyCode || (() => {
    const y = new Date().getMonth() >= 3 ? new Date().getFullYear() : new Date().getFullYear() - 1;
    return `${y}-${String(y + 1).slice(-2)}`;
  })();
  const fyStart    = parseInt(currentFy.split('-')[0]);
  const prevFy     = `${fyStart - 1}-${String(fyStart).slice(-2)}`;
  const prevLocked = settings?.lockedFinancialYears?.includes(prevFy);

  const handleLockFy = async () => {
    setLockingFy(true);
    try {
      await settingsApi.lockFy(prevFy);
      message.success(`${t('fy') || 'FY'} ${prevFy} ${t('lockedSuccessfully') || 'lock केला!'}`);
      fetchData();
    } catch { message.error(t('errorLocking') || 'Lock करता आला नाही'); }
    finally { setLockingFy(false); }
  };

  const yearCols = [
    { title: t('financialYear') || 'FY',     dataIndex: 'fy',     render: v => <b>{v}</b> },
    { title: t('period') || 'Period', dataIndex: 'period' },
    { title: t('status') || 'Status', dataIndex: 'status', render: v => <Tag color={statusColor[v] || 'default'} style={{ fontSize: 10 }}>{v}</Tag> },
    { title: t('access') || 'Access', dataIndex: 'access', render: v => <span style={{ fontSize: 11, color: '#666' }}>{v}</span> },
  ];

  if (loading) return <Spin style={{ display: 'block', marginTop: 40 }} />;

  return (
    <div>
      {/* Current FY */}
      <Card size="small" style={{ marginBottom: 10 }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ background: '#E8F5E9', borderRadius: 6, padding: '10px 16px', minWidth: 180 }}>
            <div style={{ fontSize: 10, color: '#666', marginBottom: 2 }}>{t('currentActiveFy') || 'Current Active FY'}</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: '#1B5E20' }}>{currentFy}</div>
            <div style={{ fontSize: 11, color: '#666' }}>01/04/{fyStart} {t('to') || 'ते'} 31/03/{fyStart + 1}</div>
          </div>
          <div style={{ background: '#FFF3E0', borderRadius: 6, padding: '10px 16px', minWidth: 180 }}>
            <div style={{ fontSize: 10, color: '#666', marginBottom: 2 }}>{t('status') || 'Status'}</div>
            <div style={{ fontSize: 14, fontWeight: 600, color: '#E65100' }}>{t('openEntriesAllowed') || 'Open — Entries Allowed'}</div>
            <div style={{ fontSize: 11, color: '#888', marginTop: 2 }}>
              {t('fyAutoStartNote', { nextFy: `${fyStart + 1}-${String(fyStart + 2).slice(-2)}` }) || `April ${fyStart + 1} मध्ये automatically चालू होईल`}
            </div>
          </div>
          <div style={{ background: '#f9f9f9', borderRadius: 6, padding: '10px 16px', minWidth: 180 }}>
            <div style={{ fontSize: 10, color: '#666', marginBottom: 2 }}>{t('previousFy') || 'Previous FY'}</div>
            <div style={{ fontSize: 14, fontWeight: 500 }}>{prevFy}</div>
            <Tag color={prevLocked ? 'default' : 'orange'} style={{ marginTop: 4, fontSize: 10 }}>
              {prevLocked ? (t('locked') || 'Locked') : (t('closing') || 'Closing')}
            </Tag>
          </div>
        </div>
      </Card>

      {/* All Financial Years */}
      <Card size="small" style={{ marginBottom: 10 }}
        title={<span style={{ fontSize: 12, fontWeight: 600 }}>{t('allFinancialYears') || 'All Financial Years'}</span>}
      >
        <Table scroll={{ x: true }} dataSource={years} columns={yearCols}
          rowKey="fy" pagination={false} size="small"
          locale={{ emptyText: t('noData') || 'No data' }} />
      </Card>

      {/* Lock Previous FY */}
      {isOwner && !prevLocked && (
        <Card size="small" style={{ borderColor: '#ffccc7' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 13 }}>{t('lockPreviousFyPrompt', { prevFy }) || `FY ${prevFy} Lock करायचा आहे का?`}</div>
              <div style={{ fontSize: 11, color: '#888', marginTop: 2 }}>
                {t('lockFyWarning') || 'Lock केल्यावर त्या वर्षातील entries बदलता येणार नाहीत. Lock करण्यापूर्वी CA ला confirm करा.'}
              </div>
            </div>
            <Button icon={<LockOutlined />} danger loading={lockingFy} onClick={handleLockFy}>
              {t('lockFyBtn', { prevFy }) || `Lock FY ${prevFy}`}
            </Button>
          </div>
        </Card>
      )}
      {prevLocked && (
        <div style={{ fontSize: 12, color: '#52c41a', padding: '8px 0' }}>
          ✅ {t('fyLockedMsg', { prevFy }) || `FY ${prevFy} locked आहे.`}
        </div>
      )}
    </div>
  );
}
