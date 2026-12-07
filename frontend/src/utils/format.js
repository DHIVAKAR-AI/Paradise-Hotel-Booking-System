export function calculateNights(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 1;
  const inMs = Date.parse(checkIn);
  const outMs = Date.parse(checkOut);
  if (Number.isNaN(inMs) || Number.isNaN(outMs)) return 1;
  return Math.max(1, Math.round((outMs - inMs) / 86400000));
}

export function formatCurrency(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

export function formatDateDisplay(dateStr, shortYear = false) {
  if (!dateStr) return '';
  const date = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateStr;
  const day = String(date.getDate()).padStart(2, '0');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const month = months[date.getMonth()];
  const year = shortYear ? String(date.getFullYear()).slice(-2) : date.getFullYear();
  return `${day}-${month}-${year}`;
}

export function getTodayISO() {
  return new Date().toISOString().split('T')[0];
}

export function getNextDayISO(fromDateStr) {
  const base = fromDateStr ? new Date(`${fromDateStr}T00:00:00`) : new Date();
  base.setDate(base.getDate() + 1);
  return base.toISOString().split('T')[0];
}
