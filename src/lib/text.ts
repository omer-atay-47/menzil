const FOLD: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };

/** Türkçe karakterlerden bağımsız arama için sadeleştirir: "Işık" → "isik" */
export function fold(text: string): string {
  return text.toLocaleLowerCase('tr-TR').replace(/[çğıöşüâîû]/g, (c) => FOLD[c]);
}

/** Sorgudaki her kelime metinde geçmeli. */
export function matches(haystack: string, query: string): boolean {
  if (!query) return true;
  return fold(query)
    .split(/\s+/)
    .every((word) => haystack.includes(word));
}

export const compareTr = new Intl.Collator('tr-TR', { numeric: true }).compare;
