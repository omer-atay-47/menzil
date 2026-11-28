import { Minus, Plus, RotateCcw, TriangleAlert } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { NumberInput, Segmented } from '../components/ui';
import { scoreAtValue, valueAtScore } from '../lib/curves';
import { formatInt, formatNumber, formatPct, formatScore, parseNumber } from '../lib/format';
import { navigate, setParams, useRoute } from '../lib/router';
import { computeLgs, computeYks, LGS_TESTS, netOf, YKS_SECTIONS, type Answers, type TestInfo } from '../lib/scoring';
import { setLgs, setRank, setYks, useStore } from '../lib/store';
import { SCORE_TYPES, TYPE_LABEL, type Meta, type ScoreType } from '../lib/types';

export function Calculator({ meta }: { meta: Meta }) {
  const { params } = useRoute();
  const mode = params.get('s') ?? 'yks';
  return (
    <>
      <div className="page-head">
        <h1>Puan ve sıralama hesapla</h1>
        <Segmented
          label="Hesaplama türü"
          value={mode}
          onChange={(value) => setParams({ s: value === 'yks' ? null : value })}
          options={[
            { value: 'yks', label: 'YKS' },
            { value: 'lgs', label: 'LGS' },
            { value: 'cevir', label: 'Sıra ↔ puan' },
          ]}
        />
      </div>
      {mode === 'lgs' ? <Lgs meta={meta} /> : mode === 'cevir' ? <Converter meta={meta} /> : <Yks meta={meta} />}
    </>
  );
}

/** Doğru / yanlış girişi: yazılabilir ve artırılıp azaltılabilir. */
function Counter({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: string;
  max: number;
  onChange: (value: string) => void;
}) {
  const number = Number(value) || 0;
  const set = (next: number) => onChange(String(Math.min(max, Math.max(0, next))));
  return (
    <span className="counter">
      <button type="button" tabIndex={-1} aria-label={`${label} azalt`} disabled={number <= 0} onClick={() => set(number - 1)}>
        <Minus size={14} />
      </button>
      <input
        inputMode="numeric"
        enterKeyHint="done"
        aria-label={label}
        placeholder="0"
        value={value}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '');
          if (digits === '') onChange('');
          else set(Number(digits));
        }}
      />
      <button type="button" tabIndex={-1} aria-label={`${label} artır`} disabled={number >= max} onClick={() => set(number + 1)}>
        <Plus size={14} />
      </button>
    </span>
  );
}

function TestRow({
  test,
  answers,
  divisor,
  onChange,
}: {
  test: TestInfo;
  answers: Answers;
  divisor: number;
  onChange: (answers: Answers) => void;
}) {
  const answer = answers[test.id] ?? { correct: '', wrong: '' };
  const correct = Number(answer.correct) || 0;
  const wrong = Number(answer.wrong) || 0;
  const set = (patch: Partial<typeof answer>) => onChange({ ...answers, [test.id]: { ...answer, ...patch } });
  const net = netOf(answer, test.questions, divisor);
  return (
    <div className="test-row">
      <span className="test-name">
        {test.label}
        <small>{test.questions} soru</small>
      </span>
      <Counter
        label={`${test.label} doğru`}
        value={answer.correct}
        max={test.questions}
        onChange={(value) => {
          const room = test.questions - Number(value || 0);
          set({ correct: value, wrong: wrong > room ? String(room) : answer.wrong });
        }}
      />
      <Counter
        label={`${test.label} yanlış`}
        value={answer.wrong}
        max={test.questions - correct}
        onChange={(value) => set({ wrong: value })}
      />
      <output className="net" aria-label={`${test.label} net`}>
        {answer.correct || answer.wrong ? formatNumber(net) : '—'}
      </output>
      <span className="bubble-bar" aria-hidden>
        <i style={{ width: `${(correct / test.questions) * 100}%` }} />
        <i style={{ width: `${(wrong / test.questions) * 100}%` }} />
      </span>
    </div>
  );
}

function ColumnHeads() {
  return (
    <div className="test-row test-heads" aria-hidden>
      <span />
      <span>Doğru</span>
      <span>Yanlış</span>
      <span>Net</span>
    </div>
  );
}

