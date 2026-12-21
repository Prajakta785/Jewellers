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

const SalesReturnPrint = forwardRef(({ returnData }, ref) => {
  const { t, i18n } = useTranslation();
  const lang = i18n?.language || 'en';
  if (!returnData) return null;

  const border = '1px solid #ddd';

  const items = returnData.items || [];
  const today = dayjs();
  const returnDate = returnData.returnDate ? dayjs(returnData.returnDate) : today;

  const thStyle = { background: '#f5f5f5', color: '#000', borderBottom: '1px solid #333', padding: '6px 5px', fontSize: 10, fontWeight: 700, border, whiteSpace: 'nowrap', textAlign: 'center', textTransform: 'uppercase', letterSpacing: 0.5 };
  const tdStyle = { padding: '5px', fontSize: 11, border, verticalAlign: 'middle' };
  const tdR = { ...tdStyle, textAlign: 'right' };
  const tdC = { ...tdStyle, textAlign: 'center' };
  const fmt = v => `₹${formatNumber(Number(v || 0), lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const fmtG = v => `${Number(v || 0).toFixed(3)}g`;

  const getLoc = (en, mr, hi) => {
    if (lang === 'mr') return mr || en;
    if (lang === 'hi') return hi || en;
    return en;
  };

  const pName = getLoc(returnData.partyName, returnData.partyNameMarathi || returnData.partyNameMr, returnData.partyNameHindi || returnData.partyNameHi);
  const pAddress = getLoc(
    returnData.address || returnData.partyAddress,
    returnData.partyAddressMarathi || returnData.partyAddressMr || returnData.partyAddress,
    returnData.partyAddressHindi || returnData.partyAddressHi || returnData.partyAddress
  ) || '—';

  const getReasonLabel = (val) => {
    if (val === 'size') return t('sizeIssue', 'Size Issue');
    if (val === 'defect') return t('defective', 'Defective');
    if (val === 'customer') return t('customerRequest', 'Customer Request');
    if (val === 'quality') return t('qualityIssue', 'Quality Issue');
    if (val === 'other') return t('other', 'Other');
    return val;
  };

  const getItemDesc = (item) => {
    if (lang === 'mr' && item.descriptionMarathi) return item.descriptionMarathi;
    if (lang === 'hi' && item.descriptionHindi) return item.descriptionHindi;
    if (lang === 'en' && item.descriptionEnglish) return item.descriptionEnglish;
    return item.productDescription;
  };

  return (
    <div ref={ref} style={{ padding: '24px', fontFamily: 'Noto Sans Devanagari, Arial, sans-serif', fontSize: 12, color: '#1a1a1a', maxWidth: 794, background: '#fff', margin: '0 auto' }}>
      <PrintHeader docType={t('salesReturn', lang === 'mr' ? 'विक्री परतावा' : lang === 'hi' ? 'बिक्री वापसी' : 'SALES RETURN')} docNumber={returnData.returnNumber} docDate={returnDate.format('DD/MM/YYYY')} />

      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 12px', border: `1px solid #ddd`, borderRadius: 4, marginBottom: 12, fontSize: 11, background: '#f9f9f9' }}>
        <span><b>{t('returnNo')}:</b> <span style={{ color: '#000', fontWeight: 700 }}>{returnData.returnNumber}</span></span>
        <span><b>{t('originalBill')}:</b> <span style={{ color: '#555', fontWeight: 600 }}>{returnData.originalInvoiceNumber || '—'}</span></span>
        <span><b>{t('date')}:</b> {returnDate.format('DD/MM/YYYY')}</span>
        <span><b>{t('refundMode')}:</b> {returnData.refundMode || '—'}</span>
      </div>

      <div style={{ border, borderRadius: 4, padding: '8px 12px', marginBottom: 12 }}>
        <div style={{ fontSize: 10, fontWeight: 700, color: '#333', textTransform: 'uppercase', marginBottom: 4 }}>{t('customerDetails')}</div>
        <table style={{ width: '100%', fontSize: 11 }}>
          <tbody>
            <tr>
              <td style={{ width: '15%', color: '#555' }}>{t('customerName2')}:</td>
              <td style={{ width: '35%', fontWeight: 700, fontSize: 12 }}>{pName}</td>
              <td style={{ width: '15%', color: '#555' }}>{t('mobile')}:</td>
              <td style={{ width: '35%', fontWeight: 600 }}>{returnData.partyMobile || '—'}</td>
            </tr>
            <tr>
              <td style={{ width: '15%', color: '#555' }}>{t('address', 'Address')}:</td>
              <td colSpan={3} style={{ fontWeight: 600 }}>{pAddress}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div style={{ border, borderRadius: 4, overflow: 'hidden', marginBottom: 12 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={thStyle}>{t('srNo')}</th>
              <th style={{ ...thStyle, textAlign: 'left' }}>{t('itemDesc')}</th>
              <th style={thStyle}>{t('tagNo')}</th>
              <th style={thStyle}>{t('grossWeight')}</th>
              <th style={thStyle}>{t('reason')}</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>{t('returnValue')} (₹)</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, i) => (
              <tr key={i}>
                <td style={tdC}>{i + 1}</td>
                <td style={tdStyle}>{getItemDesc(item)}</td>
                <td style={tdC}>{item.tagNumber || '—'}</td>
                <td style={tdR}>{fmtG(item.weight)}</td>
                <td style={tdC}>{getReasonLabel(item.reason) || '—'}</td>
                <td style={{ ...tdR, fontWeight: 600 }}>{fmt(item.returnValue)}</td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr><td colSpan={6} style={{...tdC, fontStyle: 'italic', color: '#888'}}>No items listed</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
        <div style={{ flex: 1 }}>
          <div style={{ border, borderRadius: 4, padding: '8px 12px', fontSize: 11, background: '#fafafa', height: '100%' }}>
            <div style={{ color: '#555', marginBottom: 4 }}><b>{t('refundAmountInWords', lang === 'mr' ? 'अक्षरी परतावा रक्कम' : lang === 'hi' ? 'शब्दों में वापसी राशि' : 'Refund Amount in Words')}:</b></div>
            <div style={{ fontWeight: 600 }}>₹ {lang === 'mr' ? toWordsMarathi(returnData.netRefund || returnData.totalReturnValue) + ' रुपये मात्र' : (lang === 'hi' ? toWordsHindi(returnData.netRefund || returnData.totalReturnValue) + ' रुपये मात्र' : toWordsEnglish(returnData.netRefund || returnData.totalReturnValue) + ' Rupees Only')}</div>
            {returnData.remarks && <div style={{ marginTop: 8 }}><b>Remarks:</b> {returnData.remarks}</div>}
          </div>
        </div>
        <div style={{ width: '250px', border, borderRadius: 4, overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
            <tbody>
              <tr style={{ background: '#f5f5f5', fontWeight: 700, fontSize: 14 }}>
                <td style={{ ...tdStyle, border: 'none', color: '#000', borderTop: '1px solid #333' }}>{t('totalReturnAmount', lang === 'mr' ? 'एकूण परतावा रक्कम' : lang === 'hi' ? 'कुल वापसी राशि' : 'Total Return Amount')}</td>
                <td style={{ ...tdR, border: 'none', color: '#000', borderTop: '1px solid #333' }}>{fmt(returnData.netRefund || returnData.totalReturnValue)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 40 }}>
        <div style={{ textAlign: 'center', fontSize: 11 }}>
          <div style={{ borderTop: '1px solid #666', width: 160, margin: '0 auto', paddingTop: 4 }}>
            {t('customerSignatureThumb', lang === 'mr' ? 'ग्राहकाची सही/अंगठा' : lang === 'hi' ? 'ग्राहक के हस्ताक्षर/अंगूठा' : 'Customer Signature/Thumb')}
          </div>
        </div>
        <div style={{ textAlign: 'center', fontSize: 11 }}>
          <div style={{ borderTop: '1px solid #666', width: 160, margin: '0 auto', paddingTop: 4 }}>
            {t('authSignStamp', lang === 'mr' ? 'अधिकृत सही आणि शिक्का' : lang === 'hi' ? 'अधिकृत हस्ताक्षर + स्टाम्प' : 'Authorized Sign + Stamp')}
          </div>
        </div>
      </div>
      
      <style>{`@media print { body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; } }`}</style>
    </div>
  );
});

SalesReturnPrint.displayName = 'SalesReturnPrint';
export default SalesReturnPrint;
