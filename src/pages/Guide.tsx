import { Check } from 'lucide-react';
import { Segmented } from '../components/ui';
import { formatInt } from '../lib/format';
import { setParams, useRoute } from '../lib/router';
import { update, useStore } from '../lib/store';
import type { Meta } from '../lib/types';

interface Topic {
  title: string;
  intro: string;
  checks: { id: string; text: string; why: string }[];
}

const YKS_TOPICS: Topic[] = [
  {
    title: 'Listeyi kurarken',
    intro: 'Yerleştirme, listendeki sıraya göre yapılır. Sıran yeten en üstteki tercihe yerleşirsin.',
    checks: [
      { id: 'y-sira', text: 'Puana değil başarı sırasına bakıyorum.', why: 'Sorular her yıl değiştiği için aynı puan farklı yıllarda çok farklı sıraya denk gelir.' },
      { id: 'y-istek', text: 'Tercihlerimi en çok istediğimden başlayarak sıraladım.', why: 'Sıralamayı tabana göre değil isteğine göre yap; üstteki tercih yetiyorsa alttakilere bakılmaz.' },
      { id: 'y-denge', text: 'Listemde zor, dengeli ve güvenli seçenekler var.', why: 'Yalnız hayal ya da yalnız garanti tercihlerden oluşan liste iki yönden de kaybettirir.' },
      { id: 'y-isteme', text: 'Gitmeyeceğim hiçbir yeri yazmadım.', why: 'Yerleşip kaydolmamak, sonraki yıl okul puanı katkını yarıya indirir.' },
      { id: 'y-trend', text: 'Yalnız geçen yıla değil dört yılın eğilimine baktım.', why: 'Kontenjan değişimi ve bölüme ilgi tabanı bir yılda ciddi biçimde oynatabilir.' },
    ],
  },
  {
    title: 'Bölüm seçerken',
    intro: 'Rehberlik videolarında en sık dönen soru: önce bölüm mü, üniversite mi? Cevap, bölümün sana ne yaptıracağını bilmekten başlar.',
    checks: [
      { id: 'y-ders', text: 'Bölümün ders listesini üniversitenin sitesinden okudum.', why: 'Bölüm adları yanıltabilir; dört yıl boyunca ne çalışacağını ders planı gösterir.' },
      { id: 'y-mezun', text: 'Mezunların nerede, ne iş yaptığını araştırdım.', why: 'Hangi sektöre girdiklerini ve ek sınav ya da eğitim gerekip gerekmediğini öğren.' },
      { id: 'y-kisi', text: 'O bölümde okuyan ya da mesleği yapan biriyle konuştum.', why: 'Bir kişinin anlattığı tek başına ölçü değil ama broşürde yazmayanı gösterir.' },
      { id: 'y-ilgi', text: 'Popüler olduğu için değil, bana uyduğu için seçiyorum.', why: 'İlgin ve güçlü yönlerin, yıllarca sürecek çalışmanın yakıtıdır.' },
    ],
  },
  {
    title: 'Üniversiteyi tartarken',
    intro: 'Aynı bölüm, farklı üniversitede çok farklı bir dört yıl demek olabilir.',
    checks: [
      { id: 'y-kadro', text: 'Akademik kadroya ve yürütülen projelere baktım.', why: 'Program panelinde profesör, doçent ve öğretim üyesi sayıları var.' },
      { id: 'y-akr', text: 'Programın akreditasyonunu kontrol ettim.', why: 'MÜDEK, TEPDAD, FEDEK gibi akreditasyonlar eğitimin dış denetimden geçtiğini gösterir.' },
      { id: 'y-staj', text: 'Staj, uygulamalı eğitim, Erasmus ve kulüp olanaklarını sordum.', why: 'İlk iş genellikle ders dışında kurulan deneyim ve çevreyle gelir.' },
      { id: 'y-memnun', text: 'Öğrenci memnuniyetini ve yatay geçiş, çift anadal koşullarını araştırdım.', why: 'Yolun ortasında yön değiştirmek istersen hangi kapıların açık olduğunu bil.' },
    ],
  },
  {
    title: 'Para ve yaşam',
    intro: 'Dört yılın masrafı yalnızca öğrenim ücreti değildir.',
    checks: [
      { id: 'y-sehir', text: 'Şehirde kira, yurt ve ulaşım maliyetini hesapladım.', why: 'Kampüsün şehir merkezine uzaklığı da günlük hayatını belirler.' },
      { id: 'y-burs', text: 'Bursun kapsamını ve kesilme koşullarını okudum.', why: 'İndirimli programlarda kalan ücret her yıl artar; hazırlık ve başarı koşulları farklılaşabilir.' },
      { id: 'y-kosul', text: 'Kılavuzdaki koşul maddelerini tek tek okudum.', why: 'Zorunlu hazırlık, sağlık, yaş, uçuş ücreti gibi şartlar program panelinde yazar.' },
      { id: 'y-aile', text: 'Ailemden uzakta yaşamayı ailemle konuştum.', why: 'Maddi destek ve beklentiler baştan netleşsin.' },
    ],
  },
];

