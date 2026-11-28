import { ArrowRight, Calculator, ListOrdered, School as SchoolIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ProgramDrawer } from '../components/ProgramDrawer';
import { ProgramRow } from '../components/ProgramRow';
import { RankRidge } from '../components/RankRidge';
import { SchoolRow, SchoolDrawer } from '../components/school';
import { Loading, NumberInput, Segmented } from '../components/ui';
import { programStatus, schoolStatus } from '../lib/chance';
import { scoreAtValue, valueAtScore } from '../lib/curves';
import { loadSchools, loadUni, useResource } from '../lib/data';
import { formatInt, formatPct, formatScore } from '../lib/format';
import { navigate } from '../lib/router';
import { setLgs, setRank, setYks, useStore } from '../lib/store';
import { SCORE_TYPES, TYPE_LABEL, type Meta, type Program, type School, type ScoreType } from '../lib/types';

/** İlk açılışta grafiğin boş görünmemesi için örnek sıralar */
const EXAMPLE: Record<ScoreType, number> = { SAY: 45000, EA: 60000, SÖZ: 30000, DİL: 15000, TYT: 250000 };

const MILESTONES: Partial<Record<ScoreType, { rank: number; label: string }[]>> = {
  SAY: [
    { rank: 50000, label: 'Tıp barajı' },
    { rank: 300000, label: 'Mühendislik barajı' },
  ],
  EA: [{ rank: 100000, label: 'Hukuk barajı' }],
};

export function Home({ meta }: { meta: Meta }) {
  const [exam, setExam] = useState<'yks' | 'lgs'>('yks');
  return (
    <>
      <section className="hero">
        <div className="hero-top">
          <h1>Puanın nereye uzanıyor?</h1>
          <Segmented
            label="Sınav"
            value={exam}
            onChange={setExam}
            options={[
              { value: 'yks', label: 'YKS, üniversite' },
              { value: 'lgs', label: 'LGS, lise' },
            ]}
          />
        </div>
        {exam === 'yks' ? <YksHero meta={meta} /> : <LgsHero meta={meta} />}
      </section>
      {exam === 'yks' ? <YksEdge meta={meta} /> : <LgsEdge meta={meta} />}
      <section className="paths">
        <h2>Başka ne yapabilirsin?</h2>
        <ul>
          <li>
            <a href="#/hesapla">
              <Calculator aria-hidden />
              <span>
                <strong>Netlerinden puan hesapla</strong>
                Aynı netlerin 2023, 2024, 2025 ve 2026’da kaçıncı sıraya denk geldiğini gör.
              </span>
              <ArrowRight aria-hidden />
            </a>
          </li>
          <li>
            <a href="#/lise">
              <SchoolIcon aria-hidden />
              <span>
                <strong>{formatInt(meta.counts.schools)} lise seçeneğinde ara</strong>
                İl, ilçe, okul türü, yabancı dil ve pansiyona göre süz.
              </span>
              <ArrowRight aria-hidden />
            </a>
          </li>
          <li>
            <a href="#/listem">
              <ListOrdered aria-hidden />
              <span>
                <strong>Tercih listeni sırala ve denetle</strong>
                Riskli sıralamaları gösterir, çıktısını alabilirsin.
              </span>
              <ArrowRight aria-hidden />
            </a>
          </li>
        </ul>
      </section>
    </>
  );
}