function Yks({ meta }: { meta: Meta }) {
  const { answers, diploma, placedBefore, year } = useStore((s) => s.yks);
  const diplomaValue = parseNumber(diploma);
  const diplomaValid = diplomaValue !== null && diplomaValue >= 50 && diplomaValue <= 100 ? diplomaValue : null;

  const byYear = useMemo(
    () => meta.years.map((y) => ({ year: y, results: computeYks(meta, y, answers, diplomaValid, placedBefore) })),
    [meta, answers, diplomaValid, placedBefore],
  );
  const current = byYear.find((r) => r.year === year)!.results;
  const [open, setOpen] = useState<string[]>(['tyt', 'say', 'ede']);
  const estimated = year === 2026;
  const diplomaInput = useRef<HTMLInputElement>(null);

  const use = (type: ScoreType, rank: number) => {
    setRank(type, rank);
    setYks({ type });
    navigate('/universite');
  };

  return (
    <div className="calc">
      <div className="calc-form">
        <div className="panel school-score">
          <label className="field">
            <span className="field-label">Diploma notu (50-100)</span>
            <input
              ref={diplomaInput}
              className="input"
              inputMode="decimal"
              placeholder="Örn. 85,40"
              value={diploma}
              aria-invalid={diploma !== '' && diplomaValid === null}
              onChange={(e) => setYks({ diploma: e.target.value })}
            />
            {diploma !== '' && diplomaValid === null && <small className="error">50 ile 100 arasında bir not yaz.</small>}
            {diploma === '' && <small className="muted">Yazmazsan okul puanı eklenmez.</small>}
          </label>
          <label className="switch">
            <input type="checkbox" checked={placedBefore} onChange={(e) => setYks({ placedBefore: e.target.checked })} />
            Geçen yıl bir programa yerleştim
            <small>Okul puanının katkısı yarıya iner.</small>
          </label>
        </div>

        {YKS_SECTIONS.map((section) => {
          const expanded = open.includes(section.id);
          const filled = section.tests.filter((t) => answers[t.id]?.correct || answers[t.id]?.wrong);
          const total = filled.reduce((sum, t) => sum + netOf(answers[t.id], t.questions, 4), 0);
          return (
            <section className="panel" key={section.id}>
              <h2>
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpen(expanded ? open.filter((o) => o !== section.id) : [...open, section.id])}
                >
                  <span>
                    {section.title}
                    <small>{section.hint}</small>
                  </span>
                  <em>{filled.length ? `${formatNumber(total)} net` : expanded ? 'Kapat' : 'Aç'}</em>
                </button>
              </h2>
              {expanded && (
                <>
                  <ColumnHeads />
                  {section.tests.map((test) => (
                    <TestRow
                      key={test.id}
                      test={test}
                      answers={answers}
                      divisor={4}
                      onChange={(next) => setYks({ answers: next })}
                    />
                  ))}
                </>
              )}
            </section>
          );
        })}
        <button type="button" className="link-button" onClick={() => setYks({ answers: {} })}>
          <RotateCcw size={15} aria-hidden /> Tüm netleri sıfırla
        </button>
      </div>

      <div className="calc-result" aria-live="polite">
        <div className="result-card">
          <div className="field">
            <span className="field-label">Hangi yılın sınavına göre?</span>
            <Segmented
              label="Yıl"
              value={year}
              onChange={(value) => setYks({ year: value })}
              options={[...meta.years].reverse().map((y) => ({ value: y, label: String(y) }))}
            />
          </div>
          {current.length > 0 && diplomaValid === null && (
            <div className="result-warning" role="note">
              <TriangleAlert size={18} aria-hidden />
              <p>
                <strong>Diploma notun eksik.</strong> Sıralar okul puanı eklenmeden hesaplandı. Notunu yazınca gerçeğe
                yakın, çok daha iyi bir sıra görürsün.{' '}
                <button
                  type="button"
                  className="link-button"
                  onClick={() => {
                    diplomaInput.current?.focus();
                    diplomaInput.current?.scrollIntoView({ block: 'center' });
                  }}
                >
                  Diploma notunu yaz
                </button>
              </p>
            </div>
          )}
          {current.length ? (
            <ul className="scores">
              {current.map((r) => (
                <li key={r.type}>
                  <span className="score-type">
                    {r.type}
                    <small>{r.type === 'TYT' ? '2 yıllık' : TYPE_LABEL[r.type]}</small>
                  </span>
                  <span className="score-rank">
                    <strong>{formatInt(r.rank)}</strong>
                    <small>{diplomaValid === null ? 'okul puansız sıra' : 'yerleştirme sırası'}</small>
                  </span>
                  <span className="score-points">
                    <strong>
                      {formatScore(r.placement)}
                      {r.margin > 0 && <i title="Tahmin payı"> ±{r.margin}</i>}
                    </strong>
                    <small>{diplomaValid === null ? 'sınav puanı' : `sınav puanı ${formatScore(r.raw)}`}</small>
                  </span>
                  <button type="button" className="link-button" onClick={() => use(r.type, r.rank)}>
                    {r.type} bölümlerini bu sırayla gör
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="result-empty">
              <strong>Netlerini gir, puanın burada belirsin.</strong>
              <p>Hesap için TYT Türkçe ya da matematikte en az 0,5 net gerekir.</p>
            </div>
          )}
          <p className="result-note">
            {estimated
              ? '2026 katsayıları tahmindir: ÖSYM’nin 2026 test istatistikleri ve önceki yılların gerçek katsayılarından hesaplanır. ± değeri olası sapmadır.'
              : `${year} katsayıları, o yıl programlara son yerleşen adayların gerçek net ve puanlarından çözülmüştür.`}{' '}
            Meslek lisesi ek puanı hesaba katılmaz.
          </p>
        </div>
      </div>

      {current.length > 0 && (
        <section className="calc-years">
          <h2>Aynı netlerle hangi yıl kaçıncı olurdun?</h2>
          <p className="muted">
            Her yılın soru zorluğu farklı olduğu için aynı netler farklı sıraya denk gelir. 2025 ve öncesinin uç sıraları
            yaklaşıktır.{diplomaValid === null && ' Bu tabloda da okul puanı ekli değil.'}
          </p>
          <div className="table-scroll">
            <table className="data-table year-table">
              <thead>
                <tr>
                  <th scope="col">Puan türü</th>
                  {[...meta.years].reverse().map((y) => (
                    <th scope="col" key={y} className={y === year ? 'is-current' : ''}>
                      {y}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {SCORE_TYPES.filter((t) => current.some((r) => r.type === t)).map((type) => (
                  <tr key={type}>
                    <th scope="row">{type}</th>
                    {[...byYear].reverse().map((row) => {
                      const r = row.results.find((x) => x.type === type);
                      return (
                        <td key={row.year} className={row.year === year ? 'is-current' : ''}>
                          {r ? (
                            <>
                              <strong>{formatInt(r.rank)}</strong>
                              <small>{formatScore(r.placement)}</small>
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

/** 2026 merkezî sınavına giren öğrenci sayısı (MEB sınav raporu) */
const LGS_CANDIDATES_2026 = 994358;

function Lgs({ meta }: { meta: Meta }) {
  const answers = useStore((s) => s.lgs.answers);
  const score = computeLgs(meta, answers);
  const curves = meta.lgs.pctCurves;
  const percentile = score === null ? null : valueAtScore(curves[2026], score);
  return (
    <div className="calc">
      <div className="calc-form">
        {(['Sözel', 'Sayısal'] as const).map((session) => (
          <section className="panel" key={session}>
            <h2>{session} bölüm</h2>
            <ColumnHeads />
            {LGS_TESTS.filter((t) => t.session === session).map((test) => (
              <TestRow
                key={test.id}
                test={test}
                answers={answers}
                divisor={3}
                onChange={(next) => setLgs({ answers: next })}
              />
            ))}
          </section>
        ))}
        <button type="button" className="link-button" onClick={() => setLgs({ answers: {} })}>
          <RotateCcw size={15} aria-hidden /> Tüm netleri sıfırla
        </button>
      </div>
      <div className="calc-result" aria-live="polite">
        <div className="result-card">
          {score !== null && percentile !== null ? (
            <>
              <div className="lgs-score">
                <strong>{formatScore(score)}</strong>
                <small>tahmini merkezî sınav puanı, ±{meta.lgs.model.margin}</small>
              </div>
              <dl className="lgs-figures">
                <div>
                  <dt>2026 yüzdelik dilim</dt>
                  <dd>{formatPct(Math.round(percentile * 100) / 100)}</dd>
                </div>
                <div>
                  <dt>2026 yaklaşık sıra</dt>
                  <dd>{formatInt(Math.max(1, (percentile / 100) * LGS_CANDIDATES_2026))}</dd>
                </div>
              </dl>
              <button
                type="button"
                className="button button-you"
                onClick={() => {
                  setLgs({ percentile: Math.round(percentile * 100) / 100 });
                  navigate('/lise');
                }}
              >
                Bu dilimle liseleri gör
              </button>
              <table className="data-table">
                <caption>Bu puan diğer yıllarda hangi dilime denk gelirdi?</caption>
                <tbody>
                  {meta.years.map((year) => (
                    <tr key={year}>
                      <th scope="row">{year}</th>
                      <td>{formatPct(Math.round(valueAtScore(curves[year], score) * 100) / 100)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ) : (
            <div className="result-empty">
              <strong>Netlerini gir, puanın burada belirsin.</strong>
              <p>LGS’de 3 yanlış 1 doğruyu götürür.</p>
            </div>
          )}
          <p className="result-note">
            MEB her testin standart sapmasını yayımlamadığı için bu hesap tahmindir. Katsayılar 2026 sınav raporundaki
            güçlük ve güvenirlik değerlerinden türetilir. Yüzdelik dilim, okulların açıklanan taban puanı ve dilimlerinden
            hesaplanır.
          </p>
        </div>
      </div>
    </div>
  );
}

function Converter({ meta }: { meta: Meta }) {
  const type = useStore((s) => s.yks.type);
  const [from, setFrom] = useState<'puan' | 'sira'>('puan');
  const [value, setValue] = useState<number | null>(null);
  const valid = value !== null && (from === 'puan' ? value >= 100 && value <= 560 : value >= 1);
  return (
    <section className="panel converter">
      <p className="muted">
        Bir yerleştirme puanının hangi sıraya, bir sıranın da hangi puana denk geldiğini yıl yıl gör. İlk sayfadaki
        sıralaman değişmez.
      </p>
      <div className="query-bar">
        <Segmented
          label="Puan türü"
          value={type}
          onChange={(t) => setYks({ type: t })}
          options={SCORE_TYPES.map((t) => ({ value: t, label: t }))}
        />
        <Segmented
          label="Neyi biliyorsun?"
          value={from}
          onChange={(next) => {
            setFrom(next);
            setValue(null);
          }}
          options={[
            { value: 'puan', label: 'Puanım var' },
            { value: 'sira', label: 'Sıram var' },
          ]}
        />
        <NumberInput
          key={from}
          className="input"
          integerOnly={from === 'sira'}
          aria-label={from === 'puan' ? 'Yerleştirme puanı' : 'Başarı sırası'}
          placeholder={from === 'puan' ? 'Örn. 405,30' : 'Örn. 75.000'}
          value={value}
          format={from === 'sira' ? formatInt : undefined}
          onChange={setValue}
        />
      </div>
      {valid ? (
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Yıl</th>
              <th scope="col">{from === 'puan' ? 'Denk gelen sıra' : 'Denk gelen puan'}</th>
            </tr>
          </thead>
          <tbody>
            {meta.years.map((year) => {
              const curve = meta.yks.rankCurves[year][type];
              return (
                <tr key={year}>
                  <th scope="row">{year}</th>
                  <td>
                    {from === 'puan'
                      ? formatInt(valueAtScore(curve, value))
                      : value > curve[0][1]
                        ? `O yıl yaklaşık ${formatInt(curve[0][1])} aday sıralandı`
                        : formatScore(scoreAtValue(curve, value))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <p>
          {value === null
            ? 'Bir değer yazınca sonuç burada görünür.'
            : 'Puan 100 ile 560 arasında, sıra en az 1 olmalı.'}
        </p>
      )}
    </section>
  );
}
