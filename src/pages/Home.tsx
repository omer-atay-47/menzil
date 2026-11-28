import { ArrowRight, Calculator, ListOrdered, School as SchoolIcon, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { RankRidge } from '../components/RankRidge';
import { Loading, NumberInput, Segmented } from '../components/ui';
import { programStatus, schoolStatus } from '../lib/chance';
import { beyondText, scoreAtValue, valueAtScore } from '../lib/curves';
import { loadSchools, loadUni, useResource } from '../lib/data';
import { formatInt, formatPct, formatScore } from '../lib/format';
import { navigate } from '../lib/router';
import { setLgs, setRank, setYks, useStore } from '../lib/store';
import { SCORE_TYPES, TYPE_LABEL, type Meta, type ScoreType } from '../lib/types';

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
      <nav className="quick" aria-label="Neler yapabilirsin?">
        <a className="quick-lookup" href="#/sorgula">
          <strong>Bir bölüm kaç puanla kapattı?</strong>
          <span>
            <Search size={19} aria-hidden />
            Üniversite adını yaz
            <ArrowRight size={19} aria-hidden />
          </span>
        </a>
        <ul>
          <li>
            <a href="#/hesapla">
              <Calculator aria-hidden />
              <strong>Puan hesapla</strong>
              <small>Netlerinden, 4 yıl için</small>
            </a>
          </li>
          <li>
            <a href="#/lise">
              <SchoolIcon aria-hidden />
              <strong>Lise ara</strong>
              <small>{formatInt(meta.counts.schools)} seçenek</small>
            </a>
          </li>
          <li>
            <a href="#/listem">
              <ListOrdered aria-hidden />
              <strong>Tercih listem</strong>
              <small>Sırala ve denetle</small>
            </a>
          </li>
        </ul>
      </nav>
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
      // Liste ekranı gibi: herkese açık olmayan özel kontenjanlar sayılmaz
      if (p.type !== type || p.special) continue;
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
          <Segmented
            label="Puan türü"
            value={type}
            onChange={(value) => setYks({ type: value })}
            options={SCORE_TYPES.map((t) => ({ value: t, label: t }))}
          />
          <div className="hero-label">
            <span className="field-label">{mode === 'rank' ? 'Başarı sıran' : 'Yerleştirme puanın'}</span>
            <button type="button" className="link-button" onClick={() => setMode(mode === 'rank' ? 'score' : 'rank')}>
              {mode === 'rank' ? 'Puan gireceğim' : 'Sıra gireceğim'}
            </button>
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
                // Örnek sıra kullanıcının sırası olarak kaydedilmez
                onClick={() => navigate('/universite')}
              >
                {saved ? 'Programları gör' : 'Tüm programları gör'}
              </button>
            </>
          ) : (
            <Loading error={uni.error} retry={uni.retry} label="Programlar yükleniyor" />
          )}
        </div>
      </div>
      <RankRidge curve={curve} rank={rank} onChange={(value) => setRank(type, value)} milestones={MILESTONES[type]} />
      <p className="hero-note">
        {!saved
          ? `Örnek olarak ${formatInt(rank)}. sıra gösteriliyor. Kendi sıranı yaz ya da pembe işareti sürükle.`
          : rank > curve[0][1]
            ? beyondText(curve, type)
            : `${TYPE_LABEL[type]} puan türünde ${formatInt(rank)}. sıra, 2026’da yaklaşık ${formatScore(scoreAtValue(curve, rank))} yerleştirme puanı.`}{' '}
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
                onClick={() => navigate('/lise')}
              >
                {saved ? 'Liseleri gör' : 'Tüm liseleri gör'}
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
