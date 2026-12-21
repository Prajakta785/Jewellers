import React, { forwardRef } from 'react';
import dayjs from 'dayjs';
import PrintHeader from './PrintHeader';
import { useTranslation } from 'react-i18next';
import { useItemName } from '../../hooks/useLocalizedField';
import { useSelector } from 'react-redux';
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

const SalesInvoicePrint = forwardRef(({ invoice }, ref) => {

  const { t, i18n } = useTranslation();
  const getItemName = useItemName();
  const lang = i18n.language || 'en';
  const settings = useSelector((s) => s.settings?.data || {});
  if (!invoice) return null;

  const border = '1px solid #ddd';

  const items = invoice.items || [];
  const today = dayjs();
  const invoiceDate = invoice.invoiceDate ? dayjs(invoice.invoiceDate) : today;

  const thStyle = {
    background: '#f5f5f5', color: '#000',
    padding: '6px 5px', fontSize: 10, fontWeight: 700, letterSpacing: 0.5,
    border, borderBottom: '1px solid #333', whiteSpace: 'nowrap', textAlign: 'center', textTransform: 'uppercase'
  };
  const tdStyle = { padding: '5px', fontSize: 11, border, verticalAlign: 'middle' };
  const tdR = { ...tdStyle, textAlign: 'right' };
  const tdC = { ...tdStyle, textAlign: 'center' };
  const locale = lang === 'mr' ? 'mr-IN' : (lang === 'hi' ? 'hi-IN' : 'en-IN');
  const fmt = v => `₹${formatNumber(Number(v || 0), lang)}`;
  const fmtG = v => `${formatNumber(Number(v || 0), lang)}g`;
  const getLoc = (en, mr, hi) => {
    if (lang === 'mr') return mr || en;
    if (lang === 'hi') return hi || en;
    return en;
  };

  const cName = getLoc(invoice.customerName, invoice.customerNameMr, invoice.customerNameHi);
  const cAddress = getLoc(invoice.customerAddress, invoice.customerAddressMr, invoice.customerAddressHi);

  return (
    <div
      ref={ref}
      style={{
        padding: '24px',
        fontFamily: 'Noto Sans Devanagari, Arial, sans-serif',
        fontSize: 12, color: '#1a1a1a', maxWidth: 794,
        background: '#fff',
        margin: '0 auto'
      }}
    >
      <PrintHeader
        docType={invoice.invoiceType === 'ESTIMATE' ? t('quotation', 'QUOTATION') : t('taxInvoice', 'TAX INVOICE')}
        docNumber={invoice.invoiceNumber}
        docDate={invoiceDate.format('DD/MM/YYYY')}
      />

      {/* Meta Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 12px', border: `1px solid #ddd`, borderRadius: 4, marginBottom: 12, fontSize: 11, background: '#f9f9f9' }}>
        <span><b>{t('paymentMode')}:</b> {t(invoice.paymentMode?.toLowerCase()) || invoice.paymentMode}</span>
        <span><b>{t('status')}:</b> <span style={{ fontWeight: 600 }}>{invoice.status === 'RETURNED' ? (lang === 'mr' ? 'परत केले' : lang === 'hi' ? 'वापस किया' : 'Returned') : t(invoice.status?.toLowerCase()) || invoice.status}</span></span>
      </div>

      {/* Customer Info */}
      <div style={{ border, borderRadius: 4, padding: '8px 12px', marginBottom: 12 }}>
        <div style={{ fontSize: 10, fontWeight: 700, color: '#333', textTransform: 'uppercase', marginBottom: 4 }}>{t('customerDetails')}</div>
        <table style={{ width: '100%', fontSize: 11 }}>
          <tbody>
            <tr>
              <td style={{ width: '15%', color: '#555' }}>{t('customerName2')}:</td>
              <td style={{ width: '35%', fontWeight: 700, fontSize: 12 }}>{cName}</td>
              <td style={{ width: '15%', color: '#555' }}>{t('mobile')}:</td>
              <td style={{ width: '35%', fontWeight: 600 }}>{invoice.customerMobile}</td>
            </tr>
            {(invoice.customer || cAddress) && (
              <tr>
                <td style={{ width: '15%', color: '#555', paddingTop: 4 }}>{t('address') || 'Address'}:</td>
                <td colSpan={3} style={{ paddingTop: 4 }}>
                  {invoice.customer ? [getLoc(invoice.customer.addressLine1, invoice.customer.addressLine1Mr, invoice.customer.addressLine1Hi), 
                    getLoc(invoice.customer.area, invoice.customer.areaMr, invoice.customer.areaHi), 
                    getLoc(invoice.customer.city, invoice.customer.cityMr, invoice.customer.cityHi), 
                    getLoc(invoice.customer.taluka, invoice.customer.talukaMr, invoice.customer.talukaHi), 
                    getLoc(invoice.customer.district, invoice.customer.districtMr, invoice.customer.districtHi), 
                    invoice.customer.pincode].filter(Boolean).join(', ') : cAddress}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Items Table */}
      <div style={{ border, borderRadius: 4, overflow: 'hidden', marginBottom: 12 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={thStyle}>{t('srNo')}</th>
              <th style={{ ...thStyle, textAlign: 'left' }}>{t('itemDesc')}</th>
              <th style={thStyle}>{t('qty')}</th>
              <th style={thStyle}>{t('hsn', 'HSN')}</th>
              <th style={thStyle}>{t('purity')}</th>
              <th style={thStyle}>{t('grossWeight')}</th>
              <th style={thStyle}>{t('netWeight')}</th>
              <th style={thStyle}>{t('metalRate', 'Metal Rate')} (₹/g)</th>
              <th style={thStyle}>{t('making')}</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>{t('amount')} (₹)</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => (
              <tr key={idx}>
                <td style={tdC}>{formatNumber(idx + 1, lang, { useGrouping: false })}</td>
                <td style={tdStyle}>
                  <b>{getItemName(item)}</b>
                  {item.huid && <div style={{ fontSize: 9, opacity: 0.8, marginTop: 2 }}>HUID: {item.huid}</div>}
                </td>
                <td style={tdC}>{formatNumber(item.quantity || 1, lang, { useGrouping: false })}</td>
                <td style={tdC}>{item.hsnCode || '7113'}</td>
                <td style={tdC}>{item.purity}</td>
                <td style={tdR}>{fmtG(item.grossWeight)}</td>
                <td style={tdR}>{fmtG(item.netWeight)}</td>
                <td style={tdR}>{fmt(item.metalRate)}</td>
                <td style={tdR}>{fmt((item.makingChargeValue || item.makingCharges || 0) * (item.quantity || 1))}</td>
                <td style={{ ...tdR, fontWeight: 600 }}>{fmt(item.lineTotal || item.amount)}</td>
              </tr>
            ))}
            {/* Old Gold Exchange — shown as a row in this SAME items table (not a separate
                box below), so the customer's old item and the new item(s) they bought are
                both visible together in one place. Amount is negative/red since it's a
                deduction, not a purchase. Supports MULTIPLE old gold/silver items. */}
            {(invoice.exchanges || []).filter(ex => ex && ex.grossWeight > 0).map((ex, exIdx) => (
              <React.Fragment key={exIdx}>
                <tr style={{ background: '#fff0f6' }}>
                  <td style={tdC}>{formatNumber(items.length + exIdx + 1, lang, { useGrouping: false })}</td>
                  <td style={tdStyle}>
                    <b>{ex.itemDescription || t('oldGoldExchangeTitle')}</b>
                    <div style={{ fontSize: 9, color: '#c41d7f', fontWeight: 700, marginTop: 2 }}>
                      ↩️ {t('oldGoldExchangeTitle')} ({t('deduction', 'वजावट')})
                    </div>
                  </td>
                  <td style={tdC}>1</td>
                  <td style={tdC}>—</td>
                  <td style={tdC}>
                    {ex.purity
                      ? (String(ex.purity).startsWith('SILVER_')
                          ? `Silver ${String(ex.purity).replace('SILVER_', '')}`
                          : ex.purity)
                      : '—'}
                  </td>
                  <td style={tdR}>{fmtG(ex.grossWeight)}</td>
                  <td style={tdR}>{fmtG(ex.metalWeight)}</td>
                  <td style={tdR}>{fmt(ex.goldRatePerGram)}</td>
                  <td style={tdR}>—</td>
                  <td style={{ ...tdR, fontWeight: 700, color: '#c41d7f' }}>
                    − {fmt(ex.exchangeValue)}
                  </td>
                </tr>
                <tr style={{ background: '#fff0f6', fontSize: 9, color: '#888' }}>
                  <td style={{ ...tdC, border }}></td>
                  <td colSpan={9} style={{ padding: '2px 5px', border }}>
                    {t('stoneWeightOG')}: {fmtG(ex.stoneWeight)} &nbsp;|&nbsp;
                    {t('meltingLossP')}: {ex.meltingLossPercent != null ? `${ex.meltingLossPercent}%` : '—'} &nbsp;|&nbsp;
                    {t('pureMetalWeight')}: {ex.pureMetalWeight != null ? fmtG(ex.pureMetalWeight) : '—'}
                  </td>
                </tr>
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>

      {/* Totals Section */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
        <div style={{ flex: 1 }}>
          <div style={{ border, borderRadius: 4, padding: '8px 12px', fontSize: 11, background: '#fafafa', height: '100%' }}>
            <div style={{ fontSize: 11 }}><b>{t('amountInWords', lang === 'mr' ? 'अक्षरी रक्कम' : lang === 'hi' ? 'शब्दों में राशि' : 'Amount in words')}:</b> {(() => {
              const totalRefundWords = Number(invoice.refundDue || 0) + Number(invoice.refundPaid || 0);
              const wordsAmount = totalRefundWords > 0 ? totalRefundWords : (invoice.netPayable != null ? invoice.netPayable : invoice.grandTotal);
              return lang === 'mr' ? toWordsMarathi(wordsAmount) + ' रुपये मात्र' : (lang === 'hi' ? toWordsHindi(wordsAmount) + ' रुपये मात्र' : toWordsEnglish(wordsAmount) + ' Rupees Only');
            })()}</div>
            {invoice.narration && <div style={{ marginTop: 8, fontSize: 10, color: '#555' }}><b>{t('narration')}:</b> {invoice.narration}</div>}
          </div>
        </div>
        <div style={{ flex: 1, border, borderRadius: 4, overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
            <tbody>
              <tr>
                <td style={{ ...tdStyle, border: 'none', borderBottom: border, color: '#555' }}>{t('subTotal')}</td>
                <td style={{ ...tdR, border: 'none', borderBottom: border }}>{fmt(invoice.subTotal)}</td>
              </tr>
              {(invoice.cgst > 0 || invoice.sgst > 0) && (
                <>
                  <tr>
                    <td style={{ ...tdStyle, border: 'none', borderBottom: border, color: '#555' }}>CGST</td>
                    <td style={{ ...tdR, border: 'none', borderBottom: border }}>{fmt(invoice.cgst)}</td>
                  </tr>
                  <tr>
                    <td style={{ ...tdStyle, border: 'none', borderBottom: border, color: '#555' }}>SGST</td>
                    <td style={{ ...tdR, border: 'none', borderBottom: border }}>{fmt(invoice.sgst)}</td>
                  </tr>
                </>
              )}
              {invoice.igst > 0 && (
                <tr>
                  <td style={{ ...tdStyle, border: 'none', borderBottom: border, color: '#555' }}>IGST</td>
                  <td style={{ ...tdR, border: 'none', borderBottom: border }}>{fmt(invoice.igst)}</td>
                </tr>
              )}
              {(invoice.advanceDeduction > 0 || invoice.exchangeDeduction > 0) && (
                <tr style={{ fontWeight: 600 }}>
                  <td style={{ ...tdStyle, border: 'none', borderBottom: border }}>{t('totalBill', 'Total Bill Amount')}</td>
                  <td style={{ ...tdR, border: 'none', borderBottom: border }}>{fmt(invoice.grandTotal)}</td>
                </tr>
              )}
              {invoice.advanceDeduction > 0 && (
                <tr>
                  <td style={{ ...tdStyle, border: 'none', borderBottom: border, color: '#E24B4A' }}>{t('advanceLess', 'Less: Advance Paid')}</td>
                  <td style={{ ...tdR, border: 'none', borderBottom: border, color: '#E24B4A' }}>- {fmt(invoice.advanceDeduction)}</td>
                </tr>
              )}
              {invoice.exchangeDeduction > 0 && (
                <tr>
                  <td style={{ ...tdStyle, border: 'none', borderBottom: border, color: '#E24B4A' }}>{t('exchangeLess', 'Less: Old Gold')}</td>
                  <td style={{ ...tdR, border: 'none', borderBottom: border, color: '#E24B4A' }}>- {fmt(invoice.exchangeDeduction)}</td>
                </tr>
              )}
              {(() => {
                const refundDue  = Number(invoice.refundDue || 0);   // remaining, still owed
                const refundPaid = Number(invoice.refundPaid || 0);  // already given back
                const totalRefund = refundDue + refundPaid;
                if (totalRefund <= 0) return null;
                return (
                  <>
                    <tr style={{ background: '#fff0f0', fontWeight: 700, fontSize: 14 }}>
                      <td style={{ ...tdStyle, border: 'none', borderTop: '1px solid #333', color: '#E24B4A' }}>{t('refundCredit', 'Refund to Customer')}</td>
                      <td style={{ ...tdR, border: 'none', borderTop: '1px solid #333', color: '#E24B4A' }}>{fmt(totalRefund)}</td>
                    </tr>
                    {refundPaid > 0 && (
                      <tr>
                        <td style={{ ...tdStyle, border: 'none', borderBottom: border, color: '#555' }}>
                          {t('refundPaidLabel', 'Refund Paid')}{invoice.refundPayMode ? ` (${invoice.refundPayMode})` : ''}
                        </td>
                        <td style={{ ...tdR, border: 'none', borderBottom: border, color: '#000', fontWeight: 600 }}>{fmt(refundPaid)}</td>
                      </tr>
                    )}
                    <tr style={{ background: refundDue > 0 ? '#fff0f0' : '#f0fff4', fontWeight: 700, fontSize: 13 }}>
                      <td style={{ ...tdStyle, border: 'none', color: refundDue > 0 ? '#E24B4A' : '#2e7d32', borderBottom: '1px solid #333' }}>
                        {refundDue > 0 ? t('refundBalanceDue', 'Refund Still Due') : t('refundFullyPaid', 'Refund — Paid in Full ✓')}
                      </td>
                      <td style={{ ...tdR, border: 'none', color: refundDue > 0 ? '#E24B4A' : '#2e7d32', borderBottom: '1px solid #333' }}>
                        {refundDue > 0 ? fmt(refundDue) : fmt(0)}
                      </td>
                    </tr>
                  </>
                );
              })()}
              {!(invoice.refundDue > 0 || invoice.refundPaid > 0) && (
                <tr style={{ background: '#f5f5f5', fontWeight: 700, fontSize: 14 }}>
                  <td style={{ ...tdStyle, border: 'none', color: '#000', borderTop: '1px solid #333' }}>{t('netPayable', 'Net Payable')}</td>
                  <td style={{ ...tdR, border: 'none', color: '#000', borderTop: '1px solid #333' }}>{fmt(invoice.netPayable !== undefined && invoice.netPayable !== null ? invoice.netPayable : Math.max(0, invoice.grandTotal - (invoice.advanceDeduction || 0) - (invoice.exchangeDeduction || 0)))}</td>
                </tr>
              )}
              {invoice.amountPaid > 0 && (
                <tr>
                  <td style={{ ...tdStyle, border: 'none', borderBottom: border, color: '#555' }}>{t('amountPaid', 'Amount Paid')}</td>
                  <td style={{ ...tdR, border: 'none', borderBottom: border, color: '#000', fontWeight: 600 }}>{fmt(invoice.amountPaid)}</td>
                </tr>
              )}
              {!(invoice.refundDue > 0 || invoice.refundPaid > 0) && (
                <tr style={{ background: '#f5f5f5', fontWeight: 700, fontSize: 13 }}>
                  <td style={{ ...tdStyle, border: 'none', color: '#000', borderBottom: '1px solid #333' }}>{t('balanceDue', 'Balance Due')}</td>
                  <td style={{ ...tdR, border: 'none', color: '#000', borderBottom: '1px solid #333' }}>{fmt(invoice.balanceDue)}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Signatures */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 40, pageBreakInside: 'avoid' }}>
        <div style={{ textAlign: 'center', fontSize: 11 }}>
          <div style={{ borderTop: '1px solid #666', width: 160, margin: '0 auto', paddingTop: 4 }}>
            {t('customerSignatureThumb', 'Customer Signature/Thumb')}
          </div>
        </div>
        <div style={{ textAlign: 'center', fontSize: 11 }}>
          {settings.signatureUrl && (
            <img src={settings.signatureUrl} alt="Signature" style={{ height: 40, objectFit: 'contain', marginBottom: 4, display: 'block', margin: '0 auto' }} />
          )}
          {settings.shopName && (
            <div style={{ fontWeight: 700, color: '#000', marginBottom: 15, fontSize: 13 }}>For {settings.shopName}</div>
          )}
          <div style={{ borderTop: '1px solid #666', width: 160, margin: '0 auto', paddingTop: 4 }}>
            {t('authSignStamp', 'Authorized Sign + Stamp')}
          </div>
        </div>
      </div>
      <style>{`
        @media print {
          @page { margin: 0; }
          body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        }
      `}</style>
    </div>
  );
});

SalesInvoicePrint.displayName = 'SalesInvoicePrint';
export default SalesInvoicePrint;
