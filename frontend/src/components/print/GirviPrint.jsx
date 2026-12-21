// src/components/print/GirviPrint.jsx
// Layout: Sales Invoice (InvoicePrint.jsx) style
// Photos: Customer Photo + Jewellery Item Photos only in print
// Aadhaar + PAN: only text in table (NO photo in print)
// Types: PATTI | JAMA | RELEASE | NOC | TRANSFER

import React, { forwardRef, useState, useEffect } from 'react';
import dayjs from 'dayjs';
import PrintHeader from './PrintHeader';
import { useTranslation } from 'react-i18next';
import { useItemName } from '../../hooks/useLocalizedField';
import { useCustomerName, useLocalizedField, useTranslateDescription } from '../../hooks/useLocalizedField';
import { crmApi } from '../../services/api';
import { formatNumber } from '../../utils/format';
import { toWordsMarathi, toWordsHindi } from '../../utils/numberToWords';

// ── Number → Indian words ─────────────────────────────────────────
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

const GirviPrint = forwardRef(({ loan, type = 'PATTI', customer, customerLookup }, ref) => {
  const { t, i18n } = useTranslation();
  const lang = i18n.language || 'en';
  const getCustomerName = useCustomerName();
  const lf = useLocalizedField();
  const translateDesc = useTranslateDescription();
  const [fetchedCustomer, setFetchedCustomer] = useState(null);

  useEffect(() => {
    if (!customer && (!customerLookup || !customerLookup[loan?.customerMobile]) && loan?.customerMobile) {
      crmApi.findByMobile(loan.customerMobile)
        .then(res => {
          if (res.data) setFetchedCustomer(res.data);
        })
        .catch(err => console.warn('Print customer fetch failed:', err));
    }
  }, [loan?.customerMobile, customer, customerLookup]);

  if (!loan) return null;

  const cust = customer || (customerLookup && loan.customerMobile ? customerLookup[loan.customerMobile] : null) || fetchedCustomer;
  const customerName = cust ? getCustomerName(cust) : (lf(loan, 'customerName') || '—');
  const customerAddress = cust ? [lf(cust, 'addressLine1'), lf(cust, 'addressLine2'), lf(cust, 'area'), lf(cust, 'city'), lf(cust, 'taluka'), lf(cust, 'district'), cust.pincode].filter(Boolean).join(', ') : translateDesc(loan.customerAddress) || loan.customerAddress;
  const customerCity = cust ? lf(cust, 'city') : loan.city;

  const border = '1px solid #ddd';

  const docLabels = {
    PATTI:    t('girviPatti', 'Girvi Patti'),
    JAMA:     t('jamaReceipt', 'Jama Receipt'),
    RELEASE:  t('releaseReceipt', 'Release Receipt'),
    NOC:      t('noc', 'NOC'),
    TRANSFER: t('transferDeed', 'Transfer Deed'),
  };

  const items      = loan.pledgedItems || loan.items || [];
  const today      = dayjs();
  const loanDate   = loan.loanDate ? dayjs(loan.loanDate) : today;
  const releaseDate = (type === 'RELEASE' && loan.releaseDate)
    ? dayjs(loan.releaseDate)
    : (type === 'RELEASE' && loan.updatedAt) ? dayjs(loan.updatedAt) : today;
  const calcDate   = type === 'RELEASE' ? releaseDate : today;
  const daysElapsed = calcDate.diff(loanDate, 'day');
  const monthsElapsed = daysElapsed / 30;
  const rate       = parseFloat(loan.interestRatePercent || 2);
  const principal  = parseFloat(loan.loanAmount || 0);

  const calcInterest = loan.totalInterest != null
    ? parseFloat(loan.totalInterest)
    : Math.round(principal * rate * monthsElapsed / 100);

  const payments   = loan.payments || [];
  const paidInterest  = payments.reduce((s, p) => s + parseFloat(p.interestPaid  || 0), 0);
  const paidPrincipal = payments.reduce((s, p) => s + parseFloat(p.principalPaid || 0), 0);
  const totalPaidAmt  = paidPrincipal + paidInterest;

  // Release: use amountReceived if available
  const releaseAmt    = parseFloat(loan.amountReceived || 0);
  const outInterest   = Math.max(calcInterest - paidInterest, 0);
  const outPrincipal  = Math.max(principal   - paidPrincipal, 0);
  const totalDue      = outPrincipal + outInterest;

  // Grand total depending on type
  const grandTotal = type === 'RELEASE'
    ? (releaseAmt > 0 ? releaseAmt : totalDue)
    : type === 'JAMA'
    ? parseFloat(loan.paymentAmount || 0)
    : totalDue;

  const totalMktValue = items.reduce((s, i) => s + parseFloat(i.marketValue || 0), 0);
  const totalNetWt    = items.reduce((s, i) => s + parseFloat(i.netWeight   || 0), 0);

  const thStyle = {
    background: '#f5f5f5', color: '#000',
    padding: '6px 5px', fontSize: 10, fontWeight: 700,
    border, borderBottom: '1px solid #333', whiteSpace: 'nowrap', textAlign: 'center', textTransform: 'uppercase', letterSpacing: 0.5
  };
  const tdStyle = { padding: '5px', fontSize: 11, border, verticalAlign: 'middle' };
  const tdR     = { ...tdStyle, textAlign: 'right' };
  const tdC     = { ...tdStyle, textAlign: 'center' };
  const fmt     = v => `₹${formatNumber(Number(v || 0), lang, { minimumFractionDigits: 0  })}`;

  // No empty rows — only actual item rows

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
        docType={docLabels[type] || 'Girvi Patti'}
        docNumber={loan.loanNumber}
        docDate={loan.loanDate ? dayjs(loan.loanDate).format('DD/MM/YYYY') : dayjs().format('DD/MM/YYYY')}
      />

      {/* ── LOAN META BAR ──────────────────────────────────────── */}
      <div style={{
        display: 'flex', justifyContent: 'space-between',
        background: '#f9f9f9', border: `1px solid #000000`,
        borderRadius: 4, padding: '6px 12px', marginBottom: 12, fontSize: 11,
      }}>
        <span><b>{t('girviNo2')}:</b> <b style={{ color: '#000', fontSize: 12 }}>{loan.loanNumber}</b></span>
        <span><b>{t('date')}:</b> {loan.loanDate ? dayjs(loan.loanDate).format('DD/MM/YYYY') : '—'}</span>
        {loan.dueDate && (
          <span><b>{t('dueDate2', 'Due Date')}:</b> <b style={{ color: '#c62828' }}>{dayjs(loan.dueDate).format('DD/MM/YYYY')}</b></span>
        )}
        <span><b>{t('branch')}:</b> {loan.branch || t('mainBranch', 'Main Branch')}</span>
        <span><b>{t('type')}:</b> {loan.girviType || t('regular', 'REGULAR')}</span>
      </div>

      {/* ── CUSTOMER DETAILS + CUSTOMER PHOTO ─────────────────── */}
      <div style={{
        display: 'flex', gap: 10, marginBottom: 8,
        border, borderRadius: 3, overflow: 'hidden',
      }}>
        {/* Section header */}
        <div style={{ display: 'none' }} />

        {/* Left: label-value table */}
        <div style={{ flex: 1, padding: '0 0 0 0' }}>
          {/* Colored section title */}
          <div style={{
            background: '#f5f5f5', color: '#000', borderBottom: '1px solid #333',
            fontSize: 9, fontWeight: 700, letterSpacing: 1,
            padding: '3px 8px', textTransform: 'uppercase',
          }}>
            {t('customerDetails')}
          </div>

          {/* Two-column layout: left photo + right details */}
          <div style={{ display: 'flex', padding: 10, gap: 16, alignItems: 'center' }}>
            {/* Customer Photo ONLY */}
            {loan.customerPhotoBase64 && (
              <div style={{ flexShrink: 0, textAlign: 'center' }}>
                <img
                  src={loan.customerPhotoBase64}
                  alt="Customer"
                  style={{
                    width: 90, height: 100, objectFit: 'cover',
                    border: `1px solid #000`,
                    borderRadius: 4, padding: 2
                  }}
                />
                <div style={{ fontSize: 9, color: '#666', marginTop: 4, fontWeight: 600 }}>{t('customerPhoto', 'Customer Photo')}</div>
              </div>
            )}

            {/* Details */}
            <table style={{ flex: 1, borderCollapse: 'collapse', fontSize: 11 }}>
              <tbody>
                {[
                  [t('customerName2'),        <b style={{ fontSize: 13, color: '#000' }}>{customerName}</b>],
                  [t('fatherHusbandName'),      lf(loan, 'fatherHusbandName') !== loan.fatherHusbandName ? lf(loan, 'fatherHusbandName') : translateDesc(loan.fatherHusbandName)],
                  [t('mobile2'),            loan.customerMobile],
                  [t('gender'),              lf(loan, 'gender') !== loan.gender ? lf(loan, 'gender') : translateDesc(loan.gender)],
                  [t('dateOfBirth'),         loan.dateOfBirth ? dayjs(loan.dateOfBirth).format('DD/MM/YYYY') : null],
                  [t('occupation'),           lf(loan, 'occupation') !== loan.occupation ? lf(loan, 'occupation') : translateDesc(loan.occupation)],
                  [t('address2'),             customerAddress],
                  [t('cityStatePincode'),      [(lf(loan, 'city') !== loan.city ? lf(loan, 'city') : translateDesc(customerCity || loan.city)), loan.pincode].filter(Boolean).join(' — ') || null],
                  [t('aadhaarNo'),         loan.aadhaarNo ? `XXXX-XXXX-${String(loan.aadhaarNo).slice(-4)}` : null],
                  [t('secondIdType'),     loan.secondIdType],
                  [t('disbursementMode'),   translateDesc(loan.disbursementMode)],
                  [t('lockerNo'),      [loan.lockerNo, loan.packetNo].filter(Boolean).join(' / ') || null],
                  [t('processingFee'),      loan.processingFee ? fmt(loan.processingFee) : null],
                  [t('narration2'),              loan.remarks],
                ].filter(([, v]) => v != null && v !== '' && v !== false).map(([label, value], i) => (
                  <tr key={i}>
                    <td style={{ color: '#555', whiteSpace: 'nowrap', padding: '2px 0', width: 120, verticalAlign: 'top', fontWeight: 600 }}>
                      {label}
                    </td>
                    <td style={{ padding: '2px 4px' }}>
                      : {value}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ── PLEDGED JEWELLERY TABLE ────────────────────────────── */}
      <div style={{ border, borderRadius: 3, overflow: 'hidden', marginBottom: 8 }}>
        <div style={{
          background: '#000000', color: '#fff',
          fontSize: 9, fontWeight: 700, letterSpacing: 1,
          padding: '3px 8px', textTransform: 'uppercase',
        }}>
          {t('jewelleryPledged')}
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={{ ...thStyle, width: '4%' }}>{t('srNo', '#')}</th>
              <th style={{ ...thStyle, width: '10%' }}>{t('photo', 'Photo')}</th>
              <th style={{ ...thStyle, textAlign: 'left', width: '22%' }}>{t('itemDesc', 'Item Description')}</th>
              <th style={{ ...thStyle, width: '8%' }}>{t('purity', 'Purity')}</th>
              <th style={{ ...thStyle, width: '10%' }}>{t('grossWtG', 'Gross Wt (g)')}</th>
              <th style={{ ...thStyle, width: '9%' }}>{t('stoneWtG', 'Stone Wt (g)')}</th>
              <th style={{ ...thStyle, width: '9%' }}>{t('netGoldG', 'Net Gold (g)')}</th>
              <th style={{ ...thStyle, width: '14%' }}>{t('marketValue', 'Market Value')} ₹</th>
              <th style={{ ...thStyle, width: '14%' }}>{t('loanValue', 'Loan Value')} ₹</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, i) => (
              <tr key={i} style={{ background: i % 2 === 0 ? '#fff' : '#fafafa' }}>
                <td style={tdC}>{i + 1}</td>
                {/* Jewellery photo — shows in print */}
                <td style={{ ...tdC, padding: 3 }}>
                  {item.itemPhotoBase64
                    ? (
                      <img
                        src={item.itemPhotoBase64}
                        alt={item.itemDescription || ''}
                        style={{ width: 46, height: 46, objectFit: 'cover', borderRadius: 3, border: `1px solid #ddd` }}
                      />
                    )
                    : <div style={{ width: 46, height: 46, background: '#f5f5f5', borderRadius: 3, border: '1px dashed #ccc', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 8, color: '#bbb' }}>{t('na', 'N/A')}</div>
                  }
                </td>
                <td style={{ ...tdStyle, textAlign: 'left' }}><b>{translateDesc(item.itemDescription)}</b></td>
                <td style={tdC}>{item.purity || '—'}</td>
                <td style={tdR}>{item.grossWeight ? `${item.grossWeight}g` : '—'}</td>
                <td style={tdR}>{item.stoneWeight ? `${item.stoneWeight}g` : '0g'}</td>
                <td style={{ ...tdR, fontWeight: 700 }}>{item.netWeight ? `${item.netWeight}g` : '—'}</td>
                <td style={tdR}>{fmt(item.marketValue)}</td>
                <td style={{ ...tdR, color: '#000', fontWeight: 700 }}>
                  {fmt(item.loanValue || Math.round((item.marketValue || 0) * 0.75))}
                </td>
              </tr>
            ))}
            {/* No empty rows */}
            {/* Totals row */}
            <tr style={{ background: '#f5f5f5', fontWeight: 700 }}>
              <td colSpan={4} style={{ ...tdStyle, textAlign: 'right', borderTop: '1px solid #333' }}>{t('total')} ({items.length} {t('items')})</td>
              <td style={{...tdR, borderTop: '1px solid #333'}}>{items.reduce((s, i) => s + parseFloat(i.grossWeight || 0), 0).toFixed(3)}g</td>
              <td style={{...tdR, borderTop: '1px solid #333'}}>{items.reduce((s, i) => s + parseFloat(i.stoneWeight || 0), 0).toFixed(3)}g</td>
              <td style={{ ...tdR, fontWeight: 700, borderTop: '1px solid #333' }}>{totalNetWt.toFixed(3)}g</td>
              <td style={{...tdR, borderTop: '1px solid #333'}}>{fmt(totalMktValue)}</td>
              <td style={{ ...tdR, color: '#000', borderTop: '1px solid #333' }}>
                {fmt(items.reduce((s, i) => s + parseFloat(i.loanValue || Math.round((i.marketValue || 0) * 0.75) || 0), 0))}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* ── LOAN TERMS (left) + INTEREST & BALANCE (right) ────── */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>

        {/* Loan Terms */}
        <div style={{ flex: 1, border, borderRadius: 3, overflow: 'hidden' }}>
          <div style={{ background: '#f5f5f5', color: '#000', borderBottom: '1px solid #333', fontSize: 9, fontWeight: 700, letterSpacing: 1, padding: '3px 8px', textTransform: 'uppercase' }}>
            {t('loanTerms')}
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 10, padding: 4 }}>
            <tbody>
              {[
                [t('goldRateAtLoan'), loan.goldRateAtLoan
                  ? `${fmt(loan.goldRateAtLoan)}/g = ${fmt(loan.goldRateAtLoan * 10)}/10g (22K)`
                  : null],
                [t('marketValue'),  fmt(totalMktValue)],
                [t('loanAmount'),   <b style={{ fontSize: 12, color: '#000000' }}>{fmt(principal)}</b>],
                [t('interestRate'),     `${rate}% ${t('perMonth', 'per month')} (${loan.interestType === 'COMPOUND' ? t('compoundInterest') : t('simpleInterest')})`],
                [t('loanPeriod'), loan.loanPeriodMonths ? `${loan.loanPeriodMonths} ${t('months')}` : null],
                [t('girviDate'),  loan.loanDate ? dayjs(loan.loanDate).format('DD/MM/YYYY') : null],
                [t('dueDate3'),   loan.dueDate  ? dayjs(loan.dueDate).format('DD/MM/YYYY') : null],
              ].filter(([, v]) => v != null).map(([l, v], i) => (
                <tr key={i}>
                  <td style={{ color: '#555', padding: '2px 6px', whiteSpace: 'nowrap' }}>{l}</td>
                  <td style={{ padding: '2px 6px' }}>: {v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Interest & Balance */}
        <div style={{ flex: 1, border, borderRadius: 3, overflow: 'hidden' }}>
          <div style={{ background: '#000000', color: '#fff', fontSize: 9, fontWeight: 700, letterSpacing: 1, padding: '3px 8px', textTransform: 'uppercase' }}>
            {t('interestAndBalance', 'Interest & Balance')}
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
            <tbody>
              <tr>
                <td style={{ padding: '3px 8px', color: '#555' }}>{t('principalAmt', 'Principal Amount')}</td>
                <td style={{ textAlign: 'right', padding: '3px 8px' }}>{fmt(principal)}</td>
              </tr>
              <tr>
                <td style={{ padding: '3px 8px', color: '#555' }}>
                  {t('interest')} ({daysElapsed} {t('days', 'days')} / {monthsElapsed.toFixed(1)} {t('months', 'months')})
                </td>
                <td style={{ textAlign: 'right', padding: '3px 8px', color: '#c62828' }}>{fmt(calcInterest)}</td>
              </tr>
              {paidPrincipal > 0 && (
                <tr>
                  <td style={{ padding: '3px 8px', color: '#555' }}>{t('paidPrincipal', 'Paid Principal')}</td>
                  <td style={{ textAlign: 'right', padding: '3px 8px', color: '#2e7d32' }}>− {fmt(paidPrincipal)}</td>
                </tr>
              )}
              {paidInterest > 0 && (
                <tr>
                  <td style={{ padding: '3px 8px', color: '#555' }}>{t('paidInterest', 'Paid Interest')}</td>
                  <td style={{ textAlign: 'right', padding: '3px 8px', color: '#2e7d32' }}>− {fmt(paidInterest)}</td>
                </tr>
              )}
              {type === 'JAMA' && loan.paymentAmount > 0 && (
                <tr style={{ background: '#f6ffed' }}>
                  <td style={{ padding: '3px 8px', color: '#237804', fontWeight: 600 }}>{t('todayJama', 'Today Jama')}</td>
                  <td style={{ textAlign: 'right', padding: '3px 8px', color: '#237804', fontWeight: 700 }}>{fmt(loan.paymentAmount)}</td>
                </tr>
              )}
              {type === 'RELEASE' && releaseAmt > 0 && (
                <tr style={{ background: '#f6ffed' }}>
                  <td style={{ padding: '3px 8px', color: '#237804', fontWeight: 600 }}>{t('amountPaidForRelease', 'Amount Paid for Release')}</td>
                  <td style={{ textAlign: 'right', padding: '3px 8px', color: '#237804', fontWeight: 700 }}>{fmt(releaseAmt)}</td>
                </tr>
              )}
              <tr style={{ borderTop: `1px solid #333`, background: '#f5f5f5', fontWeight: 700, fontSize: 13 }}>
                <td style={{ padding: '5px 8px', color: '#000' }}>
                  {type === 'RELEASE' ? t('totalRecovered', 'Total Recovered') : type === 'JAMA' ? t('balanceAfterJama', 'Balance After Jama') : t('totalDue')}
                </td>
                <td style={{ textAlign: 'right', padding: '5px 8px', color: '#000' }}>
                  {type === 'RELEASE'
                    ? fmt(releaseAmt > 0 ? releaseAmt : totalDue)
                    : type === 'JAMA'
                    ? fmt(Math.max(totalDue - parseFloat(loan.paymentAmount || 0), 0))
                    : fmt(totalDue)
                  }
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* ── PAYMENT HISTORY ─────────────────────────────────────── */}
      {payments.length > 0 && (
        <div style={{ border, borderRadius: 3, overflow: 'hidden', marginBottom: 8 }}>
          <div style={{ background: '#f5f5f5', color: '#000', borderBottom: '1px solid #333', fontSize: 9, fontWeight: 700, letterSpacing: 1, padding: '3px 8px', textTransform: 'uppercase' }}>
            {t('jamaHistory')}
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 10 }}>
            <thead>
              <tr>
                {[t('date'), t('type'), t('interestPaid', 'Interest Paid'), t('principalPaid', 'Principal Paid'), t('totalPaid'), t('paymentMode'), t('receiptNo2')].map(h => (
                  <th key={h} style={{ ...thStyle, background: '#f5f5f5', color: '#000', textAlign: h === 'प्रकार' ? 'left' : 'center' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {payments.map((p, i) => (
                <tr key={i} style={{ background: i % 2 === 0 ? '#fff' : '#fafafa' }}>
                  <td style={tdC}>{p.paymentDate ? dayjs(p.paymentDate).format('DD/MM/YY') : '—'}</td>
                  <td style={tdStyle}>{p.jamaType ? t(p.jamaType, p.jamaType) : t('payment', 'Payment')}</td>
                  <td style={tdR}>{fmt(p.interestPaid)}</td>
                  <td style={tdR}>{fmt(p.principalPaid)}</td>
                  <td style={{ ...tdR, fontWeight: 700 }}>{fmt(p.totalPaid)}</td>
                  <td style={tdC}>{p.paymentMode || '—'}</td>
                  <td style={tdC}>{p.receiptNumber || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ── NOC TEXT ──────────────────────────────────────────────── */}
      {type === 'NOC' && (
        <div style={{ border, padding: 12, borderRadius: 3, marginBottom: 8, fontSize: 11, lineHeight: 2 }}>
          {t('nocText1', 'This is to certify that Mr/Mrs')} <b>{customerName}</b> {t('nocText2', 'has received all jewellery pledged under Loan No')}{' '}
          <b>{loan.loanNumber}</b> {t('nocText3', 'on date')} {dayjs().format('DD/MM/YYYY')} {t('nocText4', 'The loan is fully repaid and we have no remaining claims regarding this loan.')}
        </div>
      )}

      {/* ── TOTAL IN WORDS + T&C ────────────────────────────────── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
        <div style={{ flex: 1 }}>
          <div style={{ border, padding: '4px 7px', borderRadius: 2, fontSize: 10 }}>
            <span style={{ color: '#555', fontWeight: 600 }}>{t('totalInWords', 'Total Amount in Words')}: </span>
            <b>₹ {lang === 'mr' ? toWordsMarathi(grandTotal) + ' रुपये मात्र' : (lang === 'hi' ? toWordsHindi(grandTotal) + ' रुपये मात्र' : toWordsEnglish(grandTotal) + ' Rupees Only')}</b>
          </div>
        </div>
        <table style={{ fontSize: 11, borderCollapse: 'collapse', minWidth: 220 }}>
          <tbody>
            <tr style={{ background: '#f5f5f5', fontWeight: 700, fontSize: 13 }}>
              <td style={{ ...tdStyle, color: '#000' }}>
                {type === 'RELEASE' ? t('totalRecovered', 'Total Recovered') : type === 'JAMA' ? t('todayJama', 'Today Jama') : t('totalDue')}
              </td>
              <td style={{ ...tdR, color: '#000', fontSize: 13, fontWeight: 700 }}>{fmt(grandTotal)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* ── T&C ─────────────────────────────────────────────────── */}
      <div style={{ fontSize: 9, color: '#555', border, padding: '4px 6px', borderRadius: 2, marginBottom: 10 }}>
        {t('girviTerms', 'Terms & Conditions: 1) Interest charged monthly. 2) Penalty interest applies if not released within 15 days of expiry. 3) We are responsible for safekeeping. 4) Not responsible for lost receipts — must present KYC in person.')}
      </div>

      {/* ── SIGNATURES ──────────────────────────────────────────── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 10 }}>
        <div style={{ textAlign: 'center', fontSize: 10 }}>
          <div style={{ height: 36 }} />
          <div style={{ borderTop: '1px solid #999', width: 150, margin: '0 auto' }} />
          <div style={{ color: '#555', marginTop: 3 }}>{t('customerSignatureThumb', 'Customer Signature/Thumb')}</div>
          <div style={{ color: '#555' }}>({customerName})</div>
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

GirviPrint.displayName = 'GirviPrint';
export default GirviPrint;
