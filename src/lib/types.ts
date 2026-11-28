export const SCORE_TYPES = ['SAY', 'EA', 'SÖZ', 'DİL', 'TYT'] as const;
export type ScoreType = (typeof SCORE_TYPES)[number];

export const TYPE_LABEL: Record<ScoreType, string> = {
  SAY: 'Sayısal',
  EA: 'Eşit ağırlık',
  SÖZ: 'Sözel',
  DİL: 'Dil',
  TYT: 'TYT (2 yıllık)',
};

/** [puan, değer] noktaları; puan arttıkça değer (sıra ya da yüzdelik) azalır. */
export type Curve = [number, number][];

export interface ScoreModel {
  base: number;
  coef: Record<string, number>;
  /** Tahmini katsayılarda beklenen sapma (puan). 0 ise gerçek veriden çözülmüştür. */
  margin: number;
}

export interface Meta {
  built: string;
  years: number[];
  yks: {
    models: Record<string, Record<ScoreType, ScoreModel>>;
    stats: Record<string, Record<string, [number, number, number]>>;
    typeTests: Record<ScoreType, string[]>;
    rankCurves: Record<string, Record<ScoreType, Curve>>;
  };
  lgs: { model: ScoreModel; pctCurves: Record<string, Curve> };
  counts: { programs: number; universities: number; schools: number };
}

export type UniType = 'DEVLET' | 'VAKIF' | 'KKTC' | 'YURTDIŞI';

export interface Program {
  code: number;
  uni: string;
  uniType: UniType;
  faculty: string;
  group: string;
  /** "(İngilizce) (Burslu)" gibi ad ekleri */
  extra: string;
  type: ScoreType;
  level: 'lisans' | 'onlisans';
  duration: number;
  scholarship: string;
  language: string;
  mode: string;
  city: string;
  /** 2026'dan 2023'e */
  quota: number[];
  filled: number;
  ranks: number[];
  scores: number[];
  barrier: number;
  fee: number;
  accreditation: string;
  /** profesör, doçent, dr. öğretim üyesi, araştırma görevlisi */
  staff: number[] | null;
  conditions: number[];
  special: string;
  search: string;
}

export interface UniData {
  programs: Program[];
  byCode: Map<number, Program>;
  groups: string[];
  cities: string[];
  universities: string[];
  languages: string[];
  conditions: Record<string, string>;
}

/** Programa son yerleşen adayın netleri: [yıl, OBP, netler] */
export type LastNets = Record<string, [number, number, number[]]>;

export interface School {
  id: string;
  city: string;
  district: string;
  name: string;
  type: string;
  language: string;
  field: string;
  quota: number[];
  scores: number[];
  percentiles: number[];
  /** 'K' kız, 'E' erkek, 'KE' ikisi, 'V' var, '-' yok, '' bilinmiyor */
  boarding: string;
  gender: string;
  search: string;
}

export interface SchoolData {
  schools: School[];
  byId: Map<string, School>;
  cities: string[];
  types: string[];
  languages: string[];
}
