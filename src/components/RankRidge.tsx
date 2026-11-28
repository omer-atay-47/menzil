import { useEffect, useMemo, useRef, useState } from 'react';
import { scoreAtValue, valueAtScore } from '../lib/curves';
import { formatInt } from '../lib/format';
import type { Curve } from '../lib/types';

const BIN = 4;

interface Milestone {
  rank: number;
  label: string;
}

/**
 * Menzil şeridi: bir puan türündeki adayların puana göre dağılımı.
 * Pembe işaret kullanıcının yeridir; solundaki dolu alan "menzil"dir.
 * İşaret sürüklenebilir ya da ok tuşlarıyla taşınabilir.
 */
export function RankRidge({
  curve,
  rank,
  onChange,
  milestones = [],
}: {
  curve: Curve;
  rank: number | null;
  onChange: (rank: number) => void;
  milestones?: Milestone[];
}) {
  const box = useRef<HTMLDivElement>(null);
  // Dokunmada başlangıç noktası: sayfayı kaydıran parmak sırayı değiştirmesin
  const touch = useRef<{ x: number; y: number } | null>(null);
  const [width, setWidth] = useState(900);
  const height = width < 520 ? 150 : 200;

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(260, entry.contentRect.width)));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  // Dağılım: her puan aralığındaki aday sayısı = iki uçtaki sıraların farkı
  const { bins, min, max } = useMemo(() => {
    const first = Math.floor(curve[0][0] / 10) * 10;
    const last = 560;
    const counts: { score: number; count: number }[] = [];
    for (let s = first; s < last; s += BIN) {
      counts.push({ score: s + BIN / 2, count: Math.max(0, valueAtScore(curve, s) - valueAtScore(curve, s + BIN)) });
    }
    // Üç komşulu yumuşatma
    const smooth = counts.map((bin, i) => ({
      score: bin.score,
      count: (( counts[i - 2]?.count ?? bin.count) + 2 * (counts[i - 1]?.count ?? bin.count) + 3 * bin.count +
        2 * (counts[i + 1]?.count ?? bin.count) + (counts[i + 2]?.count ?? bin.count)) / 9,
    }));
    return { bins: smooth, min: first, max: last };
  }, [curve]);

  const base = height - 24;
  const top = 34;
  const x = (score: number) => ((score - min) / (max - min)) * width;
  const peak = Math.max(...bins.map((b) => b.count));
  // Karekök ölçek: seyrek üst dilimler de görünür kalsın
  const y = (count: number) => base - Math.sqrt(count / peak) * (base - top);

  const line = bins.map((b, i) => `${i ? 'L' : 'M'}${x(b.score).toFixed(1)},${y(b.count).toFixed(1)}`).join('');
  const area = `M0,${base}L${line.slice(1)}L${width},${base}Z`;

  const markerScore = rank ? scoreAtValue(curve, rank) : null;
  const markerX = markerScore === null ? null : Math.min(width - 2, Math.max(2, x(markerScore)));

  const total = curve[0][1];
  const move = (clientX: number) => {
    const rect = box.current!.getBoundingClientRect();
    const score = min + ((clientX - rect.left) / rect.width) * (max - min);
    onChange(Math.max(1, Math.round(valueAtScore(curve, Math.min(max, Math.max(min, score))))));
  };

  let labelEnd = -Infinity;
  const marks = milestones
    .map((m) => ({ ...m, x: x(scoreAtValue(curve, m.rank)) }))
    .sort((a, b) => a.x - b.x);

  return (
    <div
      className="ridge"
      ref={box}
      role="slider"
      tabIndex={0}
      aria-label="Başarı sıran"
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={rank ?? total}
      aria-valuetext={rank ? `${formatInt(rank)}. sıra` : 'Sıra seçilmedi'}
      onPointerDown={(event) => {
        if (event.pointerType === 'touch') {
          touch.current = { x: event.clientX, y: event.clientY };
          return;
        }
        event.currentTarget.setPointerCapture(event.pointerId);
        move(event.clientX);
      }}
      onPointerMove={(event) => {
        const start = touch.current;
        if (start) {
          const dx = Math.abs(event.clientX - start.x);
          if (dx < 8 || dx < Math.abs(event.clientY - start.y)) return;
          touch.current = null;
          event.currentTarget.setPointerCapture(event.pointerId);
        }
        if (event.currentTarget.hasPointerCapture(event.pointerId)) move(event.clientX);
      }}
      onPointerUp={(event) => {
        // Kaydırmadan yapılan kısa dokunuş da sırayı seçer
        const start = touch.current;
        touch.current = null;
        if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 8) move(event.clientX);
      }}
      onPointerCancel={() => {
        touch.current = null;
      }}
      onKeyDown={(event) => {
        const direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
        if (!direction) return;
        event.preventDefault();
        const current = markerScore ?? (min + max) / 2;
        onChange(Math.max(1, Math.round(valueAtScore(curve, current + direction * (event.shiftKey ? 10 : 2)))));
      }}
    >
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden>
        <defs>
          <clipPath id="ridge-reach">
            <rect x="0" y="0" width={markerX ?? 0} height={height} />
          </clipPath>
        </defs>
        <path d={area} className="ridge-area" />
        <path d={area} className="ridge-reach" clipPath="url(#ridge-reach)" />
        <path d={line} className="ridge-line" />
        <line x1="0" x2={width} y1={base} y2={base} className="ridge-axis" />
        {marks.map((mark) => {
          const textWidth = mark.label.length * 6.4 + 10;
          const show = mark.x - textWidth / 2 > labelEnd && width > 520;
          if (show) labelEnd = mark.x + textWidth / 2;
          return (
            <g key={mark.label}>
              <line x1={mark.x} x2={mark.x} y1={base - 7} y2={base + 5} className="ridge-tick" />
              {show && (
                <text x={Math.min(width - textWidth / 2, mark.x)} y={height - 4} textAnchor="middle">
                  {mark.label}
                </text>
              )}
            </g>
          );
        })}
        {markerX !== null && (
          <g transform={`translate(${markerX},0)`}>
            <line y1={16} y2={base} className="ridge-marker" />
            <circle cy={16} r={7} className="ridge-knob" />
            <circle cy={base} r={4} className="ridge-foot" />
            <text
              y={20}
              x={markerX > width - 120 ? -14 : 14}
              textAnchor={markerX > width - 120 ? 'end' : 'start'}
              className="ridge-you"
            >
              Sen buradasın
            </text>
          </g>
        )}
      </svg>
      <div className="ridge-scale" aria-hidden>
        <span>Daha yüksek puan</span>
      </div>
    </div>
  );
}
