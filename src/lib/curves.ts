import { formatInt } from './format';
import { TYPE_LABEL, type Curve, type ScoreType } from './types';

/** 2026 eğrisinin kapsamadığı kadar büyük bir sıra yazıldığında gösterilen açıklama. */
export const beyondText = (curve: Curve, type: ScoreType) =>
  `${TYPE_LABEL[type]} puan türünde 2026’da yaklaşık ${formatInt(curve[0][1])} aday sıralandı; yazdığın sıra bundan büyük. Sıranı kontrol et.`;

/**
 * Puana karşılık gelen sıra ya da yüzdelik dilim.
 * Dağılım kuyrukları üstel olduğu için değer logaritmik ölçekte ara değerlenir.
 * Eğrinin dışındaki puanlar uç değere sabitlenir.
 */
export function valueAtScore(curve: Curve, score: number): number {
  const last = curve.length - 1;
  if (score <= curve[0][0]) return curve[0][1];
  if (score >= curve[last][0]) return curve[last][1];
  let low = 0;
  let high = last;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (curve[mid][0] <= score) low = mid;
    else high = mid;
  }
  const [x0, y0] = curve[low];
  const [x1, y1] = curve[high];
  const t = (score - x0) / (x1 - x0);
  return Math.exp(Math.log(y0) + t * (Math.log(y1) - Math.log(y0)));
}

/** valueAtScore'un tersi: verilen sıraya (ya da yüzdeliğe) karşılık gelen puan. */
export function scoreAtValue(curve: Curve, value: number): number {
  const last = curve.length - 1;
  if (value >= curve[0][1]) return curve[0][0];
  if (value <= curve[last][1]) return curve[last][0];
  // Değerler artan puanla azalır; value'yu çevreleyen ilk parçayı bul.
  let low = 0;
  let high = last;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (curve[mid][1] >= value) low = mid;
    else high = mid;
  }
  const [x0, y0] = curve[low];
  const [x1, y1] = curve[high];
  if (y0 === y1) return x0;
  const t = (Math.log(value) - Math.log(y0)) / (Math.log(y1) - Math.log(y0));
  return x0 + t * (x1 - x0);
}
