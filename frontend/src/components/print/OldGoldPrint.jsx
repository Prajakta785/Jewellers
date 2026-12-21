// src/components/print/OldGoldPrint.jsx
// Old Gold Exchange Receipt — printed right after an Old Gold entry is saved.
// Layout follows the same visual language as GirviPrint.jsx / SalesInvoicePrint.jsx.

import React, { forwardRef } from 'react';
import dayjs from 'dayjs';
import PrintHeader from './PrintHeader';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '../../utils/format';
import { toWordsMarathi, toWordsHindi } from '../../utils/numberToWords';

function toWordsEnglish(n) {
  const ones = ['','One','Two','Three','Four','Five','Six','Seven',
    'Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen',
    'Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
  const tens = ['','','Twenty','Thirty','Forty','Fifty',
    'Sixty','Seventy','Eighty','Ninety'];
  if (!n || n === 0) return 'Zero';
  n = Math.round(n);
  const crore = Math.floor(n / 10000000); n %= 10000000;
  const lakh  = Math.floor(n / 100000);   n %= 100000;
  const thou  = Math.floor(n / 1000);     n %= 1000;
  const hund  = Math.floor(n / 100);      n %= 100;
  const ten   = Math.floor(n / 10);
  const one   = n % 10;
  let w = '';
  if (crore) w += toWordsEnglish(crore) + ' Crore ';
  if (lakh)  w += toWordsEnglish(lakh)  + ' Lakh ';
  if (thou)  w += toWordsEnglish(thou)  + ' Thousand ';
  if (hund)  w += ones[hund]           + ' Hundred ';
  if (ten >= 2) w += tens[ten] + (one ? ' ' + ones[one] : '');
  else if (ten === 1 || one) w += ones[ten * 10 + one];
  return w.trim();
}

const OldGoldPrint = forwardRef(({ entry }, ref) => {
  const { t, i18n } = useTranslation();
  const lang = i18n.language || 'en';

  if (!entry) return null;

  const border = '1px solid #ddd';
  const fmt = v => `₹${formatNumber(Number(v || 0), lang, { minimumFractionDigits: 0 })}`;
  const grandTotal = Number(entry.exchangeValue || 0);

  return (
    <div
      ref={ref}
      style={{
        padding: '16px 18px',
        fontFamily: 'Noto Sans Devanagari, Noto Serif, Arial, sans-serif',
        fontSize: 11, color: '#1a1a1a', maxWidth: 794,
        background: '#fff',
      }}
    >
      {/* ── HEADER ─────────────────────────────────────────────── */}
      <PrintHeader
        docType={t('oldGoldExchangeReceipt', 'Old Gold Exchange Receipt')}
        docNumber={entry.entryNumber}
        docDate={entry.entryDate ? dayjs(entry.entryDate).format('DD/MM/YYYY') : dayjs().format('DD/MM/YYYY')}
      />

      {/* ── META BAR ───────────────────────────────────────────── */}
      <div style={{
        display: 'flex', justifyContent: 'space-between',
        background: '#f9f9f9', border: '1px solid #000000',
        borderRadius: 4, padding: '6px 12px', marginBottom: 12, fontSize: 11,
      }}>
        <span><b>{t('entryNumber')}:</b> <b style={{ color: '#000', fontSize: 12 }}>{entry.entryNumber}</b></span>
        <span><b>{t('date')}:</b> {entry.entryDate ? dayjs(entry.entryDate).format('DD/MM/YYYY') : '—'}</span>
        <span><b>{t('status', 'Status')}:</b> {entry.status === 'SETTLED_CASH' ? t('payCash', 'Pay Cash') : t('keepAsCredit', 'Keep as Credit')}</span>
      </div>

      {/* ── CUSTOMER DETAILS ───────────────────────────────────── */}
      <div style={{ border, borderRadius: 3, overflow: 'hidden', marginBottom: 8 }}>
        <div style={{
          background: '#f5f5f5', color: '#000', borderBottom: '1px solid #333',
          fontSize: 9, fontWeight: 700, letterSpacing: 1,
          padding: '3px 8px', textTransform: 'uppercase',
        }}>
          {t('customerDetails')}
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11, padding: 10 }}>
          <tbody>
            <tr>
              <td style={{ color: '#555', width: 120, padding: '6px 10px', fontWeight: 600 }}>{t('customerName2')}</td>
              <td style={{ padding: '6px 10px' }}>: <b style={{ fontSize: 13 }}>{entry.customerName || '—'}</b></td>
            </tr>
            <tr>
              <td style={{ color: '#555', padding: '6px 10px', fontWeight: 600 }}>{t('mobile2')}</td>
              <td style={{ padding: '6px 10px' }}>: {entry.customerMobile || '—'}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* ── ITEM / EXCHANGE DETAILS ────────────────────────────── */}
      <div style={{ border, borderRadius: 3, overflow: 'hidden', marginBottom: 8 }}>
        <div style={{
          background: '#000000', color: '#fff',
          fontSize: 9, fontWeight: 700, letterSpacing: 1,
          padding: '3px 8px', textTransform: 'uppercase',
        }}>
          {t('oldGoldExchangeTitle')}
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
          <tbody>
            {[
              [t('itemDesc'), entry.itemDescription],
              [t('purity'), entry.purity ? (String(entry.purity).startsWith('SILVER_') ? `Silver ${String(entry.purity).replace('SILVER_', '')}` : entry.purity) : null],
              [t('grossWeight'), entry.grossWeight != null ? `${entry.grossWeight}g` : null],
              [t('stoneWeightOG'), entry.stoneWeight != null ? `${entry.stoneWeight}g` : '0g'],
              [t('metalWeight'), entry.metalWeight != null ? `${entry.metalWeight}g` : null],
              [t('meltingLossP'), entry.meltingLossPercent != null ? `${entry.meltingLossPercent}%` : null],
              [t('purityDeductP'), entry.purityDeductionPercent != null ? `${entry.purityDeductionPercent}%` : null],
              [t('pureMetalWeight'), entry.pureMetalWeight != null ? `${Number(entry.pureMetalWeight).toFixed(3)}g` : null],
              [t('goldRatePerGram'), entry.goldRatePerGram != null ? fmt(entry.goldRatePerGram) + '/g' : null],
            ].filter(([, v]) => v != null && v !== '').map(([label, value], i) => (
              <tr key={i} style={{ background: i % 2 === 0 ? '#fff' : '#fafafa' }}>
                <td style={{ color: '#555', padding: '5px 10px', width: 220, fontWeight: 600 }}>{label}</td>
                <td style={{ padding: '5px 10px' }}>: {value}</td>
              </tr>
            ))}
            <tr style={{ borderTop: '1px solid #333', background: '#f5f5f5', fontWeight: 700, fontSize: 13 }}>
              <td style={{ padding: '7px 10px', color: '#000' }}>{t('exchangeValue')}</td>
              <td style={{ padding: '7px 10px', color: '#000' }}>: {fmt(grandTotal)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {entry.remarks && (
        <div style={{ border, borderRadius: 3, padding: '6px 10px', marginBottom: 8, fontSize: 11 }}>
          <b style={{ color: '#555' }}>{t('remarks')}:</b> {entry.remarks}
        </div>
      )}

      {/* ── TOTAL IN WORDS ─────────────────────────────────────── */}
      <div style={{ border, padding: '4px 7px', borderRadius: 2, fontSize: 10, marginBottom: 12 }}>
        <span style={{ color: '#555', fontWeight: 600 }}>{t('totalInWords', 'Total Amount in Words')}: </span>
        <b>₹ {lang === 'mr' ? toWordsMarathi(grandTotal) + ' रुपये मात्र' : (lang === 'hi' ? toWordsHindi(grandTotal) + ' रुपये मात्र' : toWordsEnglish(grandTotal) + ' Rupees Only')}</b>
      </div>

      {/* ── SIGNATURES ──────────────────────────────────────────── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 10 }}>
        <div style={{ textAlign: 'center', fontSize: 10 }}>
          <div style={{ height: 36 }} />
          <div style={{ borderTop: '1px solid #999', width: 150, margin: '0 auto' }} />
          <div style={{ color: '#555', marginTop: 3 }}>{t('customerSignatureThumb', 'Customer Signature/Thumb')}</div>
          <div style={{ color: '#555' }}>({entry.customerName || '—'})</div>
        </div>
        <div style={{ textAlign: 'center', fontSize: 10 }}>
          <div style={{ height: 36 }} />
          <div style={{ borderTop: '1px solid #999', width: 170, margin: '0 auto' }} />
          <div style={{ color: '#555', marginTop: 3 }}>{t('authSignStamp', 'Authorized Sign + Stamp')}</div>
          <div style={{ color: '#888', fontStyle: 'italic', fontSize: 9 }}>
            {t('date')}: {dayjs().format('DD/MM/YYYY')}
          </div>
        </div>
      </div>

      {/* ── FOOTER ──────────────────────────────────────────────── */}
      <div style={{ textAlign: 'center', marginTop: 8, fontSize: 9, color: '#aaa', borderTop: '0.5px solid #eee', paddingTop: 4 }}>
        {t('computerGeneratedDoc', 'This is a computer generated document.')}
      </div>

      <style>{`
        @media print {
          body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        }
      `}</style>
    </div>
  );
});

OldGoldPrint.displayName = 'OldGoldPrint';
export default OldGoldPrint;
