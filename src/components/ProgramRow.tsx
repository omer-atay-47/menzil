import { Bookmark, BookmarkCheck, GitCompareArrows } from 'lucide-react';
import { programStatus, trendOf, TREND_LABEL } from '../lib/chance';
import { formatInt, formatScore } from '../lib/format';
import { toggleCompare, toggleProgram } from '../lib/actions';
import { useStore } from '../lib/store';
import type { Program } from '../lib/types';
import { Sparkline } from './charts';
import { StatusPill } from './ui';

export const UNI_TYPE_LABEL = { DEVLET: 'Devlet', VAKIF: 'Vakıf', KKTC: 'KKTC', YURTDIŞI: 'Yurt dışı' } as const;

export function ProgramTags({ program }: { program: Program }) {
  return (
    <span className="tags">
      <span className={`tag tag-${program.uniType === 'DEVLET' ? 'state' : 'private'}`}>
        {UNI_TYPE_LABEL[program.uniType]}
      </span>
      {program.scholarship && <span className="tag">{program.scholarship}</span>}
      {program.language !== 'Türkçe' && <span className="tag">{program.language}</span>}
      {program.mode !== 'Örgün Öğretim' && <span className="tag">{program.mode}</span>}
      {program.special && <span className="tag tag-warn">{program.special}</span>}
      {program.accreditation && <span className="tag">{program.accreditation} akredite</span>}
    </span>
  );
}

export function ProgramRow({
  program,
  rank,
  onOpen,
}: {
  program: Program;
  rank: number | null;
  onOpen: (program: Program) => void;
}) {
  const saved = useStore((s) => s.list.yks.includes(program.code));
  const comparing = useStore((s) => s.compare.includes(program.code));
  const status = rank ? programStatus(program, rank) : null;
  const trend = trendOf(program.ranks);
  return (
    <li className={`row${status ? ` row-${status}` : ''}`}>
      <button type="button" className="row-main" onClick={() => onOpen(program)}>
        <span className="row-title">{program.group}</span>
        <span className="row-sub">
          {program.uni}
          <span>{program.city}</span>
        </span>
        <ProgramTags program={program} />
      </button>
      <div className="row-trend">
        <Sparkline
          values={program.ranks}
          label={trend ? `4 yıllık eğilim: ${TREND_LABEL[trend]}` : '4 yıllık başarı sırası'}
        />
        <small>{trend ? TREND_LABEL[trend] : ' '}</small>
      </div>
      <div className="row-figures">
        <strong>{program.ranks[0] ? formatInt(program.ranks[0]) : '—'}</strong>
        <small>{program.scores[0] ? `${formatScore(program.scores[0])} puan` : 'taban oluşmadı'}</small>
        <small>
          {program.filled}/{program.quota[0]} yerleşen
        </small>
      </div>
      <div className="row-actions">
        {status && <StatusPill status={status} />}
        <span>
          <button
            type="button"
            className="icon-button"
            aria-pressed={saved}
            aria-label={saved ? 'Tercih listemden çıkar' : 'Tercih listeme ekle'}
            title={saved ? 'Listemden çıkar' : 'Listeme ekle'}
            onClick={() => toggleProgram(program.code)}
          >
            {saved ? <BookmarkCheck size={19} /> : <Bookmark size={19} />}
          </button>
          <button
            type="button"
            className="icon-button"
            aria-pressed={comparing}
            aria-label={comparing ? 'Karşılaştırmadan çıkar' : 'Karşılaştırmaya ekle'}
            title="Karşılaştır"
            onClick={() => toggleCompare(program.code)}
          >
            <GitCompareArrows size={19} />
          </button>
        </span>
      </div>
    </li>
  );
}
