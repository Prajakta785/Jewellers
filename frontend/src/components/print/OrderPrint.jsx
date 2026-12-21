import React, { forwardRef } from 'react';
import dayjs from 'dayjs';
import PrintHeader from './PrintHeader';
import { useTranslation } from 'react-i18next';
import { useItemName } from '../../hooks/useLocalizedField';
import { formatNumber } from '../../utils/format';
import { toWordsMarathi, toWordsHindi } from '../../utils/numberToWords';

function toWordsEnglish(n) {
  const ones = ['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
  const tens = ['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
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

const OrderPrint = forwardRef(({ orderData }, ref) => {
  const { t, i18n } = useTranslation();
  const lang = i18n.language || 'en';
  if (!orderData) return null;

  const border = '1px solid #ddd';

  const today = dayjs();
  const orderDate = orderData.orderDate ? dayjs(orderData.orderDate) : today;
  const deliveryDate = orderData.deliveryDate ? dayjs(orderData.deliveryDate) : null;

  const thStyle = { background: '#f5f5f5', color: '#000', borderBottom: '1px solid #333', padding: '6px 5px', fontSize: 10, fontWeight: 700, border, whiteSpace: 'nowrap', textAlign: 'center', textTransform: 'uppercase', letterSpacing: 0.5 };
  const tdStyle = { padding: '5px', fontSize: 11, border, verticalAlign: 'middle' };
  const tdR = { ...tdStyle, textAlign: 'right' };
  const tdC = { ...tdStyle, textAlign: 'center' };
  const fmt = v => `₹${formatNumber(Number(v || 0), lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const subTotal = (orderData.items && orderData.items.length > 0)
    ? orderData.items.reduce((s, it) => s + (Number(it.estimatedTotal) || 0), 0)
    : (orderData.estimatedAmount ? orderData.estimatedAmount / 1.03 : 0);
  const gst = subTotal * 0.03;
  
  // If estimatedAmount is close to subTotal, it's an old order saved without GST
  // In that case, we forcefully add GST to make the math correct.
  // Otherwise, it's a new order where estimatedAmount already includes GST.
  let grandTotal = orderData.estimatedAmount || (subTotal + gst);
  if (orderData.estimatedAmount && Math.abs(orderData.estimatedAmount - subTotal) < 1) {
    grandTotal = subTotal + gst;
  }

  return (
    <div ref={ref} style={{ padding: '24px', fontFamily: 'Noto Sans Devanagari, Arial, sans-serif', fontSize: 12, color: '#1a1a1a', maxWidth: 794, background: '#fff', margin: '0 auto' }}>
      <PrintHeader docType={t('orderReceipt', 'ORDER RECEIPT')} docNumber={orderData.orderNumber} docDate={orderDate.format('DD/MM/YYYY')} />

      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 12px', border: `1px solid #ddd`, borderRadius: 4, marginBottom: 12, fontSize: 11, background: '#f9f9f9' }}>
        <span><b>{t('orderNo')}:</b> <span style={{ color: '#000', fontWeight: 700 }}>{orderData.orderNumber}</span></span>
        <span><b>{t('date')}:</b> {orderDate.format('DD/MM/YYYY')}</span>
        <span><b>{t('expectedDelivery')}:</b> <span style={{ color: '#000', fontWeight: 600 }}>{deliveryDate ? deliveryDate.format('DD/MM/YYYY') : '—'}</span></span>
        <span><b>{t('status')}:</b> <span style={{ color: '#000', fontWeight: 600 }}>{orderData.status || 'PENDING'}</span></span>
      </div>

      <div style={{ border, borderRadius: 4, padding: '8px 12px', marginBottom: 12 }}>
        <div style={{ fontSize: 10, fontWeight: 700, color: '#333', textTransform: 'uppercase', marginBottom: 4 }}>{t('customerDetails')}</div>
        <table style={{ width: '100%', fontSize: 11 }}>
          <tbody>
            <tr>
              <td style={{ width: '15%', color: '#555' }}>{t('customerName2')}:</td>
              <td style={{ width: '35%', fontWeight: 700, fontSize: 12 }}>{lang === 'mr' ? (orderData.customerNameMr || orderData.customerName) : lang === 'hi' ? (orderData.customerNameHi || orderData.customerName) : orderData.customerName}</td>
              <td style={{ width: '15%', color: '#555' }}>{t('mobile')}:</td>
              <td style={{ width: '35%', fontWeight: 600 }}>{orderData.customerMobile || '—'}</td>
            </tr>
            {(orderData.customerAddress || orderData.customerAddressHi || orderData.customerAddressMr) && (
              <tr>
                <td style={{ width: '15%', color: '#555', paddingTop: 4 }}>{t('address') || 'Address'}:</td>
                <td colSpan={3} style={{ paddingTop: 4 }}>{lang === 'mr' ? (orderData.customerAddressMr || orderData.customerAddress) : lang === 'hi' ? (orderData.customerAddressHi || orderData.customerAddress) : orderData.customerAddress}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div style={{ border, borderRadius: 4, overflow: 'hidden', marginBottom: 12 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={{ ...thStyle, textAlign: 'left' }}>{t('itemDesc')}</th>
              <th style={thStyle}>{t('qty')}</th>
              <th style={thStyle}>{t('metalType')}</th>
              <th style={thStyle}>{t('purity')}</th>
              <th style={thStyle}>{t('approxWeight')}</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>{t('estimatedTotal')} (₹)</th>
            </tr>
          </thead>
          <tbody>
            {orderData.items && orderData.items.length > 0 ? (
              orderData.items.map((it, i) => (
                <tr key={i}>
                  <td style={tdStyle}>{it.descriptionEnglish || it.descriptionHindi || it.itemDescription}</td>
                  <td style={tdC}>{it.quantity || 1}</td>
                  <td style={tdC}>{it.metalType || orderData.metalType || 'GOLD'}</td>
                  <td style={tdC}>{it.purity || orderData.purity || '22K'}</td>
                  <td style={tdC}>{it.approxWeight ? it.approxWeight + 'g' : '—'}</td>
                  <td style={{ ...tdR, fontWeight: 600 }}>{fmt(it.estimatedTotal)}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td style={tdStyle}>{orderData.itemDescription}</td>
                <td style={tdC}>{orderData.quantity || 1}</td>
                <td style={tdC}>{orderData.metalType || 'GOLD'}</td>
                <td style={tdC}>{orderData.purity || '22K'}</td>
                <td style={tdC}>{orderData.approxWeight ? orderData.approxWeight + 'g' : '—'}</td>
                <td style={{ ...tdR, fontWeight: 600 }}>{fmt(orderData.estimatedAmount ? orderData.estimatedAmount / 1.03 : 0)}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
        <div style={{ flex: 1 }}>
          <div style={{ border, borderRadius: 4, padding: '8px 12px', fontSize: 11, background: '#fafafa', height: '100%' }}>
            <div style={{ color: '#555', marginBottom: 4 }}>Advance Paid In Words:</div>
            <div style={{ fontWeight: 600 }}>₹ {lang === 'mr' ? toWordsMarathi(orderData.advanceAmount || orderData.advancePaid || 0) + ' रुपये मात्र' : (lang === 'hi' ? toWordsHindi(orderData.advanceAmount || orderData.advancePaid || 0) + ' रुपये मात्र' : toWordsEnglish(orderData.advanceAmount || orderData.advancePaid || 0) + ' Rupees Only')}</div>
            {orderData.remarks && <div style={{ marginTop: 8 }}><b>Remarks:</b> {orderData.remarks}</div>}
          </div>
        </div>
        <div style={{ width: '250px', border, borderRadius: 4, overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
            <tbody>
              <tr>
                <td style={{ ...tdStyle, border: 'none', borderBottom: border }}>{t('subTotal', 'Sub Total')}</td>
                <td style={{ ...tdR, border: 'none', borderBottom: border }}>{fmt(subTotal)}</td>
              </tr>
              <tr>
                <td style={{ ...tdStyle, border: 'none', borderBottom: border }}>{t('gst3', 'GST (3%)')}</td>
                <td style={{ ...tdR, border: 'none', borderBottom: border }}>{fmt(gst)}</td>
              </tr>
              <tr style={{ background: '#f5f5f5', fontWeight: 700, fontSize: 13 }}>
                <td style={{ ...tdStyle, border: 'none', borderBottom: border, color: '#000' }}>{t('grandTotal', 'Grand Total')}</td>
                <td style={{ ...tdR, border: 'none', borderBottom: border, color: '#000' }}>{fmt(grandTotal)}</td>
              </tr>
              <tr style={{ fontWeight: 700, fontSize: 13 }}>
                <td style={{ ...tdStyle, border: 'none', color: '#000' }}>{t('advancePaid')}</td>
                <td style={{ ...tdR, border: 'none', color: '#000' }}>{fmt(orderData.advanceAmount || orderData.advancePaid || 0)}</td>
              </tr>
              <tr style={{ fontWeight: 700, fontSize: 13 }}>
                <td style={{ ...tdStyle, border: 'none', borderTop: '1px solid #333', color: '#000' }}>{t('balanceDue', 'Balance Due')}</td>
                <td style={{ ...tdR, border: 'none', borderTop: '1px solid #333', color: '#000' }}>{fmt((orderData.estimatedAmount || 0) - (orderData.advanceAmount || orderData.advancePaid || 0))}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 40 }}>
        <div style={{ textAlign: 'center', fontSize: 11 }}>
          <div style={{ borderTop: '1px solid #666', width: 160, margin: '0 auto', paddingTop: 4 }}>
            {t('customerSignatureThumb', 'Customer Signature/Thumb')}
          </div>
        </div>
        <div style={{ textAlign: 'center', fontSize: 11 }}>
          <div style={{ borderTop: '1px solid #666', width: 160, margin: '0 auto', paddingTop: 4 }}>
            {t('authSignStamp', 'Authorized Sign + Stamp')}
          </div>
        </div>
      </div>
      
      <style>{`@media print { body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; } }`}</style>
    </div>
  );
});

OrderPrint.displayName = 'OrderPrint';
export default OrderPrint;
