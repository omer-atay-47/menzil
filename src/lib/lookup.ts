// "Bu üniversitenin bu bölümü kaç puanla kapattı?" sorusunun arama ve sıralama mantığı.
import { compareTr, fold } from './text';
import type { Program, UniType } from './types';

/** Herkesin kullandığı kısaltmalar → resmî adda geçen sözler (sadeleştirilmiş yazımla) */
const ALIASES: Record<string, string> = {
  odtu: 'orta dogu teknik',
  itu: 'istanbul teknik',
  ytu: 'yildiz teknik',
  ktu: 'karadeniz teknik',
  gtu: 'gebze teknik',
  deu: 'dokuz eylul',
  iyte: 'izmir yuksek teknoloji',
  esogu: 'eskisehir osmangazi',
  omu: 'ondokuz mayis',
  comu: 'onsekiz mart',
};

export interface UniEntry {
  name: string;
  type: UniType;
  /** Programı olan şehirler; ilki en çok programın bulunduğu */
  cities: string[];
  programs: Program[];
  /** Sadeleştirilmiş ad */
  key: string;
}

export function indexUniversities(programs: Program[]): UniEntry[] {
  const byName = new Map<string, Program[]>();
  for (const program of programs) {
    const own = byName.get(program.uni);
    if (own) own.push(program);
    else byName.set(program.uni, [program]);
  }
  return [...byName]
    .map(([name, own]) => {
      const counts = new Map<string, number>();
      for (const p of own) counts.set(p.city, (counts.get(p.city) ?? 0) + 1);
      return {
        name,
        type: own[0].uniType,
        cities: [...counts].sort((a, b) => b[1] - a[1]).map(([city]) => city),
        programs: [...own].sort((a, b) => compareTr(a.group, b.group) || compareTr(a.extra, b.extra)),
        key: fold(name),
      };
    })
    .sort((a, b) => compareTr(a.name, b.name));
}

/** Adı uyanlar önce, yalnız şehri uyanlar sonra. Boş sorguda sonuç yok. */
export function findUniversities(index: UniEntry[], query: string): UniEntry[] {
  const words = fold(query)
    .split(/\s+/)
    .filter((word) => word && word !== 'universitesi' && word !== 'universite' && word !== 'uni')
    .flatMap((word) => (ALIASES[word] ?? word).split(' '));
  if (!words.length) return [];
  const scored: { entry: UniEntry; score: number }[] = [];
  for (const entry of index) {
    const inName = words.every((word) => entry.key.includes(word));
    const place = `${entry.key} ${fold(entry.cities.join(' '))}`;
    if (!inName && !words.every((word) => place.includes(word))) continue;
    // 0: adı sorguyla başlıyor, 1: sözler adında geçiyor, 2: şehirle birlikte uyuyor
    scored.push({ entry, score: !inName ? 2 : entry.key.startsWith(words.join(' ')) ? 0 : 1 });
  }
  return scored.sort((a, b) => a.score - b.score).map((s) => s.entry);
}

/** Taban oluşan en yeni yılın sırası (0 = en yeni yıl); hiç oluşmadıysa -1. */
export function latestBase(program: Program): number {
  return program.scores.findIndex((score) => score > 0);
}

/** 2026 → "2026’da", 2025 → "2025’te" */
export function inYear(year: number): string {
  const suffix = ['da', 'de', 'de', 'te', 'te', 'te', 'da', 'de', 'de', 'da'][year % 10];
  return `${year}’${suffix}`;
}