const LGS_TOPICS: Topic[] = [
  {
    title: 'Listeyi kurarken',
    intro: 'Merkezî sınavla alan okullar için en fazla 10 tercih yapılır. Yerel yerleştirme ve pansiyon tercihleri ayrı ekranlardadır.',
    checks: [
      { id: 'l-dilim', text: 'Puana değil yüzdelik dilime bakıyorum.', why: 'MEB tercih rehberi de karşılaştırmayı yüzdelik dilimle yapmayı önerir.' },
      { id: 'l-istek', text: 'Okulları istek sırama göre dizdim.', why: 'Dilimin yeten en üstteki tercihine yerleşirsin.' },
      { id: 'l-denge', text: 'Listemde hem hedef hem güvenli okullar var.', why: 'Yalnız çok istenen ya da yalnız garanti okullardan oluşan listeden kaçın.' },
      { id: 'l-yerel', text: 'Yerel yerleştirme tercihlerimi de doğru yaptım.', why: 'En fazla 5 okul seçilir; ilk 3’ü kayıt alanından olmalıdır.' },
    ],
  },
  {
    title: 'Okulu tartarken',
    intro: 'Okul türü, dört yılın temposunu ve sonrasındaki seçenekleri etkiler.',
    checks: [
      { id: 'l-tur', text: 'Fen, Anadolu, sosyal bilimler, imam hatip ve teknik liselerin farkını biliyorum.', why: 'Ders ağırlıkları ve mezuniyet sonrası yollar birbirinden farklıdır.' },
      { id: 'l-ulasim', text: 'Evden okula gidiş süresini denedim ya da hesapladım.', why: 'Her gün uzun yol, çalışma ve uyku zamanından gider.' },
      { id: 'l-dil', text: 'Hazırlık sınıfı ve yabancı dili kontrol ettim.', why: 'Hazırlık, eğitim süresini bir yıl uzatır.' },
      { id: 'l-pansiyon', text: 'Pansiyon gerekiyorsa kontenjanını ve koşullarını öğrendim.', why: 'Pansiyon kontenjanı okul kontenjanından azdır.' },
      { id: 'l-gez', text: 'Mümkünse okulu gezdim, öğrencileriyle konuştum.', why: 'Okul iklimi tabloda görünmez.' },
    ],
  },
];

