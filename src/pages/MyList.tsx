import { ArrowDown, ArrowUp, Download, GripVertical, Printer, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ProgramDrawer } from '../components/ProgramDrawer';
import { SchoolDrawer } from '../components/school';
import { Empty, Loading, Segmented, StatusPill, toast } from '../components/ui';
import { move } from '../lib/actions';
import { reviewList } from '../lib/advice';
import { programStatus, REACHABLE, schoolStatus, STATUS, type Status } from '../lib/chance';
import { loadSchools, loadUni, useResource } from '../lib/data';
import { downloadCsv } from '../lib/export';
import { formatInt, formatPct } from '../lib/format';
import { EMBEDDED, useCanDownload } from '../lib/host';
import { setParams, useRoute } from '../lib/router';
import { LGS_LIMIT, update, useStore, YKS_LIMIT } from '../lib/store';
import type { Meta, Program, School } from '../lib/types';

interface Entry {
  key: string;
  title: string;
  subtitle: string;
  figure: string;
  base: number;
  group?: string;
  status: Status | null;
  code: string;
  open: () => void;
}

export function MyList({ meta }: { meta: Meta }) {
  const { params } = useRoute();
  const exam = params.get('s') === 'lgs' ? 'lgs' : 'yks';
  const counts = useStore((s) => s.list);
  return (
    <>
      <div className="page-head">
        <h1>Tercih listem</h1>
        <Segmented
          label="Liste"
          value={exam}
          onChange={(value) => setParams({ s: value === 'yks' ? null : value })}
          options={[
            { value: 'yks', label: `Üniversite (${counts.yks.length})` },
            { value: 'lgs', label: `Lise (${counts.lgs.length})` },
          ]}
        />
      </div>
      {exam === 'yks' ? <YksList meta={meta} /> : <LgsList meta={meta} />}
    </>
  );
}

