// src/components/print/PrintHeader.jsx
import React from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

export default function PrintHeader({ docType = '', docNumber = '', docDate = '' }) {
  const settings   = useSelector((s) => s.settings?.data || {});
  const { t, i18n } = useTranslation();
  const lang       = i18n.language || 'en';
  const brandColor = settings.brandColor || '#B8860B';

  const shopNameLocal =
    lang === 'mr' ? (settings.shopNameMarathi || settings.shopName) :
    lang === 'hi' ? (settings.shopNameHindi   || settings.shopName) :
    settings.shopName;
  const shopNameEn    = settings.shopName || 'Jewellery Store';
  const showBothNames = shopNameLocal && shopNameLocal !== shopNameEn;

  const taglineLocal =
    lang === 'mr' ? (settings.taglineMarathi || settings.tagline || '') :
    lang === 'hi' ? (settings.taglineHindi   || settings.tagline || '') :
    (settings.tagline || '');

  const ownerNameLocal = 
    lang === 'mr' ? (settings.ownerNameMarathi || settings.ownerName) :
    lang === 'hi' ? (settings.ownerNameHindi   || settings.ownerName) :
    settings.ownerName;

  const getLoc = (en, mr, hi) => {
    if (lang === 'mr') return mr || en;
    if (lang === 'hi') return hi || en;
    return en;
  };

  return (
    <div style={{
      marginBottom: 10,
      fontFamily: 'Noto Sans Devanagari, Arial, sans-serif',
      paddingBottom: 8,
    }}>
      {/* Royal Maroon & Gold Header Banner */}
      <div style={{
        background: '#4a0e17',
        color: '#ffffff',
        padding: '14px 18px',
        borderBottom: '3px solid #c59b38',
        borderRadius: '4px 4px 0 0',
        WebkitPrintColorAdjust: 'exact',
        printColorAdjust: 'exact',
      }}>
        {/* Top row: Logo, Shop Name, Doc Type label */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          {/* Logo — left */}
          <div style={{ minWidth: 52 }}>
            {settings.logoUrl
              ? <img src={settings.logoUrl} alt="logo" style={{ height: 44, objectFit: 'contain', background: '#fff', padding: 2, borderRadius: 4 }} />
              : <div style={{ width: 44, height: 44, borderRadius: 8, border: '1px solid rgba(212, 175, 55, 0.5)', background: 'rgba(212, 175, 55, 0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#d4af37" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M6 3h12l4 6-10 13L2 9z" />
                    <path d="M2 9h20" />
                    <path d="M12 22L8 9l4-6 4 6-4 13z" />
                  </svg>
                </div>
            }
          </div>

          {/* Shop name — center */}
          <div style={{ textAlign: 'center', flex: 1, padding: '0 8px' }}>
            <div style={{ fontSize: 20, fontWeight: 700, lineHeight: 1.2, color: '#d4af37', letterSpacing: 0.8 }}>{shopNameLocal || shopNameEn}</div>
            {showBothNames && <div style={{ fontSize: 13, opacity: 0.85 }}>{shopNameEn}</div>}
          </div>

          {/* Tagline + Tax Invoice label + BIS badge — right */}
          <div style={{ textAlign: 'right', minWidth: 90 }}>
            {taglineLocal && (
              <div style={{ fontSize: 11, fontWeight: 600, color: '#444', fontStyle: 'italic', marginBottom: 4 }}>
                {taglineLocal}
              </div>
            )}
            <div style={{ fontSize: 11, fontWeight: 600, border: '1px solid #333', color: '#000', borderRadius: 3, padding: '2px 6px', display: 'inline-block', textTransform: 'uppercase' }}>
              {t(docType) || docType || 'Tax Invoice'}
            </div>
            {settings.bisLicenseNo && (
              <div style={{ fontSize: 9, marginTop: 3, opacity: 0.85, fontWeight: 600 }}>BIS ✓ Hallmark</div>
            )}
          </div>
        </div>

        {/* Middle row: Address & Contact */}
        <div style={{ textAlign: 'center', fontSize: 10, lineHeight: 1.5, marginTop: 8, paddingTop: 6, borderTop: '1px solid #ddd' }}>
          <div style={{ fontWeight: 500 }}>
            {[getLoc(settings.addressLine1, settings.addressLine1Marathi, settings.addressLine1Hindi), 
              getLoc(settings.addressLine2, settings.addressLine2Marathi, settings.addressLine2Hindi), 
              getLoc(settings.area, settings.areaMarathi, settings.areaHindi)].filter(Boolean).join(', ')}
            {(settings.city || settings.state || settings.pincode) && (
              <>, {[getLoc(settings.city, settings.cityMarathi, settings.cityHindi), 
                   getLoc(settings.district, settings.districtMarathi, settings.districtHindi), 
                   getLoc(settings.state, settings.stateMarathi, settings.stateHindi), 
                   settings.pincode].filter(Boolean).join(', ')}</>
            )}
          </div>
          <div style={{ opacity: 0.9, marginTop: 2, fontSize: 11 }}>
            {ownerNameLocal && <span style={{ fontWeight: 700, marginRight: 6 }}>{ownerNameLocal}</span>}
            {settings.mobile && <span style={{ marginRight: 8 }}>(मो. {settings.mobile})</span>}
            {settings.alternateMobile && <span style={{ marginRight: 8 }}>(मो. {settings.alternateMobile})</span>}
            {settings.email && <span>(Email: {settings.email})</span>}
          </div>
          <div style={{ opacity: 0.9, marginTop: 2 }}>
            {settings.gstin      && <span style={{ marginRight: 8 }}><b>GSTIN: {settings.gstin}</b></span>}
            {settings.bisLicenseNo && <span>BIS: {settings.bisLicenseNo}</span>}
          </div>
        </div>

        {/* Bottom row: Invoice No & Date */}
        {(docNumber || docDate) && (
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginTop: 6, paddingTop: 6, borderTop: '1px solid #ddd' }}>
            <div>{docNumber && <span><b>{t('invoiceNo')}:</b> {docNumber}</span>}</div>
            <div>{docDate   && <span><b>{t('date')}:</b> {docDate}</span>}</div>
          </div>
        )}
      </div>
    </div>
  );
}
