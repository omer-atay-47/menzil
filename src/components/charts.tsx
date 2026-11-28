/** Küçük 4 yıllık eğilim çizgisi. Değerler küçüldükçe (zorlaştıkça) çizgi yükselir. */
export function Sparkline({ values, label }: { values: number[]; label: string }) {
  // values: yeniden eskiye; çizim eskiden yeniye
  const points = [...values].reverse();
  const known = points.filter((v) => v > 0);
  if (known.length < 2) return <span className="spark spark-empty" aria-hidden />;
  const logs = known.map(Math.log);
  const low = Math.min(...logs);
  const span = Math.max(Math.max(...logs) - low, 0.18);
  const middle = (Math.max(...logs) + low) / 2;
  const xy = points
    .map((v, i) => (v > 0 ? [4 + i * 20, 15 + ((Math.log(v) - middle) / span) * 20] : null))
    .filter((p): p is number[] => p !== null);
  const [lastX, lastY] = xy[xy.length - 1];
  return (
    <svg className="spark" width="68" height="30" viewBox="0 0 68 30" role="img" aria-label={label}>
      <polyline points={xy.map((p) => p.join(',')).join(' ')} />
      <circle cx={lastX} cy={lastY} r="2.6" />
    </svg>
  );
}

/**
 * Yıllara göre taban değeri (sıra ya da yüzdelik) grafiği.
 * Yukarısı daha zor demektir. İsteğe bağlı olarak kullanıcının değeri yatay çizgiyle gösterilir.
 */
export function TrendChart({
  years,
  values,
  format,
  you,
  caption,
}: {
  years: number[];
  values: number[];
  format: (value: number) => string;
  you?: number | null;
  caption: string;
}) {
  const data = years.map((year, i) => ({ year, value: values[i] })).reverse();
  const known = data.filter((d) => d.value > 0).map((d) => d.value);
  if (!known.length) return <p className="muted">Bu program için geçmiş yıllarda taban oluşmamış.</p>;
  const all = you ? [...known, you] : known;
  const low = Math.log(Math.min(...all));
  const high = Math.log(Math.max(...all));
  const span = Math.max(high - low, 0.25);
  const middle = (high + low) / 2;
  const W = 440;
  const x = (i: number) => 50 + i * ((W - 100) / (data.length - 1));
  const y = (value: number) => 90 + ((Math.log(value) - middle) / span) * 100;
  // "Sen" çizgisi noktanın hemen üstündeyse değer yazısı alta alınır
  const labelY = (value: number) => {
    const gap = you ? y(value) - y(you) : -1;
    return y(value) + (gap > 2 && gap < 30 ? 22 : -11);
  };
  const line = data
    .map((d, i) => (d.value > 0 ? `${x(i)},${y(d.value)}` : null))
    .filter(Boolean)
    .join(' ');
  return (
    <figure className="trend">
      <svg viewBox={`0 0 ${W} 180`} role="img" aria-label={caption}>
        {data.map((d, i) => (
          <line key={d.year} x1={x(i)} x2={x(i)} y1={24} y2={150} className="trend-grid" />
        ))}
        {you ? (
          <g>
            <line x1={20} x2={W - 20} y1={y(you)} y2={y(you)} className="trend-you" />
            <text x={W - 20} y={y(you) + (y(you) > 90 ? 14 : -6)} textAnchor="end" className="trend-you-label">
              Sen
            </text>
          </g>
        ) : null}
        <polyline points={line} className="trend-line" />
        {data.map((d, i) => (
          <g key={d.year}>
            {d.value > 0 && (
              <>
                <circle cx={x(i)} cy={y(d.value)} r="5" className="trend-dot" />
                <text x={x(i)} y={labelY(d.value)} textAnchor="middle" className="trend-value">
                  {format(d.value)}
                </text>
              </>
            )}
            <text x={x(i)} y={172} textAnchor="middle" className="trend-year">
              {d.value > 0 ? d.year : `${d.year}: yok`}
            </text>
          </g>
        ))}
      </svg>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