export function Guide({ meta }: { meta: Meta }) {
  const { params } = useRoute();
  const exam = params.get('s') === 'lgs' ? 'lgs' : 'yks';
  const checked = useStore((s) => s.checklist);
  const topics = exam === 'yks' ? YKS_TOPICS : LGS_TOPICS;
  const all = topics.flatMap((t) => t.checks);
  const done = all.filter((c) => checked.includes(c.id)).length;
  const toggle = (id: string) =>
    update((s) => ({ checklist: s.checklist.includes(id) ? s.checklist.filter((c) => c !== id) : [...s.checklist, id] }));

  return (
    <div className="guide">
      <div className="page-head">
        <h1>Tercih rehberi</h1>
        <Segmented
          label="Sınav"
          value={exam}
          onChange={(value) => setParams({ s: value === 'yks' ? null : value })}
          options={[
            { value: 'yks', label: 'Üniversite' },
            { value: 'lgs', label: 'Lise' },
          ]}
        />
        <div className="progress">
          <progress max={all.length} value={done} aria-label="Tamamlanan maddeler" />
          <span>
            {done}/{all.length} madde tamam
          </span>
        </div>
      </div>

      {topics.map((topic) => (
        <section key={topic.title} className="topic">
          <div>
            <h2>{topic.title}</h2>
            <p>{topic.intro}</p>
          </div>
          <ul>
            {topic.checks.map((item) => {
              const on = checked.includes(item.id);
              return (
                <li key={item.id}>
                  <label className={on ? 'is-done' : ''}>
                    <input type="checkbox" checked={on} onChange={() => toggle(item.id)} />
                    <span className="bubble" aria-hidden>
                      {on && <Check size={15} strokeWidth={3.5} />}
                    </span>
                    <span>
                      <strong>{item.text}</strong>
                      <small>{item.why}</small>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {exam === 'yks' && (
        <section className="topic">
          <div>
            <h2>Başarı sırası şartları</h2>
            <p>Bu bölümleri tercih edebilmek için ilgili puan türünde belirtilen sıranın içinde olman gerekir (2026).</p>
          </div>
          <table className="data-table">
            <tbody>
              {[
                ['Tıp', 50000],
                ['Diş hekimliği', 80000],
                ['Hukuk, eczacılık', 100000],
                ['Mimarlık', 250000],
                ['Mühendislik ve öğretmenlik programları', 300000],
              ].map(([name, rank]) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  <td>ilk {formatInt(rank as number)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className="topic method" id="yontem">
        <div>
          <h2>Veriler nereden geliyor?</h2>
          <p>Son güncelleme: {new Date(meta.built).toLocaleDateString('tr-TR', { dateStyle: 'long' })}</p>
        </div>
        <dl>
          <dt>Üniversite tabanları, sıralar, kontenjan, koşullar, son yerleşen netleri</dt>
          <dd>
            <a href="https://yokatlas.yok.gov.tr/" target="_blank" rel="noreferrer">YÖK Atlas</a>,{' '}
            {formatInt(meta.counts.programs)} program.
          </dd>
          <dt>Puan hesabı</dt>
          <dd>
            2023-2025 katsayıları YÖK Atlas’taki gerçek net ve puanlardan çözüldü. 2026 katsayıları{' '}
            <a href="https://www.osym.gov.tr/" target="_blank" rel="noreferrer">ÖSYM</a> test istatistikleriyle yapılan
            tahmindir; 2026 sıraları ÖSYM’nin yığınsal puan dağılımına ve YÖK Atlas tabanlarına dayanır.
          </dd>
          <dt>Lise tabanları ve yüzdelik dilimler</dt>
          <dd>
            <a href="https://inekle.com/blog/lgs-lise-taban-puanlari-2026-2027-il-il-liste/" target="_blank" rel="noreferrer">
              inekle.com il tabloları
            </a>{' '}
            (MEB e-Okul verisinden derlendiği belirtiliyor). 2024 taban puanları:{' '}
            <a href="https://github.com/muhammerozturk55/lgs-taban-puanlar" target="_blank" rel="noreferrer">
              lgs-taban-puanlar
            </a>{' '}
            (eşleştirilemeyen okullarda boş). Pansiyon ve cinsiyet bilgisi:{' '}
            <a href="https://github.com/hasakguldev/acik-veri" target="_blank" rel="noreferrer">acik-veri</a>, Hasan Akgül,
            CC BY 4.0.
          </dd>
          <dt>LGS puan hesabı</dt>
          <dd>
            MEB 2026 Merkezî Sınav Raporu’ndaki formül, katsayılar ve test istatistiklerinden türetilen tahmindir.
          </dd>
          <dt>Sınırlar</dt>
          <dd>
            Menzil resmî bir uygulama değildir ve yerleşme garantisi vermez. “Rahat”, “Yetiyor” gibi etiketler yalnızca
            geçen yılın tabanıyla karşılaştırmadır. Tercihten önce güncel kılavuzu oku ve okul rehber öğretmenine danış.
          </dd>
        </dl>
      </section>
    </div>
  );
}