function YksHero({ meta }: { meta: Meta }) {
  const type = useStore((s) => s.yks.type);
  const saved = useStore((s) => s.yks.ranks[type]);
  const [mode, setMode] = useState<'rank' | 'score'>('rank');
  const curve = meta.yks.rankCurves[2026][type];
  const rank = saved ?? EXAMPLE[type];
  const uni = useResource(loadUni);

  const reach = useMemo(() => {
    if (!uni.data) return null;
    let open = 0;
    let edge = 0;
    for (const p of uni.data.programs) {
      if (p.type !== type) continue;
      const status = programStatus(p, rank);
      if (status === 'rahat' || status === 'yetiyor') open++;
      else if (status === 'sinirda') edge++;
    }
    return { open, edge };
  }, [uni.data, type, rank]);

  return (
    <>
      <div className="hero-controls">
        <div className="hero-fields">
          <div className="hero-choices">
            <Segmented
              label="Puan türü"
              value={type}
              onChange={(value) => setYks({ type: value })}
              options={SCORE_TYPES.map((t) => ({ value: t, label: t }))}
            />
            <Segmented
              label="Ne gireceksin?"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'rank', label: 'Başarı sıram' },
                { value: 'score', label: 'Yerleştirme puanım' },
              ]}
            />
          </div>
          {mode === 'rank' ? (
            <NumberInput
              key={`rank-${type}`}
              className="big-input"
              integerOnly
              aria-label={`${TYPE_LABEL[type]} başarı sıran`}
              placeholder="Örn. 45.000"
              value={saved ?? null}
              format={formatInt}
              onChange={(value) => setRank(type, value)}
            />
          ) : (
            <NumberInput
              key={`score-${type}`}
              className="big-input"
              aria-label={`${TYPE_LABEL[type]} yerleştirme puanın`}
              placeholder="Örn. 412,50"
              value={saved ? Math.round(scoreAtValue(curve, saved) * 100) / 100 : null}
              format={formatScore}
              onChange={(value) =>
                setRank(type, value && value >= 100 && value <= 560 ? valueAtScore(curve, value) : null)
              }
            />
          )}
        </div>
        <div className="hero-result" aria-live="polite">
          {reach ? (
            <>
              <p>
                <strong>{formatInt(reach.open)}</strong> program geçen yılın tabanına göre menzilinde,{' '}
                <strong>{formatInt(reach.edge)}</strong> program sınırda.
              </p>
              <button
                type="button"
                className="button button-you"
                onClick={() => {
                  setRank(type, rank);
                  navigate('/universite');
                }}
              >
                Programları gör
              </button>
            </>
          ) : (
            <Loading error={uni.error} retry={uni.retry} label="Programlar yükleniyor" />
          )}
        </div>
      </div>
      <RankRidge curve={curve} rank={rank} onChange={(value) => setRank(type, value)} milestones={MILESTONES[type]} />
      <p className="hero-note">
        {saved
          ? `${TYPE_LABEL[type]} puan türünde ${formatInt(rank)}. sıra, 2026’da yaklaşık ${formatScore(scoreAtValue(curve, rank))} yerleştirme puanı.`
          : `Örnek olarak ${formatInt(rank)}. sıra gösteriliyor. Kendi sıranı yaz ya da pembe işareti sürükle.`}{' '}
        <a href="#/hesapla">Sıranı bilmiyorsan netlerinden hesapla</a>
      </p>
    </>
  );
}

function LgsHero({ meta }: { meta: Meta }) {
  const saved = useStore((s) => s.lgs.percentile);
  const percentile = saved ?? 10;
  const curve = meta.lgs.pctCurves[2026];
  const schools = useResource(loadSchools);
  const reach = useMemo(() => {
    if (!schools.data) return null;
    let open = 0;
    let edge = 0;
    for (const school of schools.data.schools) {
      const status = schoolStatus(school, percentile);
      if (status === 'rahat' || status === 'yetiyor') open++;
      else if (status === 'sinirda') edge++;
    }
    return { open, edge };
  }, [schools.data, percentile]);

  return (
    <>
      <div className="hero-controls">
        <div className="hero-pair">
        <div className="field">
          <label className="field-label" htmlFor="pct">
            Yüzdelik dilimin
          </label>
          <NumberInput
            id="pct"
            className="big-input"
            placeholder="Örn. 4,25"
            value={saved}
            onChange={(value) => setLgs({ percentile: value && value > 0 && value <= 100 ? value : null })}
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="lgs-score">
            ya da 2026 puanın
          </label>
          <NumberInput
            id="lgs-score"
            className="big-input"
            placeholder="Örn. 442"
            value={saved ? Math.round(scoreAtValue(curve, saved) * 100) / 100 : null}
            format={formatScore}
            onChange={(value) =>
              setLgs({ percentile: value && value >= 100 && value <= 500 ? round(valueAtScore(curve, value)) : null })
            }
          />
        </div>
        </div>
        <div className="hero-result" aria-live="polite">
          {reach ? (
            <>
              <p>
                <strong>{formatInt(reach.open)}</strong> okul seçeneği menzilinde,{' '}
                <strong>{formatInt(reach.edge)}</strong> tanesi sınırda.
              </p>
              <button
                type="button"
                className="button button-you"
                onClick={() => {
                  setLgs({ percentile });
                  navigate('/lise');
                }}
              >
                Liseleri gör
              </button>
            </>
          ) : (
            <Loading error={schools.error} retry={schools.retry} label="Liseler yükleniyor" />
          )}
        </div>
      </div>
      <div className="percent-bar">
        <input
          type="range"
          min={0}
          max={100}
          step={0.1}
          aria-label="Yüzdelik dilim"
          // Soldan sağa başarı artar
          value={100 - percentile}
          onChange={(event) => setLgs({ percentile: round(Math.max(0.01, 100 - Number(event.target.value))) })}
          style={{ '--fill': `${100 - percentile}%` } as React.CSSProperties}
        />
        <div aria-hidden>
          <span>%100</span>
          <span>%50</span>
          <span>%0</span>
        </div>
      </div>
      <p className="hero-note">
        {saved ? `Dilimin ${formatPct(percentile)}.` : `Örnek olarak ${formatPct(percentile)} dilimi gösteriliyor.`} 2026’da
        bu yaklaşık {formatScore(scoreAtValue(curve, percentile))} puana denk. <a href="#/hesapla?s=lgs">Netlerinden hesapla</a>
      </p>
    </>
  );
}

