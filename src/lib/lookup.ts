// "Bu üniversitenin bu bölümü kaç puanla kapattı?" sorusunun arama ve sıralama mantığı.
import { ALIASES, compareTr, fold, matches } from './text';
import type { Program, UniType } from './types';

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

const FILLER = ['universitesi', 'universite', 'uni'];

/** Adı uyanlar önce, yalnız şehri uyanlar sonra. Boş sorguda sonuç yok. */
export function findUniversities(index: UniEntry[], query: string): UniEntry[] {
  const words = fold(query)
    .split(/\s+/)
    .filter((word) => word && !FILLER.includes(word));
  if (!words.length) return [];
  const wanted = words.join(' ');
  const start = words.map((word) => ALIASES[word]?.[0] ?? word).join(' ');
  const scored: { entry: UniEntry; score: number }[] = [];
  for (const entry of index) {
    const inName = matches(entry.key, wanted);
    if (!inName && !matches(`${entry.key} ${fold(entry.cities.join(' '))}`, wanted)) continue;
    // 0: adı bu sözlerle başlıyor ("Koç"), 1: ilk sözcük daha uzun ("Kocaeli"), 2: adında geçiyor, 3: şehirle uyuyor
    const score = !inName ? 3 : `${entry.key} `.startsWith(`${start} `) ? 0 : entry.key.startsWith(start) ? 1 : 2;
    scored.push({ entry, score });
  }
  return scored.sort((a, b) => a.score - b.score).map((s) => s.entry);
}

/** Bölüm aramasında bakılan metin */
export const programText = (p: Program) => fold(`${p.group} ${p.extra} ${p.faculty} ${p.type}`);

/**
 * "hacettepe tıp" gibi aramalar: bütün sözler üniversiteye uymuyorsa baştakiler üniversite,
 * kalanı bölüm sayılır ve o bölümü olan üniversiteler döner.
 */
export function searchLookup(index: UniEntry[], query: string): { found: UniEntry[]; department: string } {
  const all = findUniversities(index, query);
  if (all.length) return { found: all, department: '' };
  const words = query.trim().split(/\s+/);
  for (let cut = words.length - 1; cut > 0; cut--) {
    const department = words.slice(cut).join(' ');
    const found = findUniversities(index, words.slice(0, cut).join(' ')).filter((entry) =>
      entry.programs.some((p) => matches(programText(p), department)),
    );
    if (found.length) return { found, department };
  }
  return { found: [], department: '' };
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
