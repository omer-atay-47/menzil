import { Download, SlidersHorizontal } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { ProgramDrawer } from '../components/ProgramDrawer';
import { ProgramRow, UNI_TYPE_LABEL } from '../components/ProgramRow';
import { Drawer, Empty, Loading, MultiPicker, NumberInput, SearchField, Segmented } from '../components/ui';
import { loadUni, useResource } from '../lib/data';
import { downloadCsv } from '../lib/export';
import { filterPrograms, readProgramFilters, type ProgramFilters, type ReachFilter } from '../lib/filters';
import { formatInt, formatScore } from '../lib/format';
import { useCanDownload } from '../lib/host';
import { beyondText, scoreAtValue } from '../lib/curves';
import { navigate, setParams, useRoute } from '../lib/router';
import { setRank, setYks, useStore } from '../lib/store';
import { compareTr } from '../lib/text';
import { SCORE_TYPES, type Meta, type Program, type UniData } from '../lib/types';

const PAGE = 30;

const REACH_OPTIONS: { value: ReachFilter; label: string }[] = [
  { value: 'menzil', label: 'Menzilim' },
  { value: 'rahat', label: 'Rahat' },
  { value: 'yetiyor', label: 'Yetiyor' },
  { value: 'sinirda', label: 'Sınırda' },
  { value: 'zor', label: 'Zor' },
  { value: 'hepsi', label: 'Hepsi' },
];

const FILTER_KEYS = ['bolum', 'sehir', 'uni', 'tur', 'burs', 'dil', 'ogretim', 'ozel', 'akr'];

