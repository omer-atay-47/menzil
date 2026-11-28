const FOLD: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };

/** Türkçe karakterlerden bağımsız arama için sadeleştirir: "Işık" → "isik" */
export function fold(text: string): string {
  return text.toLocaleLowerCase('tr-TR').replace(/[çğıöşüâîû]/g, (c) => FOLD[c]);
}

/**
 * Herkesin kullandığı üniversite kısaltmaları → resmî adda bitişik geçen sözler (sadeleştirilmiş yazımla).
 * Birden çok karşılığı olan kısaltmada ("etü") hepsi aranır.
 */
export const ALIASES: Record<string, string[]> = {
  odtu: ['orta dogu teknik'],
  itu: ['istanbul teknik'],
  ytu: ['yildiz teknik'],
  ktu: ['karadeniz teknik'],
  gtu: ['gebze teknik'],
  etu: ['ekonomi ve teknoloji', 'erzurum teknik'],
  deu: ['dokuz eylul'],
  iyte: ['izmir yuksek teknoloji'],
  esogu: ['eskisehir osmangazi'],
  omu: ['ondokuz mayis'],
  comu: ['onsekiz mart'],
  boun: ['bogazici'],
  gsu: ['galatasaray'],
  msgsu: ['mimar sinan'],
  agu: ['abdullah gul'],
  kou: ['kocaeli'],
  sdu: ['suleyman demirel'],
  pau: ['pamukkale'],
};

/** Sözcük metinde geçiyor mu? Kısaltmalar yalnız resmî adı ya da tek başına yazılışıyla eşleşir. */
function hasWord(haystack: string, word: string): boolean {
  const names = ALIASES[word];
  // "itu" her "enstitüsü" içinde de geçtiği için kısaltma sözcük sınırıyla aranır
  if (!names) return haystack.includes(word);
  return names.some((name) => haystack.includes(name)) || new RegExp(`(^|[^a-z0-9])${word}($|[^a-z0-9])`).test(haystack);
}

/** Sorgudaki her kelime metinde geçmeli. */
export function matches(haystack: string, query: string): boolean {
  return fold(query)
    .split(/\s+/)
    .every((word) => !word || hasWord(haystack, word));
}

export const compareTr = new Intl.Collator('tr-TR', { numeric: true }).compare;
