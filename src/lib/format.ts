const integer = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 });
const score = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const decimal = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });
const lira = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 });

export const formatInt = (value: number) => integer.format(Math.round(value));
export const formatScore = (value: number) => score.format(value);
export const formatNumber = (value: number) => decimal.format(value);
export const formatLira = (value: number) => lira.format(value);
export const formatPct = (value: number) => `%${decimal.format(value)}`;

/** "1.234", "12,5" gibi Türkçe yazılmış sayıları okur; geçersizse null. */
export function parseNumber(input: string, { integerOnly = false } = {}): number | null {
  let text = input.trim().replace(/\s|%/g, '');
  if (!text) return null;
  if (integerOnly) {
    text = text.replace(/\./g, '');
    return /^\d+$/.test(text) ? Number(text) : null;
  }
  // Virgül varsa noktalar binlik ayırıcıdır; yoksa nokta ondalık sayılır.
  text = text.includes(',') ? text.replace(/\./g, '').replace(',', '.') : text;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

export function feeText(fee: number, scholarship: string): string {
  if (scholarship === 'Burslu') return 'Tam burslu, öğrenim ücreti yok';
  if (!fee) return '';
  const discount = scholarship.startsWith('%50') ? 0.5 : scholarship.startsWith('%25') ? 0.25 : 0;
  if (discount) return `Yıllık yaklaşık ${formatLira(fee * (1 - discount))} (liste ücreti ${formatLira(fee)})`;
  return `Yıllık ${formatLira(fee)}`;
}