function Filters({ data, filters, type }: { data: UniData; filters: ProgramFilters; type: string }) {
  // Seçenekler yalnızca o puan türünde programı olanlar
  const options = useMemo(() => {
    const own = data.programs.filter((p) => p.type === type);
    const unique = (pick: (p: Program) => string) => [...new Set(own.map(pick))].sort(compareTr);
    return {
      groups: unique((p) => p.group),
      cities: unique((p) => p.city),
      universities: unique((p) => p.uni),
      languages: unique((p) => p.language),
      modes: unique((p) => p.mode),
    };
  }, [data, type]);
  const pick = (key: string) => (value: string[]) => setParams({ [key]: value.join('|') || null });
  const toggle = (key: string, current: string[], value: string) =>
    pick(key)(current.includes(value) ? current.filter((v) => v !== value) : [...current, value]);

  return (
    <div className="filters">
      <MultiPicker label="Bölüm" options={options.groups} selected={filters.groups} onChange={pick('bolum')} />
      <MultiPicker label="Şehir" options={options.cities} selected={filters.cities} onChange={pick('sehir')} />
      <MultiPicker label="Üniversite" options={options.universities} selected={filters.universities} onChange={pick('uni')} />
      <fieldset>
        <legend>Üniversite türü</legend>
        <div className="chips">
          {Object.entries(UNI_TYPE_LABEL).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className="chip"
              aria-pressed={filters.uniTypes.includes(value)}
              onClick={() => toggle('tur', filters.uniTypes, value)}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Ücret ve burs</legend>
        <div className="chips">
          {['Devlet (ücretsiz/harçlı)', 'Burslu', '%50 İndirimli', '%25 İndirimli', 'Ücretli'].map((value) => (
            <button
              key={value}
              type="button"
              className="chip"
              aria-pressed={filters.scholarships.includes(value)}
              onClick={() => toggle('burs', filters.scholarships, value)}
            >
              {value}
            </button>
          ))}
        </div>
      </fieldset>
      <MultiPicker label="Öğretim dili" options={options.languages} selected={filters.languages} onChange={pick('dil')} />
      <MultiPicker label="Öğretim türü" options={options.modes} selected={filters.modes} onChange={pick('ogretim')} />
      <label className="switch">
        <input
          type="checkbox"
          checked={filters.accredited}
          onChange={(e) => setParams({ akr: e.target.checked ? '1' : null })}
        />
        Yalnızca akredite programlar
      </label>
      <label className="switch">
        <input
          type="checkbox"
          checked={filters.special}
          onChange={(e) => setParams({ ozel: e.target.checked ? '1' : null })}
        />
        Özel kontenjanları da göster
        <small>KKTC uyruklu, meslek lisesi (M.T.O.K.) gibi herkese açık olmayanlar</small>
      </label>
      <button
        type="button"
        className="link-button"
        onClick={() => setParams(Object.fromEntries([...FILTER_KEYS, 'q'].map((k) => [k, null])))}
      >
        Tüm filtreleri temizle
      </button>
    </div>
  );
}

export function Universities({ meta }: { meta: Meta }) {
  const { data, error, retry } = useResource(loadUni);
  const type = useStore((s) => s.yks.type);
  const rank = useStore((s) => s.yks.ranks[type]) ?? null;
  const { params } = useRoute();
  const filters = useMemo(() => readProgramFilters(params, !!rank), [params, rank]);
  const deferred = useDeferredValue(filters);
  const [limit, setLimit] = useState(PAGE);
  const [panel, setPanel] = useState(false);
  const canDownload = useCanDownload();

  const results = useMemo(
    () => (data ? filterPrograms(data.programs, type, rank, deferred) : []),
    [data, type, rank, deferred],
  );
  // Program paneli açılıp kapanınca (?p) liste başa dönmesin: yalnız süzgeçler değişince sıfırlanır
  const filterKey = JSON.stringify(deferred);
  useEffect(() => setLimit(PAGE), [type, rank, filterKey]);

  // Adres çubuğundaki ?p=kod açık program panelini tutar; geri tuşu kapatır.
  const open = data?.byCode.get(Number(params.get('p'))) ?? null;
  const openProgram = (program: Program) => {
    const next = Object.fromEntries(params);
    navigate('/universite', { ...next, p: String(program.code) });
  };

  const active = FILTER_KEYS.filter((key) => params.get(key)).length;
  const curve = meta.yks.rankCurves[2026][type];

  if (!data) return <Loading error={error} retry={retry} label="21 bin program yükleniyor" />;

  return (
    <>
      <div className="page-head">
        <h1>Üniversite programları</h1>
        <div className="query-bar">
          <Segmented
            label="Puan türü"
            value={type}
            onChange={(value) => {
              setYks({ type: value });
              setParams({ bolum: null, p: null });
            }}
            options={SCORE_TYPES.map((t) => ({ value: t, label: t }))}
          />
          <label className="rank-field">
            <span>Başarı sıran</span>
            <NumberInput
              key={type}
              className="input"
              integerOnly
              placeholder="Sıranı yaz"
              value={rank}
              format={formatInt}
              onChange={(value) => setRank(type, value)}
            />
          </label>
          <p className="muted">
            {!rank
              ? 'Sıranı yazınca her programın yanında durumun görünür.'
              : rank > curve[0][1]
                ? beyondText(curve, type)
                : `2026’da yaklaşık ${formatScore(scoreAtValue(curve, rank))} yerleştirme puanı.`}{' '}
            <a href="#/hesapla">Netlerinden hesapla</a>
          </p>
        </div>
      </div>

      <div className="browse">
        <aside className="sidebar" aria-label="Filtreler">
          <Filters data={data} filters={filters} type={type} />
        </aside>
        <div className="results">
          <div className="toolbar">
            <SearchField
              value={filters.query}
              onChange={(q) => setParams({ q: q || null })}
              placeholder="Bölüm, üniversite, şehir"
              label="Bölüm, üniversite, şehir ya da program kodu ara"
            />
            <button type="button" className="button button-quiet filter-toggle" onClick={() => setPanel(true)}>
              <SlidersHorizontal size={18} /> Filtreler{active ? ` (${active})` : ''}
            </button>
            <select
              className="input"
              aria-label="Sıralama ölçütü"
              value={filters.sort}
              onChange={(e) => setParams({ sirala: e.target.value === 'taban' ? null : e.target.value })}
            >
              <option value="taban">En yüksek tabandan</option>
              {rank && <option value="yakin">Sırama en yakından</option>}
              <option value="kontenjan">Kontenjanı çok olandan</option>
              <option value="zorlasan">En hızlı zorlaşandan</option>
              <option value="ucret">Ücreti az olandan</option>
              <option value="universite">Üniversite adına göre</option>
            </select>
          </div>
          {rank && (
            <div className="chips reach" role="group" aria-label="Durum">
              {REACH_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`chip chip-${option.value}`}
                  aria-pressed={filters.reach === option.value}
                  onClick={() => setParams({ durum: option.value })}
                >
                  {option.label}
                </button>
              ))}
            </div>
          )}
          <div className="count-line">
            <p aria-live="polite">
              <strong>{formatInt(results.length)}</strong> program
              {results.length > 0 && `, ${formatInt(new Set(results.map((p) => p.uni)).size)} üniversite`}
            </p>
            {canDownload && results.length > 0 && (
              <button
                type="button"
                className="link-button"
                onClick={() =>
                  downloadCsv('menzil-programlar.csv', [
                    ['Kod', 'Bölüm', 'Ek', 'Üniversite', 'Şehir', 'Puan türü', 'Taban sırası 2026', 'Taban puanı 2026', 'Kontenjan'],
                    ...results.map((p) => [
                      p.code, p.group, p.extra, p.uni, p.city, p.type, p.ranks[0] || '', p.scores[0] || '', p.quota[0],
                    ]),
                  ])
                }
              >
                <Download size={15} aria-hidden /> Excel için indir
              </button>
            )}
          </div>
          {results.length ? (
            <>
              <ul className="rows">
                {results.slice(0, limit).map((p) => (
                  <ProgramRow key={p.code} program={p} rank={rank} onOpen={openProgram} />
                ))}
              </ul>
              {results.length > limit && (
                <button type="button" className="button button-quiet more" onClick={() => setLimit(limit + PAGE)}>
                  {PAGE} program daha göster
                </button>
              )}
            </>
          ) : (
            <Empty title="Bu seçimlerle program bulunamadı">
              <p>
                {rank && filters.reach !== 'hepsi'
                  ? 'Durum seçimini “Hepsi” yapmayı ya da filtreleri azaltmayı dene.'
                  : 'Aramayı kısaltmayı ya da filtreleri temizlemeyi dene.'}
              </p>
              <button
                type="button"
                className="button"
                onClick={() => setParams({ ...Object.fromEntries([...FILTER_KEYS, 'q'].map((k) => [k, null])), durum: 'hepsi' })}
              >
                Filtreleri temizle
              </button>
            </Empty>
          )}
        </div>
      </div>

      {panel && (
        <Drawer
          title="Filtreler"
          onClose={() => setPanel(false)}
          footer={
            <button type="button" className="button" onClick={() => setPanel(false)}>
              {formatInt(results.length)} programı göster
            </button>
          }
        >
          <Filters data={data} filters={filters} type={type} />
        </Drawer>
      )}
      {open && (
        <ProgramDrawer
          program={open}
          data={data}
          meta={meta}
          rank={open.type === type ? rank : null}
          onOpen={openProgram}
          onClose={() => setParams({ p: null })}
        />
      )}
    </>
  );
}
