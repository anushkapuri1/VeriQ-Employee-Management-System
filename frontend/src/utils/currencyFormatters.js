/**
 * Currency and Remuneration Formatters for VeriQ
 * Enforces strict mathematical segregation between INR and USD.
 * Standard Indian numbering system for INR (e.g. ₹19,46,000.00).
 * Standard US numbering system for USD (e.g. $80,000.00).
 */

/**
 * Format an amount in INR with Indian comma grouping (Lakhs & Crores).
 * e.g. 1946000 -> ₹19,46,000.00
 * @param {number|string} amount
 * @param {object} options - { showDecimals: true, prefix: '₹' }
 */
export function formatINR(amount, options = {}) {
  const { showDecimals = true, prefix = '₹' } = options;
  if (amount === null || amount === undefined || isNaN(Number(amount))) {
    return `${prefix}0${showDecimals ? '.00' : ''}`;
  }

  const num = Number(amount);
  const isNegative = num < 0;
  const absNum = Math.abs(num);

  const fixed = absNum.toFixed(2);
  const [intPart, decPart] = fixed.split('.');

  let formattedInt = '';
  if (intPart.length <= 3) {
    formattedInt = intPart;
  } else {
    const last3 = intPart.slice(-3);
    let remaining = intPart.slice(0, -3);
    const groups = [];
    while (remaining.length > 2) {
      groups.unshift(remaining.slice(-2));
      remaining = remaining.slice(0, -2);
    }
    if (remaining.length > 0) {
      groups.unshift(remaining);
    }
    formattedInt = `${groups.join(',')},${last3}`;
  }

  const sign = isNegative ? '-' : '';
  const decimalStr = showDecimals ? `.${decPart}` : '';
  return `${sign}${prefix}${formattedInt}${decimalStr}`;
}

/**
 * Format an amount in USD with standard 3-digit comma grouping.
 * e.g. 80000 -> $80,000.00
 * @param {number|string} amount
 * @param {object} options - { showDecimals: true, prefix: '$' }
 */
export function formatUSD(amount, options = {}) {
  const { showDecimals = true, prefix = '$' } = options;
  if (amount === null || amount === undefined || isNaN(Number(amount))) {
    return `${prefix}0${showDecimals ? '.00' : ''}`;
  }

  const num = Number(amount);
  const isNegative = num < 0;
  const absNum = Math.abs(num);

  const fixed = absNum.toFixed(2);
  const [intPart, decPart] = fixed.split('.');
  const formattedInt = Number(intPart).toLocaleString('en-US');

  const sign = isNegative ? '-' : '';
  const decimalStr = showDecimals ? `.${decPart}` : '';
  return `${sign}${prefix}${formattedInt}${decimalStr}`;
}

/**
 * Format currency amount based on currency code (INR or USD).
 * @param {number|string} amount
 * @param {string} currencyCode - 'INR' or 'USD'
 * @param {object} options
 */
export function formatCurrency(amount, currencyCode = 'INR', options = {}) {
  const code = (currencyCode || 'INR').toUpperCase();
  if (code === 'INR') {
    return formatINR(amount, options);
  }
  if (code === 'USD') {
    return formatUSD(amount, options);
  }
  const num = Number(amount || 0);
  return `${code} ${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * Human-readable compact format for dashboard badges/charts
 * e.g. ₹19.46L or $80K
 */
export function formatCompactCurrency(amount, currencyCode = 'INR') {
  if (amount === null || amount === undefined || isNaN(Number(amount))) {
    return currencyCode === 'INR' ? '₹0' : '$0';
  }
  const num = Number(amount);
  const code = (currencyCode || 'INR').toUpperCase();

  if (code === 'INR') {
    const abs = Math.abs(num);
    const sign = num < 0 ? '-' : '';
    if (abs >= 10000000) {
      return `${sign}₹${(abs / 10000000).toFixed(2)} Cr`;
    }
    if (abs >= 100000) {
      return `${sign}₹${(abs / 100000).toFixed(2)} L`;
    }
    if (abs >= 1000) {
      return `${sign}₹${(abs / 1000).toFixed(1)} K`;
    }
    return `${sign}₹${abs.toFixed(0)}`;
  } else {
    const abs = Math.abs(num);
    const sign = num < 0 ? '-' : '';
    if (abs >= 1000000) {
      return `${sign}$${(abs / 1000000).toFixed(2)}M`;
    }
    if (abs >= 1000) {
      return `${sign}$${(abs / 1000).toFixed(1)}K`;
    }
    return `${sign}$${abs.toFixed(0)}`;
  }
}
