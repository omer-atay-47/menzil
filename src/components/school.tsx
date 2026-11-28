import { Bookmark, BookmarkCheck } from 'lucide-react';
import { toggleSchool } from '../lib/actions';
import { schoolStatus, STATUS, trendOf, TREND_LABEL } from '../lib/chance';
import { formatPct, formatScore } from '../lib/format';
import { useStore } from '../lib/store';
import type { Meta, School } from '../lib/types';
import { Sparkline, TrendChart } from './charts';
import { Drawer, StatusPill } from './ui';

export const BOARDING_LABEL: Record<string, string> = {
  KE: 'Kız ve erkek pansiyonu',
  K: 'Kız pansiyonu',
  E: 'Erkek pansiyonu',
  V: 'Pansiyonlu',
};

const GENDER_LABEL: Record<string, string> = { K: 'Kız okulu', E: 'Erkek okulu' };

export function SchoolTags({ school }: { school: School }) {
  return (
    <span className="tags">
      <span className="tag tag-state">{school.type}</span>
      {school.language !== 'İngilizce' && <span className="tag">{school.language}</span>}
      {GENDER_LABEL[school.gender] && <span className="tag">{GENDER_LABEL[school.gender]}</span>}
      {BOARDING_LABEL[school.boarding] && <span className="tag">{BOARDING_LABEL[school.boarding]}</span>}
    </span>
  );
}

export function SchoolRow({
  school,
  percentile,
  onOpen,
}: {
  school: School;
  percentile: number | null;
  onOpen: (school: School) => void;
}) {
  const saved = useStore((s) => s.list.lgs.includes(school.id));
  const status = percentile ? schoolStatus(school, percentile) : null;
  const trend = trendOf(school.percentiles);
  return (
    <li className={`row${status ? ` row-${status}` : ''}`}>
      <button type="button" className="row-main" onClick={() => onOpen(school)}>
        <span className="row-title">{school.name}</span>
        <span className="row-sub">
          {school.district}
          <span>{school.city}</span>
          {school.field && <span>{school.field}</span>}
        </span>
        <SchoolTags school={school} />
      </button>
      <div className="row-trend">
        <Sparkline
          values={school.percentiles}
          label={trend ? `4 yıllık eğilim: ${TREND_LABEL[trend]}` : '4 yıllık yüzdelik dilim'}
        />
        <small>{trend ? TREND_LABEL[trend] : ' '}</small>
      </div>
      <div className="row-figures">
        <strong>{school.percentiles[0] ? formatPct(school.percentiles[0]) : '—'}</strong>
        <small>{school.scores[0] ? `${formatScore(school.scores[0])} puan` : 'taban yok'}</small>
        <small>{school.quota[0] ? `${school.quota[0]} kontenjan` : ' '}</small>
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
            onClick={() => toggleSchool(school.id)}
          >
            {saved ? <BookmarkCheck size={19} /> : <Bookmark size={19} />}
          </button>
        </span>
      </div>
    </li>
  );
}

export function SchoolDrawer({
  school,
  meta,
  percentile,
  onClose,
}: {
  school: School;
  meta: Meta;
  percentile: number | null;
  onClose: () => void;
}) {
  const saved = useStore((s) => s.list.lgs.includes(school.id));
  const status = percentile ? schoolStatus(school, percentile) : null;
  const mapQuery = encodeURIComponent(`${school.name} ${school.district} ${school.city}`);
  return (
    <Drawer
      title={school.name}
      onClose={onClose}
      footer={
        <button type="button" className="button" onClick={() => toggleSchool(school.id)}>
          {saved ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
          {saved ? 'Listemde' : 'Listeme ekle'}
        </button>
      }
    >
      <div className="detail-head">
        <p className="detail-uni">
          {school.district}, {school.city}
        </p>
        {school.field && <p className="muted">{school.field}</p>}
        <SchoolTags school={school} />
      </div>
      {status && percentile && (
        <div className={`verdict verdict-${status}`}>
          <StatusPill status={status} />
          <p>
            {STATUS[status].explain}{' '}
            {school.percentiles[0] > 0 &&
              `Taban dilimi ${formatPct(school.percentiles[0])}, senin dilimin ${formatPct(percentile)}.`}
          </p>
        </div>
      )}
      <section>
        <h3>Taban yüzdelik diliminin 4 yılı</h3>
        <TrendChart
          years={meta.years}
          values={school.percentiles}
          format={formatPct}
          you={percentile}
          caption="Yukarıdaki nokta o yıl okula girmenin daha zor olduğunu gösterir."
        />
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Yıl</th>
              <th scope="col">Yüzdelik</th>
              <th scope="col">Taban puanı</th>
              <th scope="col">Kontenjan</th>
            </tr>
          </thead>
          <tbody>
            {meta.years.map((year, i) => (
              <tr key={year}>
                <th scope="row">{year}</th>
                <td>{school.percentiles[i] ? formatPct(school.percentiles[i]) : '—'}</td>
                <td>{school.scores[i] ? formatScore(school.scores[i]) : '—'}</td>
                <td>{school.quota[i] || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <p>
        <a className="external" href={`https://www.google.com/maps/search/?api=1&query=${mapQuery}`} target="_blank" rel="noreferrer">
          Haritada konumunu ve ulaşımı gör
        </a>
      </p>
      <p className="muted">
        Taban değerleri ilk yerleştirme sonuçlarıdır; nakillerle değişebilir. Kesin bilgi için e-Okul tercih ekranına bak.
      </p>
    </Drawer>
  );
}