function YksList({ meta }: { meta: Meta }) {
  const uni = useResource(loadUni);
  const list = useStore((s) => s.list.yks);
  const ranks = useStore((s) => s.yks.ranks);
  const [open, setOpen] = useState<Program | null>(null);
  if (!uni.data) return <Loading error={uni.error} retry={uni.retry} label="Liste yükleniyor" />;
  const entries = list.flatMap((code): Entry[] => {
    const p = uni.data!.byCode.get(code);
    if (!p) return [];
    const rank = ranks[p.type];
    return [
      {
        key: String(code),
        title: `${p.group} ${p.extra}`,
        subtitle: `${p.uni}, ${p.city}`,
        figure: p.ranks[0] ? `${p.type} ${formatInt(p.ranks[0])}` : `${p.type}, taban yok`,
        base: p.ranks[0],
        // Farklı puan türleri birbiriyle karşılaştırılmasın
        group: p.type,
        status: rank ? programStatus(p, rank) : null,
        code: String(code),
        open: () => setOpen(p),
      },
    ];
  });
  return (
    <>
      <ListView
        entries={entries}
        limit={YKS_LIMIT}
        emptyHref="#/universite"
        emptyText="Programların yanındaki yer imine dokunarak listeni oluştur."
        file="menzil-tercih-listem.csv"
        onReorder={(next) => update((s) => ({ list: { ...s.list, yks: next.map(Number) } }))}
      />
      {open && (
        <ProgramDrawer
          program={open}
          data={uni.data}
          meta={meta}
          rank={ranks[open.type] ?? null}
          onOpen={setOpen}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}

function LgsList({ meta }: { meta: Meta }) {
  const schools = useResource(loadSchools);
  const list = useStore((s) => s.list.lgs);
  const percentile = useStore((s) => s.lgs.percentile);
  const [open, setOpen] = useState<School | null>(null);
  if (!schools.data) return <Loading error={schools.error} retry={schools.retry} label="Liste yükleniyor" />;
  const entries = list.flatMap((id): Entry[] => {
    const s = schools.data!.byId.get(id);
    if (!s) return [];
    return [
      {
        key: id,
        title: s.name,
        subtitle: `${s.district}, ${s.city}. ${s.type}${s.language !== 'İngilizce' ? `, ${s.language}` : ''}`,
        figure: s.percentiles[0] ? formatPct(s.percentiles[0]) : 'taban yok',
        base: s.percentiles[0],
        status: percentile ? schoolStatus(s, percentile) : null,
        code: '',
        open: () => setOpen(s),
      },
    ];
  });
  return (
    <>
      <ListView
        entries={entries}
        limit={LGS_LIMIT}
        emptyHref="#/lise"
        emptyText="Okulların yanındaki yer imine dokunarak listeni oluştur."
        file="menzil-lise-listem.csv"
        onReorder={(next) => update((s) => ({ list: { ...s.list, lgs: next } }))}
      />
      {open && <SchoolDrawer school={open} meta={meta} percentile={percentile} onClose={() => setOpen(null)} />}
    </>
  );
}

function ListView({
  entries,
  limit,
  emptyHref,
  emptyText,
  file,
  onReorder,
}: {
  entries: Entry[];
  limit: number;
  emptyHref: string;
  emptyText: string;
  file: string;
  onReorder: (keys: string[]) => void;
}) {
  const [dragging, setDragging] = useState<number | null>(null);
  const canDownload = useCanDownload();
  const keys = entries.map((e) => e.key);
  if (!entries.length) {
    return (
      <Empty title="Listen henüz boş">
        <p>{emptyText}</p>
        <a className="button" href={emptyHref}>
          Seçeneklere göz at
        </a>
      </Empty>
    );
  }
  const warnings = reviewList(
    entries.map((e) => ({ name: e.title.trim(), status: e.status, base: e.base, group: e.group })),
    limit,
  );
  const assessed = entries.filter((e) => e.status);
  const first = entries.findIndex((e) => e.status && REACHABLE.includes(e.status));

  return (
    <div className="list-layout">
      <div>
        <ol className="prefs">
          {entries.map((entry, i) => (
            <li
              key={entry.key}
              draggable
              className={`${entry.status ? `row-${entry.status}` : ''}${dragging === i ? ' is-dragging' : ''}`}
              onDragStart={(e) => {
                setDragging(i);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', entry.key);
              }}
              onDragOver={(e) => {
                if (dragging === null) return;
                e.preventDefault();
                if (dragging !== i) {
                  onReorder(move(keys, dragging, i));
                  setDragging(i);
                }
              }}
              onDrop={(e) => e.preventDefault()}
              onDragEnd={() => setDragging(null)}
            >
              <GripVertical className="grip" size={18} aria-hidden />
              <span className="order">{i + 1}</span>
              <button type="button" className="pref-main" onClick={entry.open}>
                <strong>{entry.title}</strong>
                <small>{entry.subtitle}</small>
              </button>
              <span className="pref-figure">
                <span>{entry.figure}</span>
                {entry.status && <StatusPill status={entry.status} />}
                {i === first && <small>İlk yetişebildiğin</small>}
              </span>
              <span className="pref-actions">
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`${entry.title} yukarı taşı`}
                  disabled={i === 0}
                  onClick={() => onReorder(move(keys, i, i - 1))}
                >
                  <ArrowUp size={17} />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`${entry.title} aşağı taşı`}
                  disabled={i === entries.length - 1}
                  onClick={() => onReorder(move(keys, i, i + 1))}
                >
                  <ArrowDown size={17} />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`${entry.title} listeden sil`}
                  onClick={() => {
                    onReorder(keys.filter((k) => k !== entry.key));
                    toast('Listeden çıkarıldı');
                  }}
                >
                  <Trash2 size={17} />
                </button>
              </span>
            </li>
          ))}
        </ol>
        <div className="list-actions">
          {!EMBEDDED && (
            <button type="button" className="button" onClick={() => window.print()}>
              <Printer size={18} /> Yazdır ya da PDF yap
            </button>
          )}
          {canDownload && (
            <button
              type="button"
              className="button button-quiet"
              onClick={() =>
                downloadCsv(file, [
                  ['Sıra', 'Program kodu', 'Tercih', 'Yer', 'Taban', 'Durum'],
                  ...entries.map((e, i) => [
                    i + 1, e.code, e.title.trim(), e.subtitle, e.figure, e.status ? STATUS[e.status].label : '',
                  ]),
                ])
              }
            >
              <Download size={18} /> Excel için indir
            </button>
          )}
        </div>
      </div>
      <aside className="panel review">
        <h2>Liste denetimi</h2>
        {assessed.length > 0 && (
          <div className="balance" role="img" aria-label="Tercihlerin durumlara göre dağılımı">
            {(Object.keys(STATUS) as Status[]).map((status) => {
              const n = assessed.filter((e) => e.status === status).length;
              return n ? (
                <span key={status} className={`pill-${status}`} style={{ flexGrow: n }}>
                  {n} {STATUS[status].label.toLocaleLowerCase('tr-TR')}
                </span>
              ) : null;
            })}
          </div>
        )}
        <ul>
          {warnings.map((w) => (
            <li key={w.text} className={`warning warning-${w.level}`}>
              {w.text}
            </li>
          ))}
        </ul>
        <p className="muted">
          Liste yalnızca bu tarayıcıda saklanır. Resmî tercih işlemi ÖSYM’nin ya da e-Okul’un ekranında yapılır.
        </p>
      </aside>
    </div>
  );
}