const round = (value: number) => Math.round(value * 100) / 100;

function YksEdge({ meta }: { meta: Meta }) {
  const type = useStore((s) => s.yks.type);
  const rank = useStore((s) => s.yks.ranks[type]);
  const uni = useResource(loadUni);
  const [open, setOpen] = useState<Program | null>(null);

  // Her bölümden en çok bir program: tabanı kullanıcının sırasına en yakın olanlar
  const edge = useMemo(() => {
    if (!uni.data) return [];
    const mine = rank ?? EXAMPLE[type];
    const seen = new Set<string>();
    return uni.data.programs
      .filter((p) => p.type === type && p.ranks[0] >= mine && p.uniType !== 'KKTC' && p.uniType !== 'YURTDIŞI' && !p.special)
      .sort((a, b) => a.ranks[0] - b.ranks[0])
      .filter((p) => !seen.has(p.group) && !!seen.add(p.group))
      .slice(0, 6);
  }, [uni.data, type, rank]);

  if (!uni.data || !edge.length) return null;
  return (
    <section>
      <h2>Menzilinin ucundakiler</h2>
      <p className="muted">
        Tabanı {rank ? 'senin sırana' : 'örnek sıraya'} en yakın olup hâlâ yetişebildiğin, her biri farklı bir bölümden
        programlar.
      </p>
      <ul className="rows">
        {edge.map((p) => (
          <ProgramRow key={p.code} program={p} rank={rank ?? EXAMPLE[type]} onOpen={setOpen} />
        ))}
      </ul>
      {open && (
        <ProgramDrawer
          program={open}
          data={uni.data}
          meta={meta}
          rank={rank ?? null}
          onOpen={setOpen}
          onClose={() => setOpen(null)}
        />
      )}
    </section>
  );
}

function LgsEdge({ meta }: { meta: Meta }) {
  const percentile = useStore((s) => s.lgs.percentile);
  const schools = useResource(loadSchools);
  const [open, setOpen] = useState<School | null>(null);
  const edge = useMemo(() => {
    if (!schools.data) return [];
    const mine = percentile ?? 10;
    return schools.data.schools
      .filter((s) => s.percentiles[0] >= mine)
      .sort((a, b) => a.percentiles[0] - b.percentiles[0])
      .slice(0, 6);
  }, [schools.data, percentile]);
  if (!edge.length) return null;
  return (
    <section>
      <h2>Menzilinin ucundakiler</h2>
      <p className="muted">
        Tabanı {percentile ? 'senin dilimine' : 'örnek dilime'} en yakın olup yetişebildiğin okullar. İline göre süzmek için
        lise ekranını kullan.
      </p>
      <ul className="rows">
        {edge.map((s) => (
          <SchoolRow key={s.id} school={s} percentile={percentile ?? 10} onOpen={setOpen} />
        ))}
      </ul>
      {open && <SchoolDrawer school={open} meta={meta} percentile={percentile} onClose={() => setOpen(null)} />}
    </section>
  );
}
