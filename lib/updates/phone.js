// Returns +1XXXXXXXXXX, or null when it is not a US/Canada number.
export function normalizePhone(input) {
  let digits = String(input ?? '').replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1);
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(digits) ? `+1${digits}` : null;
}
export const prettyPhone = (p) => p.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, '($1) $2-$3');
