import { Download, SlidersHorizontal } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { SchoolDrawer, SchoolRow } from '../components/school';
import { Drawer, Empty, Loading, MultiPicker, NumberInput, SearchField, Segmented } from '../components/ui';
import { scoreAtValue } from '../lib/curves';
import { loadSchools, useResource } from '../lib/data';
import { downloadCsv } from '../lib/export';
import { filterSchools, readSchoolFilters, type ReachFilter, type SchoolFilters } from '../lib/filters';
import { formatInt } from '../lib/format';
import { useCanDownload } from '../lib/host';
import { setParams, useRoute } from '../lib/router';
import { setLgs, useStore } from '../lib/store';
import { compareTr } from '../lib/text';
import type { Meta, School, SchoolData } from '../lib/types';

const PAGE = 30;
const FILTER_KEYS = ['il', 'ilce', 'tur', 'dil', 'pansiyon'];

const REACH_OPTIONS: { value: ReachFilter; label: string }[] = [
  { value: 'menzil', label: 'Menzilim' },
  { value: 'rahat', label: 'Rahat' },
  { value: 'yetiyor', label: 'Yetiyor' },
  { value: 'sinirda', label: 'Sınırda' },
  { value: 'zor', label: 'Zor' },
  { value: 'hepsi', label: 'Hepsi' },
];

function Filters({ data, filters }: { data: SchoolData; filters: SchoolFilters }) {
  const districts = useMemo(
    () =>
      [...new Set(data.schools.filter((s) => filters.cities.includes(s.city)).map((s) => s.district))].sort(compareTr),
    [data, filters.cities],
  );
  const pick = (key: string) => (value: string[]) => setParams({ [key]: value.join('|') || null });
  return (
    <div className="filters">
      <MultiPicker
        label="İl"
        options={data.cities}
        selected={filters.cities}
        onChange={(value) => setParams({ il: value.join('|') || null, ilce: null })}
      />
      {filters.cities.length > 0 && (
        <MultiPicker label="İlçe" options={districts} selected={filters.districts} onChange={pick('ilce')} />
      )}
      <MultiPicker label="Okul türü" options={data.types} selected={filters.types} onChange={pick('tur')} />
      <MultiPicker label="Yabancı dil" options={data.languages} selected={filters.languages} onChange={pick('dil')} />
      <fieldset>
        <legend>Pansiyon</legend>
        <Segmented
          label="Pansiyon"
          value={filters.boarding}
          onChange={(value) => setParams({ pansiyon: value || null })}
          options={[
            { value: '', label: 'Fark etmez' },
            { value: 'K', label: 'Kız' },
            { value: 'E', label: 'Erkek' },
          ]}
        />
      </fieldset>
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

export function Schools({ meta }: { meta: Meta }) {
  const { data, error, retry } = useResource(loadSchools);
  const percentile = useStore((s) => s.lgs.percentile);
  const { params } = useRoute();
  const filters = useMemo(() => readSchoolFilters(params, !!percentile), [params, percentile]);
  const deferred = useDeferredValue(filters);
  const [limit, setLimit] = useState(PAGE);
  const [panel, setPanel] = useState(false);
  const [open, setOpen] = useState<School | null>(null);
  const canDownload = useCanDownload();

  const results = useMemo(
    () => (data ? filterSchools(data.schools, percentile, deferred) : []),
    [data, percentile, deferred],
  );
  useEffect(() => setLimit(PAGE), [percentile, deferred]);

  if (!data) return <Loading error={error} retry={retry} label="Liseler yükleniyor" />;
  const active = FILTER_KEYS.filter((key) => params.get(key)).length;

  return (
    <>
      <div className="page-head">
        <h1>Sınavla öğrenci alan liseler</h1>
        <div className="query-bar">
          <label className="rank-field">
            <span>Yüzdelik dilimin</span>
            <NumberInput
              className="input"
              placeholder="Örn. 4,25"
              value={percentile}
              onChange={(value) => setLgs({ percentile: value && value > 0 && value <= 100 ? value : null })}
            />
          </label>
          <p className="muted">
            {percentile
              ? `2026’da yaklaşık ${formatInt(Math.round(scoreAtValue(meta.lgs.pctCurves[2026], percentile)))} puan.`
              : 'Dilimini yazınca her okulun yanında durumun görünür.'}{' '}
            Okullar yıllar arasında puanla değil yüzdelik dilimle karşılaştırılır.{' '}
            <a href="#/hesapla?s=lgs">Netlerinden hesapla</a>
          </p>
        </div>
      </div>

      <div className="browse">
        <aside className="sidebar" aria-label="Filtreler">
          <Filters data={data} filters={filters} />
        </aside>
        <div className="results">
          <div className="toolbar">
            <SearchField
              value={filters.query}
              onChange={(q) => setParams({ q: q || null })}
              placeholder="Okul adı, il ya da ilçe"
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
              {percentile && <option value="yakin">Dilimime en yakından</option>}
              <option value="kontenjan">Kontenjanı çok olandan</option>
              <option value="ad">Okul adına göre</option>
            </select>
          </div>
          {percentile && (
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
              <strong>{formatInt(results.length)}</strong> okul seçeneği
            </p>
            {canDownload && results.length > 0 && (
              <button
                type="button"
                className="link-button"
                onClick={() =>
                  downloadCsv('menzil-liseler.csv', [
                    ['Okul', 'İl', 'İlçe', 'Tür', 'Alan', 'Dil', 'Taban yüzdelik 2026', 'Taban puanı 2026', 'Kontenjan'],
                    ...results.map((s) => [
                      s.name, s.city, s.district, s.type, s.field, s.language,
                      s.percentiles[0] || '', s.scores[0] || '', s.quota[0] || '',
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
                {results.slice(0, limit).map((s) => (
                  <SchoolRow key={s.id} school={s} percentile={percentile} onOpen={setOpen} />
                ))}
              </ul>
              {results.length > limit && (
                <button type="button" className="button button-quiet more" onClick={() => setLimit(limit + PAGE)}>
                  {PAGE} okul daha göster
                </button>
              )}
            </>
          ) : (
            <Empty title="Bu seçimlerle okul bulunamadı">
              <p>Durum seçimini “Hepsi” yapmayı ya da filtreleri azaltmayı dene.</p>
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
              {formatInt(results.length)} okulu göster
            </button>
          }
        >
          <Filters data={data} filters={filters} />
        </Drawer>
      )}
      {open && <SchoolDrawer school={open} meta={meta} percentile={percentile} onClose={() => setOpen(null)} />}
    </>
  );
}
