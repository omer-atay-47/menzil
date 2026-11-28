import { X } from 'lucide-react';
import { ProgramTags } from '../components/ProgramRow';
import { Empty, Loading, StatusPill } from '../components/ui';
import { toggleCompare } from '../lib/actions';
import { programStatus, trendOf, TREND_LABEL } from '../lib/chance';
import { loadUni, useResource } from '../lib/data';
import { feeText, formatInt, formatScore } from '../lib/format';
import { useStore } from '../lib/store';
import type { Meta, Program } from '../lib/types';

export function Compare({ meta }: { meta: Meta }) {
  const uni = useResource(loadUni);
  const codes = useStore((s) => s.compare);
  const ranks = useStore((s) => s.yks.ranks);
  if (!uni.data) return <Loading error={uni.error} retry={uni.retry} label="Programlar yükleniyor" />;
  const programs = codes.flatMap((c) => uni.data!.byCode.get(c) ?? []);

  const rows: [string, (p: Program) => React.ReactNode][] = [
    ['Durumun', (p) => (ranks[p.type] ? <StatusPill status={programStatus(p, ranks[p.type]!)} /> : 'Sıra girilmedi')],
    ['Puan türü', (p) => p.type],
    ...meta.years.map((year, i): [string, (p: Program) => React.ReactNode] => [
      `${year} taban sırası`,
      (p) => (p.ranks[i] ? formatInt(p.ranks[i]) : '—'),
    ]),
    ['2026 taban puanı', (p) => (p.scores[0] ? formatScore(p.scores[0]) : '—')],
    ['Eğilim', (p) => TREND_LABEL[trendOf(p.ranks)!] ?? '—'],
    ['Kontenjan', (p) => `${p.quota[0]} (${p.filled} yerleşti)`],
    ['Şehir', (p) => p.city],
    ['Süre', (p) => `${p.duration} yıl`],
    ['Dil', (p) => p.language],
    [
      'Ücret',
      (p) =>
        p.uniType === 'DEVLET' && !p.scholarship ? 'Devlet' : feeText(p.fee, p.scholarship) || p.scholarship || '—',
    ],
    ['Profesör / doçent', (p) => (p.staff ? `${p.staff[0]} / ${p.staff[1]}` : '—')],
    ['Dr. öğretim üyesi', (p) => p.staff?.[2] ?? '—'],
    ['Akreditasyon', (p) => p.accreditation || 'Yok'],
    ['Sıra şartı', (p) => (p.barrier ? `İlk ${formatInt(p.barrier)}` : 'Yok')],
  ];

  return (
    <>
      <div className="page-head">
        <h1>Karşılaştır</h1>
      </div>
      {programs.length === 0 ? (
        <Empty title="Karşılaştıracak program seçmedin">
          <p>Program listesindeki karşılaştırma simgesiyle en fazla üç program ekle.</p>
          <a className="button" href="#/universite">
            Programlara göz at
          </a>
        </Empty>
      ) : (
        <div className="table-scroll panel">
          <table className="data-table compare">
            <thead>
              <tr>
                <td />
                {programs.map((p) => (
                  <th key={p.code} scope="col">
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`${p.group}, ${p.uni} karşılaştırmadan çıkar`}
                      onClick={() => toggleCompare(p.code)}
                    >
                      <X size={16} />
                    </button>
                    <strong>{p.group}</strong>
                    <span>{p.uni}</span>
                    <ProgramTags program={p} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, cell]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  {programs.map((p) => (
                    <td key={p.code}>{cell(p)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
