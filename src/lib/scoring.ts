import { valueAtScore } from './curves';
import { SCORE_TYPES, type Meta, type ScoreType } from './types';

export interface Answer {
  correct: string;
  wrong: string;
}
export type Answers = Record<string, Answer>;

export interface TestInfo {
  id: string;
  label: string;
  questions: number;
}

export const YKS_SECTIONS: { id: string; title: string; hint: string; tests: TestInfo[] }[] = [
  {
    id: 'tyt',
    title: 'TYT',
    hint: 'Herkes girer',
    tests: [
      { id: 'tytTrk', label: 'Türkçe', questions: 40 },
      { id: 'tytSos', label: 'Sosyal bilimler', questions: 20 },
      { id: 'tytMat', label: 'Temel matematik', questions: 40 },
      { id: 'tytFen', label: 'Fen bilimleri', questions: 20 },
    ],
  },
  {
    id: 'say',
    title: 'AYT matematik ve fen',
    hint: 'Sayısal; matematik eşit ağırlıkta da sayılır',
    tests: [
      { id: 'aytMat', label: 'Matematik', questions: 40 },
      { id: 'aytFiz', label: 'Fizik', questions: 14 },
      { id: 'aytKim', label: 'Kimya', questions: 13 },
      { id: 'aytBio', label: 'Biyoloji', questions: 13 },
    ],
  },
  {
    id: 'ede',
    title: 'AYT edebiyat ve sosyal 1',
    hint: 'Eşit ağırlık ve sözel',
    tests: [
      { id: 'aytTde', label: 'Türk dili ve edebiyatı', questions: 24 },
      { id: 'aytTrh1', label: 'Tarih 1', questions: 10 },
      { id: 'aytCog1', label: 'Coğrafya 1', questions: 6 },
    ],
  },
  {
    id: 'sos2',
    title: 'AYT sosyal 2',
    hint: 'Sözel',
    tests: [
      { id: 'aytTrh2', label: 'Tarih 2', questions: 11 },
      { id: 'aytCog2', label: 'Coğrafya 2', questions: 11 },
      { id: 'aytFel', label: 'Felsefe grubu', questions: 12 },
      { id: 'aytDin', label: 'Din kültürü / ek felsefe', questions: 6 },
    ],
  },
  {
    id: 'ydt',
    title: 'Yabancı dil testi',
    hint: 'Dil',
    tests: [{ id: 'ydt', label: 'Yabancı dil (YDT)', questions: 80 }],
  },
];

export const LGS_TESTS: (TestInfo & { session: 'Sözel' | 'Sayısal' })[] = [
  { id: 'tur', label: 'Türkçe', questions: 20, session: 'Sözel' },
  { id: 'ink', label: 'İnkılap tarihi', questions: 10, session: 'Sözel' },
  { id: 'din', label: 'Din kültürü', questions: 10, session: 'Sözel' },
  { id: 'dil', label: 'Yabancı dil', questions: 10, session: 'Sözel' },
  { id: 'mat', label: 'Matematik', questions: 20, session: 'Sayısal' },
  { id: 'fen', label: 'Fen bilimleri', questions: 20, session: 'Sayısal' },
];

const count = (text: string | undefined) => Math.max(0, Number.parseInt(text || '0', 10) || 0);

/** Net = doğru − yanlış / bölen (YKS'de 4, LGS'de 3). */
export function netOf(answer: Answer | undefined, questions: number, divisor: number): number {
  const correct = Math.min(count(answer?.correct), questions);
  const wrong = Math.min(count(answer?.wrong), questions - correct);
  return correct - wrong / divisor;
}

export interface TypeResult {
  type: ScoreType;
  raw: number;
  placement: number;
  rank: number;
  margin: number;
}

/** Bir puan türünün hesaplanması için en az birinde 0,5 net gereken test grupları. */
const REQUIRED: Record<ScoreType, string[]> = {
  TYT: [],
  SAY: ['aytMat', 'aytFiz', 'aytKim', 'aytBio'],
  EA: ['aytMat', 'aytTde', 'aytTrh1', 'aytCog1'],
  SÖZ: ['aytTde', 'aytTrh1', 'aytCog1', 'aytTrh2', 'aytCog2', 'aytFel', 'aytDin'],
  DİL: ['ydt'],
};

export function computeYks(
  meta: Meta,
  year: number,
  answers: Answers,
  diploma: number | null,
  placedBefore: boolean,
): TypeResult[] {
  // İptal edilen soru olan yıllarda geçerli soru sayısı daha azdır.
  const nets: Record<string, number> = {};
  for (const section of YKS_SECTIONS) {
    for (const test of section.tests) {
      const valid = meta.yks.stats[year]?.[test.id]?.[0] ?? test.questions;
      nets[test.id] = Math.min(netOf(answers[test.id], test.questions, 4), valid);
    }
  }
  // TYT puanı için Türkçe ya da matematikte en az 0,5 net gerekir.
  if (nets.tytTrk < 0.5 && nets.tytMat < 0.5) return [];

  const bonus = diploma === null ? 0 : diploma * 5 * (placedBefore ? 0.06 : 0.12);
  const results: TypeResult[] = [];
  for (const type of SCORE_TYPES) {
    if (REQUIRED[type].length && !REQUIRED[type].some((id) => nets[id] >= 0.5)) continue;
    const model = meta.yks.models[year][type];
    const total = meta.yks.typeTests[type].reduce((sum, id) => sum + model.coef[id] * nets[id], model.base);
    const raw = Math.min(500, Math.max(100, total));
    const placement = raw + bonus;
    results.push({
      type,
      raw,
      placement,
      rank: valueAtScore(meta.yks.rankCurves[year][type], placement),
      margin: model.margin,
    });
  }
  return results;
}

export function computeLgs(meta: Meta, answers: Answers): number | null {
  const { model } = meta.lgs;
  let entered = false;
  let total = model.base;
  for (const test of LGS_TESTS) {
    const answer = answers[test.id];
    if (answer?.correct || answer?.wrong) entered = true;
    total += model.coef[test.id] * netOf(answer, test.questions, 3);
  }
  return entered ? Math.min(500, Math.max(100, total)) : null;
}
