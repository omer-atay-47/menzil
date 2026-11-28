import { Bookmark, BookmarkCheck, ExternalLink, GitCompareArrows } from 'lucide-react';
import { useMemo } from 'react';
import { toggleCompare, toggleProgram } from '../lib/actions';
import { programStatus, STATUS } from '../lib/chance';
import { loadNets, useResource } from '../lib/data';
import { feeText, formatInt, formatNumber, formatScore } from '../lib/format';
import { netOf, YKS_SECTIONS } from '../lib/scoring';
import { useStore } from '../lib/store';
import type { Meta, Program, UniData } from '../lib/types';
import { TrendChart } from './charts';
import { ProgramTags } from './ProgramRow';
import { Drawer, StatusPill } from './ui';

const TESTS = new Map(YKS_SECTIONS.flatMap((s) => s.tests.map((t) => [t.id, { ...t, section: s.id }])));

export function LastNetsTable({ program, meta }: { program: Program; meta: Meta }) {
  const { data } = useResource(loadNets);
  const answers = useStore((s) => s.yks.answers);
  const entry = data?.[program.code];
  if (!entry) return null;
  const [year, obp, nets] = entry;
  const ids = meta.yks.typeTests[program.type];
  const entered = (id: string) => !!(answers[id]?.correct || answers[id]?.wrong);
  const hasMine = ids.some(entered);
  return (
    <section>
      <h3>Son yerleşen adayın netleri ({year})</h3>
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Test</th>
            <th scope="col">Son yerleşen</th>
            {hasMine && <th scope="col">Sen</th>}
          </tr>
        </thead>
        <tbody>
          {ids.map((id, i) => {
            const test = TESTS.get(id)!;
            const mine = netOf(answers[id], test.questions, 4);
            return (
              <tr key={id}>
                <th scope="row">
                  {test.section === 'tyt' ? 'TYT ' : id === 'ydt' ? '' : 'AYT '}
                  {test.label}
                </th>
                <td>{formatNumber(nets[i])}</td>
                {/* Girilmemiş test 0 net sayılmaz */}
                {hasMine &&
                  (entered(id) ? (
                    <td className={mine >= nets[i] ? 'good' : 'bad'}>{formatNumber(mine)}</td>
                  ) : (
                    <td>—</td>
                  ))}
              </tr>
            );
          })}
          {obp > 0 && (
            <tr>
              <th scope="row">Okul puanı (OBP)</th>
              <td>{formatNumber(obp)}</td>
              {hasMine && <td />}
            </tr>
          )}
        </tbody>
      </table>
      {!hasMine && (
        <p className="muted">
          Netlerini <a href="#/hesapla">hesaplama ekranına</a> girersen burada yan yana görürsün.
        </p>
      )}
    </section>
  );
}

