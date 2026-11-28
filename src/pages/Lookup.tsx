import { ArrowLeft, Bookmark, BookmarkCheck, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { LastNetsTable, ProgramDrawer } from '../components/ProgramDrawer';
import { ProgramTags, UNI_TYPE_LABEL } from '../components/ProgramRow';
import { Empty, Loading, SearchField, StatusPill } from '../components/ui';
import { toggleProgram } from '../lib/actions';
import { programStatus } from '../lib/chance';
import { loadUni, useResource } from '../lib/data';
import { formatInt, formatScore } from '../lib/format';
import { indexUniversities, inYear, latestBase, programText, searchLookup, type UniEntry } from '../lib/lookup';
import { navigate, useRoute } from '../lib/router';
import { useStore } from '../lib/store';
import { matches } from '../lib/text';
import type { Meta, Program, UniData } from '../lib/types';

const SHOWN = 25;

/** Üniversite yaz → bölüm seç → son yerleşenin puanı. Adım adres çubuğunda tutulur; geri tuşu çalışır. */
export function Lookup({ meta }: { meta: Meta }) {
  const { params } = useRoute();
  const uni = useResource(loadUni);
  const [query, setQuery] = useState('');
  // Bölüm araması seçilen üniversiteye aittir; başka üniversitede boş başlar
  const [search, setSearch] = useState({ name: '', text: '' });
  const index = useMemo(() => (uni.data ? indexUniversities(uni.data.programs) : []), [uni.data]);

  const name = params.get('u');
  const code = Number(params.get('p')) || null;
  const chosen = name ? index.find((entry) => entry.name === name) : undefined;
  const program = chosen?.programs.find((p) => p.code === code);

  // Gövdeli yazım: scrollTo bazı tarayıcılarda söz döndürür, React onu temizlik işlevi sanır.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [name, code]);

  const pick = (university: string, department: string) => {
    setSearch({ name: university, text: department });
    navigate('/sorgula', { u: university });
  };

  return (
    <div className="lookup">
      <h1>Bölüm kaç puanla kapattı?</h1>
      {!uni.data ? (
        <Loading error={uni.error} retry={uni.retry} label="Üniversiteler yükleniyor" />
      ) : !chosen ? (
        <PickUniversity index={index} query={query} onQuery={setQuery} onPick={pick} />
      ) : !program ? (
        <PickProgram
          meta={meta}
          entry={chosen}
          filter={search.name === chosen.name ? search.text : ''}
          onFilter={(text) => setSearch({ name: chosen.name, text })}
        />
      ) : (
        <Answer key={program.code} meta={meta} data={uni.data} entry={chosen} program={program} />
      )}
    </div>
  );
}

function PickUniversity({
  index,
  query,
  onQuery,
  onPick,
}: {
  index: UniEntry[];
  query: string;
  onQuery: (query: string) => void;
  onPick: (university: string, department: string) => void;
}) {
  const { found, department } = useMemo(() => searchLookup(index, query), [index, query]);
  return (
    <>
      <p className="muted">Üniversitenin adını yaz, listeden seç.</p>
      <SearchField value={query} onChange={onQuery} placeholder="Örn. Hacettepe, ODTÜ, Ege" />
      {found.length > 0 && (
        <ul className="pick-list">
          {found.slice(0, SHOWN).map((entry) => (
            <li key={entry.name}>
              <button type="button" onClick={() => onPick(entry.name, department)}>
                <span>
                  <strong>{entry.name}</strong>
                  <small>
                    {entry.cities[0]}, {UNI_TYPE_LABEL[entry.type]}
                  </small>
                </span>
                <ChevronRight size={18} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="muted" role="status">
        {query && !found.length && 'Bu ada uyan üniversite bulunamadı. Adın bir bölümünü yazmayı dene.'}
        {department && `“${department}” araması, seçtiğin üniversitenin bölümlerine uygulanır. `}
        {found.length > SHOWN && `${formatInt(found.length - SHOWN)} üniversite daha var; aramayı daralt.`}
      </p>
    </>
  );
}

function PickProgram({
  meta,
  entry,
  filter,
  onFilter,
}: {
  meta: Meta;
  entry: UniEntry;
  filter: string;
  onFilter: (filter: string) => void;
}) {
  const searchable = useMemo(() => entry.programs.map((p) => ({ p, text: programText(p) })), [entry]);
  const shown = searchable.filter((item) => matches(item.text, filter));
  return (
    <>
      <div className="lookup-chosen">
        <h2>{entry.name}</h2>
        <button type="button" className="link-button" onClick={() => navigate('/sorgula')}>
          <ArrowLeft size={16} aria-hidden /> Üniversiteyi değiştir
        </button>
      </div>
      <SearchField value={filter} onChange={onFilter} placeholder="Bölüm ara, örn. bilgisayar" />
      {shown.length ? (
        <ul className="pick-list">
          {shown.map(({ p }) => {
            const i = latestBase(p);
            return (
              <li key={p.code}>
                <button type="button" onClick={() => navigate('/sorgula', { u: entry.name, p: String(p.code) })}>
                  <span>
                    <strong>{p.group}</strong>
                    <small>
                      {[p.type, p.extra, p.faculty].filter(Boolean).join(', ')}
                    </small>
                  </span>
                  <span className="pick-score">
                    {i < 0 ? (
                      <small>taban yok</small>
                    ) : (
                      <>
                        <strong>{formatScore(p.scores[i])}</strong>
                        <small>{i === 0 ? 'puan' : `${meta.years[i]} puanı`}</small>
                      </>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty title="Bu üniversitede eşleşen bölüm yok">
          <p>Başka bir sözcük dene ya da üniversiteyi değiştir.</p>
        </Empty>
      )}
    </>
  );
}

function Answer({
  meta,
  data,
  entry,
  program,
}: {
  meta: Meta;
  data: UniData;
  entry: UniEntry;
  program: Program;
}) {
  const saved = useStore((s) => s.list.yks.includes(program.code));
  const rank = useStore((s) => s.yks.ranks[program.type]) ?? null;
  const [open, setOpen] = useState<Program | null>(null);
  const i = latestBase(program);
  const year = meta.years[i];
  return (
    <>
      <div className="lookup-chosen">
        <button
          type="button"
          className="link-button"
          onClick={() => navigate('/sorgula', { u: entry.name })}
        >
          <ArrowLeft size={16} aria-hidden /> Başka bölüm seç
        </button>
      </div>
      <article className="answer">
        <header>
          <h2>{program.group}</h2>
          <p>
            {program.uni}, {program.city}
          </p>
          <p className="muted">
            {[program.type, program.extra, program.faculty].filter(Boolean).join(', ')}
          </p>
          <ProgramTags program={program} />
        </header>

        {i < 0 ? (
          <p className="answer-none">Bu programda son dört yılda taban puanı oluşmadı.</p>
        ) : (
          <dl className="answer-main">
            <div>
              <dt>{inYear(year)} son yerleşenin puanı</dt>
              <dd>{formatScore(program.scores[i])}</dd>
            </div>
            <div>
              <dt>Başarı sırası</dt>
              <dd>{program.ranks[i] ? formatInt(program.ranks[i]) : '—'}</dd>
            </div>
          </dl>
        )}
        {i > 0 && (
          <p className="muted">
            {inYear(meta.years[0])} taban oluşmadı; en son veri {year} yılına ait.
          </p>
        )}
        {rank && (
          <p className="answer-you">
            <StatusPill status={programStatus(program, rank)} /> Senin {program.type} sıran {formatInt(rank)}.
          </p>
        )}

        <div className="answer-actions">
          <button type="button" className="button" onClick={() => toggleProgram(program.code)}>
            {saved ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
            {saved ? 'Listemde' : 'Listeme ekle'}
          </button>
          <button type="button" className="button button-quiet" onClick={() => setOpen(program)}>
            Ücret, koşullar ve fazlası
          </button>
        </div>
      </article>

      <section>
        <h3>Yıllara göre</h3>
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Yıl</th>
              <th scope="col">Son yerleşen puanı</th>
              <th scope="col">Sırası</th>
              <th scope="col">Kontenjan</th>
            </tr>
          </thead>
          <tbody>
            {meta.years.map((y, n) => (
              <tr key={y}>
                <th scope="row">{y}</th>
                <td>{program.scores[n] ? formatScore(program.scores[n]) : '—'}</td>
                <td>{program.ranks[n] ? formatInt(program.ranks[n]) : '—'}</td>
                <td>{program.quota[n] || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted">
          Puan, genel kontenjana son yerleşen adayın yerleştirme puanıdır. Kaynak: YÖK Atlas; tercih öncesi resmî
          kılavuzdan kontrol et.
        </p>
      </section>

      <LastNetsTable program={program} meta={meta} />

      {open && (
        <ProgramDrawer
          program={open}
          data={data}
          meta={meta}
          rank={rank}
          onOpen={setOpen}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}
