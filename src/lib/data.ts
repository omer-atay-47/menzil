import { useEffect, useState } from 'react';
import { compareTr, fold } from './text';
import type { LastNets, Meta, Program, School, SchoolData, UniData } from './types';

const cache = new Map<string, Promise<unknown>>();

function load<T>(file: string, decode: (raw: any) => T): Promise<T> {
  let pending = cache.get(file) as Promise<T> | undefined;
  if (!pending) {
    pending = fetch(`./data/${file}`)
      .then((response) => {
        if (!response.ok) throw new Error(`${file}: ${response.status}`);
        return response.json();
      })
      .then(decode);
    // Hata durumunda tekrar denenebilsin
    pending.catch(() => cache.delete(file));
    cache.set(file, pending);
  }
  return pending;
}

export function decodeUni(raw: any): UniData {
  // "Ufuk Üniversitesi (Ankara)" → şehir ayrıca yazıldığı için ekteki tekrar atılır
  const unis: [string, number][] = raw.unis.map(([name, type, city]: [string, number, number]) => [
    name.replace(` (${raw.cities[city]})`, ''),
    type,
  ]);
  const programs: Program[] = raw.programs.map((row: any[]): Program => {
    const [name, uniTypeIndex] = unis[row[1]];
    const group: string = raw.groups[row[3]];
    const faculty: string = raw.faculties[row[2]];
    const city: string = raw.cities[row[11]];
    return {
      code: row[0],
      uni: name,
      uniType: raw.uniTypes[uniTypeIndex],
      faculty,
      group,
      extra: row[4],
      type: raw.types[row[5]],
      level: row[6] === 0 ? 'lisans' : 'onlisans',
      duration: row[7],
      scholarship: raw.burses[row[8]],
      language: raw.languages[row[9]],
      mode: raw.modes[row[10]],
      city,
      quota: row[12],
      filled: row[13],
      ranks: row[14],
      scores: row[15],
      barrier: row[16],
      fee: row[17],
      accreditation: row[18],
      staff: row[19] || null,
      conditions: row[20],
      special: row[21],
      search: fold(`${group} ${row[4]} ${name} ${faculty} ${city} ${row[0]}`),
    };
  });
  return {
    programs,
    byCode: new Map(programs.map((p) => [p.code, p])),
    groups: [...raw.groups].sort(compareTr),
    cities: [...new Set(programs.map((p) => p.city))].sort(compareTr),
    universities: unis.map((u) => u[0]).sort(compareTr),
    languages: raw.languages,
    conditions: raw.conditions,
  };
}

export function decodeSchools(raw: any): SchoolData {
  const seen = new Map<string, number>();
  const schools: School[] = raw.schools.map((row: any[]): School => {
    const city: string = raw.cities[row[0]];
    const district: string = raw.districts[row[1]];
    const type: string = raw.types[row[3]];
    const language: string = raw.languages[row[4]];
    const field: string = raw.fields[row[5]];
    const key = [city, district, row[2], type, language, field].join('|');
    const repeat = seen.get(key) ?? 0;
    seen.set(key, repeat + 1);
    return {
      id: repeat ? `${key}|${repeat}` : key,
      city,
      district,
      name: row[2],
      type,
      language,
      field,
      quota: row[6],
      scores: row[7],
      percentiles: row[8],
      boarding: row[9],
      gender: row[10],
      search: fold(`${row[2]} ${city} ${district} ${type} ${field}`),
    };
  });
  return {
    schools,
    byId: new Map(schools.map((s) => [s.id, s])),
    cities: [...raw.cities].sort(compareTr),
    types: raw.types,
    languages: raw.languages,
  };
}

export const loadMeta = () => load<Meta>('meta.json', (raw) => raw);
export const loadUni = () => load<UniData>('uni.json', decodeUni);
export const loadNets = () => load<LastNets>('uni-net.json', (raw) => raw);
export const loadSchools = () => load<SchoolData>('lise.json', decodeSchools);

export interface Resource<T> {
  data: T | null;
  error: boolean;
  retry: () => void;
}

export function useResource<T>(loader: () => Promise<T>): Resource<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setError(false);
    loader().then(
      (value) => active && setData(() => value),
      () => active && setError(true),
    );
    return () => {
      active = false;
    };
  }, [loader, attempt]);
  return { data, error, retry: () => setAttempt((n) => n + 1) };
}