export function ProgramDrawer({
  program,
  data,
  meta,
  rank,
  onOpen,
  onClose,
}: {
  program: Program;
  data: UniData;
  meta: Meta;
  rank: number | null;
  onOpen: (program: Program) => void;
  onClose: () => void;
}) {
  const saved = useStore((s) => s.list.yks.includes(program.code));
  const comparing = useStore((s) => s.compare.includes(program.code));
  const status = rank ? programStatus(program, rank) : null;

  // Aynı bölümde, taban sırası en yakın başka programlar
  const similar = useMemo(() => {
    const own = program.ranks[0];
    if (!own) return [];
    return data.programs
      .filter((p) => p.group === program.group && p.type === program.type && p.code !== program.code && p.ranks[0])
      .sort((a, b) => Math.abs(Math.log(a.ranks[0] / own)) - Math.abs(Math.log(b.ranks[0] / own)))
      .slice(0, 5);
  }, [data, program]);

  const staffLabels = ['Profesör', 'Doçent', 'Dr. öğretim üyesi', 'Araştırma görevlisi'];

  return (
    <Drawer
      title={program.group}
      contentKey={program.code}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="button" onClick={() => toggleProgram(program.code)}>
            {saved ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
            {saved ? 'Listemde' : 'Listeme ekle'}
          </button>
          <button type="button" className="button button-quiet" onClick={() => toggleCompare(program.code)}>
            <GitCompareArrows size={18} />
            {comparing ? 'Karşılaştırmada' : 'Karşılaştır'}
          </button>
        </>
      }
    >
      <div className="detail-head">
        <p className="detail-uni">{program.uni}</p>
        <p className="muted">
          {program.faculty}, {program.city}. {program.duration} yıl, {program.extra || program.language}
        </p>
        <ProgramTags program={program} />
      </div>

      {status && rank && (
        <div className={`verdict verdict-${status}`}>
          <StatusPill status={status} />
          <p>
            {STATUS[status].explain}{' '}
            {status === 'baraj' ? (
              <>Gereken sıra: ilk {formatInt(program.barrier)}.</>
            ) : program.ranks[0] ? (
              <>
                Taban {formatInt(program.ranks[0])}, senin sıran {formatInt(rank)}.
              </>
            ) : null}
          </p>
        </div>
      )}

      <dl className="figures">
        <div>
          <dt>2026 taban sırası</dt>
          <dd>{program.ranks[0] ? formatInt(program.ranks[0]) : '—'}</dd>
        </div>
        <div>
          <dt>2026 taban puanı</dt>
          <dd>{program.scores[0] ? formatScore(program.scores[0]) : '—'}</dd>
        </div>
        <div>
          <dt>Kontenjan</dt>
          <dd>
            {program.quota[0]}
            <small> ({program.filled} yerleşti)</small>
          </dd>
        </div>
        {program.barrier > 0 && (
          <div>
            <dt>Başarı sırası şartı</dt>
            <dd>İlk {formatInt(program.barrier)}</dd>
          </div>
        )}
      </dl>

      <section>
        <h3>Taban sırasının 4 yılı</h3>
        <TrendChart
          years={meta.years}
          values={program.ranks}
          format={formatInt}
          you={rank}
          caption="Yukarıdaki nokta o yıl programa girmenin daha zor olduğunu gösterir."
        />
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Yıl</th>
              <th scope="col">Taban sırası</th>
              <th scope="col">Taban puanı</th>
              <th scope="col">Kontenjan</th>
            </tr>
          </thead>
          <tbody>
            {meta.years.map((year, i) => (
              <tr key={year}>
                <th scope="row">{year}</th>
                <td>{program.ranks[i] ? formatInt(program.ranks[i]) : '—'}</td>
                <td>{program.scores[i] ? formatScore(program.scores[i]) : '—'}</td>
                <td>{program.quota[i] || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <LastNetsTable program={program} meta={meta} />

      {(program.fee > 0 || program.scholarship) && (
        <section>
          <h3>Ücret ve burs</h3>
          <p>{feeText(program.fee, program.scholarship) || 'Ücret bilgisi yayımlanmamış.'}</p>
          <p className="muted">
            2026-2027 kılavuz bilgisidir, sonraki yıllarda artar. Yurt, hazırlık ve ek ücretleri üniversiteye sor.
          </p>
        </section>
      )}

      {program.staff && (
        <section>
          <h3>Akademik kadro</h3>
          <dl className="figures">
            {program.staff.map((value, i) => (
              <div key={staffLabels[i]}>
                <dt>{staffLabels[i]}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {program.conditions.length > 0 && (
        <section>
          <h3>Tercih koşulları</h3>
          <p className="muted">Tercih etmeden önce oku. Madde numaraları ÖSYM kılavuzundakilerdir.</p>
          {program.conditions.map((id) =>
            data.conditions[id] ? (
              <details key={id}>
                <summary>
                  <span>Madde {id}</span> {data.conditions[id].slice(0, 70)}…
                </summary>
                <p>{data.conditions[id]}</p>
              </details>
            ) : null,
          )}
        </section>
      )}

      {similar.length > 0 && (
        <section>
          <h3>Aynı bölümde yakın sıralı seçenekler</h3>
          <ul className="mini-list">
            {similar.map((p) => (
              <li key={p.code}>
                <button type="button" onClick={() => onOpen(p)}>
                  <span>
                    {p.uni}
                    <small>
                      {p.city} {p.extra}
                    </small>
                  </span>
                  <strong>{formatInt(p.ranks[0])}</strong>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p>
        <a
          className="external"
          href={`https://yokatlas.yok.gov.tr/detay/${program.code}`}
          target="_blank"
          rel="noreferrer"
        >
          YÖK Atlas’ta aç (program kodu {program.code}) <ExternalLink size={15} aria-hidden />
        </a>
      </p>
    </Drawer>
  );
}
