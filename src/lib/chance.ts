import type { Program, School } from './types';

export type Status = 'rahat' | 'yetiyor' | 'sinirda' | 'zor' | 'baraj' | 'veriyok';

export const STATUS: Record<Status, { label: string; explain: string }> = {
  rahat: { label: 'Rahat', explain: 'Geçen yıl son yerleşenden belirgin biçimde öndesin.' },
  yetiyor: { label: 'Yetiyor', explain: 'Geçen yılın tabanının önündesin ama fark küçük.' },
  sinirda: { label: 'Sınırda', explain: 'Tabanın biraz gerisindesin. Sıralar oynarsa gelebilir.' },
  zor: { label: 'Zor', explain: 'Geçen yılın tabanına uzaksın.' },
  baraj: { label: 'Baraj', explain: 'Bu program için aranan başarı sırası şartını sağlamıyorsun.' },
  veriyok: { label: 'Veri yok', explain: 'Geçen yıl taban sırası oluşmadı (yeni program ya da yerleşen yok).' },
};

/** Listelemede yakın seçeneklerin sayılacağı durumlar */
export const REACHABLE: Status[] = ['rahat', 'yetiyor', 'sinirda'];

function byRatio(ratio: number, stretch: number): Status {
  if (ratio <= 0.8) return 'rahat';
  if (ratio <= 1) return 'yetiyor';
  if (ratio <= stretch) return 'sinirda';
  return 'zor';
}

/** Başarı sırası küçüldükçe daha iyidir. */
export function programStatus(program: Program, rank: number): Status {
  if (program.barrier && rank > program.barrier) return 'baraj';
  const base = program.ranks[0];
  if (!base) return 'veriyok';
  return byRatio(rank / base, 1.15);
}

/** Yüzdelik dilim küçüldükçe daha iyidir. */
export function schoolStatus(school: School, percentile: number): Status {
  const base = school.percentiles[0];
  if (!base) return 'veriyok';
  return byRatio(percentile / base, 1.2);
}

export type Trend = 'yukseliyor' | 'dusuyor' | 'sabit' | null;

/**
 * Son yılın tabanını önceki yılların ortalamasıyla karşılaştırır.
 * "yukseliyor": programa girmek zorlaşıyor (taban sırası küçülüyor).
 */
export function trendOf(values: number[]): Trend {
  const [latest, ...older] = values;
  const known = older.filter((v) => v > 0);
  if (!latest || !known.length) return null;
  const average = known.reduce((a, b) => a + b, 0) / known.length;
  if (latest < average * 0.88) return 'yukseliyor';
  if (latest > average * 1.12) return 'dusuyor';
  return 'sabit';
}

export const TREND_LABEL: Record<Exclude<Trend, null>, string> = {
  yukseliyor: 'Zorlaşıyor',
  dusuyor: 'Kolaylaşıyor',
  sabit: 'Dengeli',
};
