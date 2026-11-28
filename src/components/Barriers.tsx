import { formatInt } from '../lib/format';

/** 2026 kılavuzunda aranan başarı sırası şartları */
const BARRIERS: [string, number][] = [
  ['Tıp', 50000],
  ['Diş hekimliği', 80000],
  ['Hukuk, eczacılık', 100000],
  ['Mimarlık', 250000],
  ['Mühendislik ve öğretmenlik programları', 300000],
];

/** Rehberde ve ana sayfanın altında aynı bölüm gösterilir. */
export function Barriers() {
  return (
    <section className="topic">
      <div>
        <h2>Başarı sırası şartları</h2>
        <p>Bu bölümleri tercih edebilmek için ilgili puan türünde belirtilen sıranın içinde olman gerekir (2026).</p>
      </div>
      <table className="data-table">
        <tbody>
          {BARRIERS.map(([name, rank]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td>ilk {formatInt(rank)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
