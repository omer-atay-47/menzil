import { programStatus, schoolStatus, trendOf, type Status } from './chance';
import { compareTr, matches } from './text';
import type { Program, School, ScoreType } from './types';

const list = (params: URLSearchParams, key: string) => params.get(key)?.split('|').filter(Boolean) ?? [];

export type ReachFilter = 'menzil' | 'rahat' | 'yetiyor' | 'sinirda' | 'zor' | 'hepsi';
export type ProgramSort = 'taban' | 'yakin' | 'kontenjan' | 'universite' | 'ucret' | 'zorlasan';

export interface ProgramFilters {
  query: string;
  groups: string[];
  cities: string[];
  universities: string[];
  uniTypes: string[];
  scholarships: string[];
  languages: string[];
  modes: string[];
  /** KKTC uyruklu, M.T.O.K. gibi herkese açık olmayan kontenjanlar */
  special: boolean;
  accredited: boolean;
  reach: ReachFilter;
  sort: ProgramSort;
}

export function readProgramFilters(params: URLSearchParams, hasRank: boolean): ProgramFilters {
  return {
    query: params.get('q') ?? '',
    groups: list(params, 'bolum'),
    cities: list(params, 'sehir'),
    universities: list(params, 'uni'),
    uniTypes: list(params, 'tur'),
    scholarships: list(params, 'burs'),
    languages: list(params, 'dil'),
    modes: list(params, 'ogretim'),
    special: params.get('ozel') === '1',
    accredited: params.get('akr') === '1',
    reach: (params.get('durum') as ReachFilter) || (hasRank ? 'menzil' : 'hepsi'),
    sort: readSort<ProgramSort>(params, hasRank),
  };
}

/** "Bana en yakın" sıralaması sıra (ya da dilim) yoksa anlamsızdır. */
function readSort<T extends string>(params: URLSearchParams, hasValue: boolean): T {
  const sort = params.get('sirala');
  return (!sort || (sort === 'yakin' && !hasValue) ? 'taban' : sort) as T;
}

function reachAllows(filter: ReachFilter, status: Status) {
  if (filter === 'hepsi') return true;
  if (filter === 'menzil') return status === 'rahat' || status === 'yetiyor' || status === 'sinirda';
  return status === filter;
}

export function filterPrograms(
  programs: Program[],
  type: ScoreType,
  rank: number | null,
  f: ProgramFilters,
): Program[] {
  const has = (selected: string[], value: string) => !selected.length || selected.includes(value);
  const found = programs.filter(
    (p) =>
      p.type === type &&
      (f.special || !p.special) &&
      (!f.accredited || !!p.accreditation) &&
      has(f.groups, p.group) &&
      has(f.cities, p.city) &&
      has(f.universities, p.uni) &&
      has(f.uniTypes, p.uniType) &&
      // "Ücretsiz" devlet programları burs etiketi taşımaz
      (!f.scholarships.length || f.scholarships.includes(p.scholarship || 'Devlet (ücretsiz/harçlı)')) &&
      has(f.languages, p.language) &&
      has(f.modes, p.mode) &&
      matches(p.search, f.query) &&
      (!rank || reachAllows(f.reach, programStatus(p, rank))),
  );

  // Taban sırası olmayanlar her sıralamada sona
  const base = (p: Program) => p.ranks[0] || Number.MAX_SAFE_INTEGER;
  const rise = (p: Program) => (trendOf(p.ranks) ? p.ranks[0] / (p.ranks.slice(1).find((r) => r > 0) || p.ranks[0]) : 9);
  const compare: Record<ProgramSort, (a: Program, b: Program) => number> = {
    taban: (a, b) => base(a) - base(b),
    yakin: (a, b) =>
      Math.abs(Math.log(base(a) / (rank || 1))) - Math.abs(Math.log(base(b) / (rank || 1))),
    kontenjan: (a, b) => b.quota[0] - a.quota[0] || base(a) - base(b),
    universite: (a, b) => compareTr(a.uni, b.uni) || compareTr(a.group, b.group),
    ucret: (a, b) => cost(a) - cost(b) || base(a) - base(b),
    zorlasan: (a, b) => rise(a) - rise(b),
  };
  return found.sort(compare[f.sort] ?? compare.taban);
}

/** Yaklaşık yıllık ödeme: devlet ve burslu 0, indirimliler oranında */
export function cost(p: Program): number {
  if ((p.uniType === 'DEVLET' && !p.scholarship) || p.scholarship === 'Burslu') return 0;
  if (!p.fee) return Number.MAX_SAFE_INTEGER;
  if (p.scholarship.startsWith('%50')) return p.fee * 0.5;
  if (p.scholarship.startsWith('%25')) return p.fee * 0.75;
  return p.fee;
}

export type SchoolSort = 'taban' | 'yakin' | 'kontenjan' | 'ad';

export interface SchoolFilters {
  query: string;
  cities: string[];
  districts: string[];
  types: string[];
  languages: string[];
  boarding: '' | 'K' | 'E';
  reach: ReachFilter;
  sort: SchoolSort;
}

export function readSchoolFilters(params: URLSearchParams, hasPercentile: boolean): SchoolFilters {
  return {
    query: params.get('q') ?? '',
    cities: list(params, 'il'),
    districts: list(params, 'ilce'),
    types: list(params, 'tur'),
    languages: list(params, 'dil'),
    boarding: (params.get('pansiyon') as 'K' | 'E') || '',
    reach: (params.get('durum') as ReachFilter) || (hasPercentile ? 'menzil' : 'hepsi'),
    sort: readSort<SchoolSort>(params, hasPercentile),
  };
}

export function filterSchools(schools: School[], percentile: number | null, f: SchoolFilters): School[] {
  const has = (selected: string[], value: string) => !selected.length || selected.includes(value);
  const found = schools.filter(
    (s) =>
      has(f.cities, s.city) &&
      has(f.districts, s.district) &&
      has(f.types, s.type) &&
      has(f.languages, s.language) &&
      (!f.boarding || s.boarding === 'KE' || s.boarding === f.boarding) &&
      matches(s.search, f.query) &&
      (!percentile || reachAllows(f.reach, schoolStatus(s, percentile))),
  );
  const base = (s: School) => s.percentiles[0] || 1000;
  const compare: Record<SchoolSort, (a: School, b: School) => number> = {
    taban: (a, b) => base(a) - base(b),
    yakin: (a, b) =>
      Math.abs(Math.log(base(a) / (percentile || 1))) - Math.abs(Math.log(base(b) / (percentile || 1))),
    kontenjan: (a, b) => b.quota[0] - a.quota[0] || base(a) - base(b),
    ad: (a, b) => compareTr(a.name, b.name),
  };
  return found.sort(compare[f.sort] ?? compare.taban);
}
