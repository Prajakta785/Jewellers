export function formatNumber(num, lang, options = {}) {
  if (num === null || num === undefined || isNaN(num)) return '—';
  
  const val = Number(num);
  let locale = 'en-IN';
  let opts = { ...options };

  if (lang === 'mr') {
    locale = 'mr-IN';
    opts.numberingSystem = 'deva';
  } else if (lang === 'hi') {
    locale = 'hi-IN';
    opts.numberingSystem = 'deva';
  }

  return val.toLocaleString(locale, opts);
}

export function formatCurrency(num, lang, showSymbol = true) {
  return formatNumber(num, lang, {
    style: showSymbol ? 'currency' : 'decimal',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}
