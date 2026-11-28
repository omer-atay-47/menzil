import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { reviewList } from '../src/lib/advice';
import { programStatus, schoolStatus, trendOf } from '../src/lib/chance';
import { scoreAtValue, valueAtScore } from '../src/lib/curves';
import { decodeSchools, decodeUni } from '../src/lib/data';
import { toCsv } from '../src/lib/export';
import { cost, readProgramFilters, readSchoolFilters } from '../src/lib/filters';
import { parseNumber } from '../src/lib/format';
import { findUniversities, indexUniversities, inYear, latestBase, searchLookup } from '../src/lib/lookup';
import { computeLgs, computeYks, netOf, type Answers } from '../src/lib/scoring';
import { fold, matches } from '../src/lib/text';
import { SCORE_TYPES, type Meta, type Program, type School } from '../src/lib/types';

// Testler gerçek veri dosyalarıyla çalışır: veri yeniden üretilince de denetlenmiş olur.
const read = (name: string) =>
  JSON.parse(readFileSync(new URL(`../public/data/${name}`, import.meta.url), 'utf-8'));
const meta: Meta = read('meta.json');
const uni = decodeUni(read('uni.json'));
const schools = decodeSchools(read('lise.json'));

const answers = (nets: Record<string, number>): Answers =>
  Object.fromEntries(Object.entries(nets).map(([id, n]) => [id, { correct: String(n), wrong: '' }]));

const SAMPLE = answers({ tytTrk: 32, tytSos: 14, tytMat: 28, tytFen: 13, aytMat: 29, aytFiz: 9 });

describe('net', () => {
  it('YKS’de dört, LGS’de üç yanlış bir doğruyu götürür', () => {
    expect(netOf({ correct: '30', wrong: '8' }, 40, 4)).toBe(28);
    expect(netOf({ correct: '15', wrong: '3' }, 20, 3)).toBe(14);
  });
  it('soru sayısını aşan girişi kırpar', () => {
    expect(netOf({ correct: '50', wrong: '9' }, 40, 4)).toBe(40);
    expect(netOf(undefined, 40, 4)).toBe(0);
  });
});

describe('YKS hesabı', () => {
  it('Türkçe ve matematik neti yoksa puan hesaplamaz', () => {
    expect(computeYks(meta, 2026, answers({ tytSos: 15, tytFen: 12 }), 80, false)).toEqual([]);
  });

  it('yalnız girilen testlerin puan türlerini verir', () => {
    expect(computeYks(meta, 2026, SAMPLE, null, false).map((r) => r.type)).toEqual(['SAY', 'EA', 'TYT']);
  });

  it('diploma notunu okul puanı olarak ekler; önceki yerleşmede yarıya indirir', () => {
    const without = computeYks(meta, 2026, SAMPLE, null, false)[0];
    const full = computeYks(meta, 2026, SAMPLE, 85.4, false)[0];
    const half = computeYks(meta, 2026, SAMPLE, 85.4, true)[0];
    expect(full.placement - without.placement).toBeCloseTo(85.4 * 0.6, 6);
    expect(half.placement - without.placement).toBeCloseTo(85.4 * 0.3, 6);
    expect(full.rank).toBeLessThan(half.rank);
    expect(half.rank).toBeLessThan(without.rank);
  });

  it('tam netle her yıl 500’e yaklaşır ve beş puan türü de hesaplanır', () => {
    const all = answers({
      tytTrk: 40, tytSos: 20, tytMat: 40, tytFen: 20,
      aytMat: 40, aytFiz: 14, aytKim: 13, aytBio: 13,
      aytTde: 24, aytTrh1: 10, aytCog1: 6,
      aytTrh2: 11, aytCog2: 11, aytFel: 12, aytDin: 6,
      ydt: 80,
    });
    for (const year of meta.years) {
      const results = computeYks(meta, year, all, 100, false);
      expect(results.map((r) => r.type)).toEqual([...SCORE_TYPES]);
      for (const r of results) {
        expect(r.raw, `${year} ${r.type}`).toBeGreaterThan(480);
        expect(r.raw).toBeLessThanOrEqual(500);
        expect(r.rank).toBeGreaterThanOrEqual(1);
      }
    }
  });
});

describe('LGS hesabı', () => {
  it('giriş yoksa sonuç yok, tam doğruda 500’e yakın', () => {
    expect(computeLgs(meta, {})).toBeNull();
    const full = computeLgs(meta, answers({ tur: 20, ink: 10, din: 10, dil: 10, mat: 20, fen: 20 }))!;
    expect(full).toBeGreaterThan(492);
    expect(full).toBeLessThanOrEqual(500);
  });
});

describe('puan ve sıra eğrileri', () => {
  it('puan yükseldikçe sıra hiçbir zaman kötüleşmez', () => {
    for (const year of meta.years) {
      for (const type of SCORE_TYPES) {
        const curve = meta.yks.rankCurves[year][type];
        for (let i = 1; i < curve.length; i++) {
          expect(curve[i][0], `${year} ${type}`).toBeGreaterThan(curve[i - 1][0]);
          expect(curve[i][1], `${year} ${type}`).toBeLessThanOrEqual(curve[i - 1][1]);
        }
      }
    }
  });

  it('sıradan puana ve geri dönüş tutarlıdır', () => {
    const curve = meta.yks.rankCurves[2026].SAY;
    for (const rank of [1000, 20000, 85000, 250000]) {
      expect(valueAtScore(curve, scoreAtValue(curve, rank)) / rank).toBeCloseTo(1, 2);
    }
  });

  it('eğri dışındaki değerleri uçlara sabitler', () => {
    const curve: [number, number][] = [
      [200, 1000],
      [400, 10],
    ];
    expect(valueAtScore(curve, 50)).toBe(1000);
    expect(valueAtScore(curve, 600)).toBe(10);
    expect(scoreAtValue(curve, 5000)).toBe(200);
    expect(scoreAtValue(curve, 1)).toBe(400);
  });
});

describe('durum ve eğilim', () => {
  const program = (base: number, barrier = 0) => ({ ranks: [base, 0, 0, 0], barrier }) as unknown as Program;

  it('sırayı geçen yılın tabanıyla karşılaştırır', () => {
    expect(programStatus(program(100000), 70000)).toBe('rahat');
    expect(programStatus(program(100000), 95000)).toBe('yetiyor');
    expect(programStatus(program(100000), 110000)).toBe('sinirda');
    expect(programStatus(program(100000), 130000)).toBe('zor');
    expect(programStatus(program(0), 5000)).toBe('veriyok');
  });
  it('başarı sırası şartı her şeyden önce gelir', () => {
    expect(programStatus(program(60000, 50000), 55000)).toBe('baraj');
  });
  it('lise durumunu yüzdelik dilimle belirler', () => {
    const school = { percentiles: [4, 0, 0, 0] } as unknown as School;
    expect(schoolStatus(school, 3)).toBe('rahat');
    expect(schoolStatus(school, 6)).toBe('zor');
  });
  it('taban sırası küçülüyorsa zorlaşıyor der', () => {
    expect(trendOf([50000, 80000, 90000])).toBe('yukseliyor');
    expect(trendOf([90000, 60000, 50000])).toBe('dusuyor');
    expect(trendOf([50000, 0, 0])).toBeNull();
  });
});

describe('liste denetimi', () => {
  const texts = (items: Parameters<typeof reviewList>[0]) => reviewList(items, 24).map((w) => w.text).join(' ');

  it('sırası girilmemiş tercih ötekilerin denetimini engellemez', () => {
    const result = texts([
      { name: 'A', status: 'baraj', base: 100, group: 'SAY' },
      { name: 'B', status: null, base: 200, group: 'EA' },
    ]);
    expect(result).toContain('1 tercihin puan türünde sıran girilmediği');
    expect(result).toContain('başarı sırası şartını');
    expect(texts([{ name: 'B', status: null, base: 200 }])).toContain('Sıranı ya da dilimini girersen');
  });

  it('taban sırasını yalnız aynı puan türünde karşılaştırır', () => {
    const list = (group: string) =>
      texts([
        { name: 'Güvenli', status: 'rahat', base: 90000, group: 'SAY' },
        { name: 'Üst', status: 'zor', base: 1000, group },
      ]);
    expect(list('SAY')).toContain('rahat bir tercih');
    expect(list('EA')).not.toContain('rahat bir tercih');
  });
});

describe('sıralama parametresi', () => {
  it('sıra yokken “en yakından” yerine tabana göre sıralar', () => {
    const params = new URLSearchParams('sirala=yakin');
    expect(readProgramFilters(params, false).sort).toBe('taban');
    expect(readProgramFilters(params, true).sort).toBe('yakin');
    expect(readSchoolFilters(params, false).sort).toBe('taban');
  });
});

describe('taban sorgulama', () => {
  const index = indexUniversities(uni.programs);
  const first = (query: string) => findUniversities(index, query)[0]?.name;

  it('her üniversiteyi ve programı bir kez listeler', () => {
    expect(index.length).toBe(uni.universities.length);
    expect(index.reduce((sum, entry) => sum + entry.programs.length, 0)).toBe(uni.programs.length);
  });

  it('Türkçe harf, kısaltma ve “üniversitesi” sözü aramayı engellemez', () => {
    expect(first('bogazici universitesi')).toBe('Boğaziçi Üniversitesi');
    expect(first('ODTÜ')).toBe('Orta Doğu Teknik Üniversitesi');
    expect(first('itü')).toBe('İstanbul Teknik Üniversitesi');
    expect(first('ytü')).toBe('Yıldız Teknik Üniversitesi');
    expect(first('deü')).toBe('Dokuz Eylül Üniversitesi');
    expect(first('çomü')).toBe('Çanakkale Onsekiz Mart Üniversitesi');
  });

  it('adı uyanları yalnız şehri uyanlardan önce sıralar; boş sorgu boş döner', () => {
    const found = findUniversities(index, 'ankara').map((entry) => entry.name);
    expect(found[0].startsWith('Ankara')).toBe(true);
    expect(found).toContain('Hacettepe Üniversitesi');
    expect(findUniversities(index, '  ')).toEqual([]);
    expect(findUniversities(index, 'üniversitesi')).toEqual([]);
    expect(findUniversities(index, 'qqqq')).toEqual([]);
  });

  it('başka kısaltmaları tanır; kısa adı daha uzun addan önce sıralar', () => {
    expect(first('boün')).toBe('Boğaziçi Üniversitesi');
    expect(first('tobb etü')).toBe('TOBB Ekonomi ve Teknoloji Üniversitesi');
    expect(first('gsü')).toBe('Galatasaray Üniversitesi');
    expect(first('koç')).toBe('Koç Üniversitesi');
    expect(findUniversities(index, 'itü').map((e) => e.name)).toEqual(['İstanbul Teknik Üniversitesi']);
  });

  it('“üniversite bölüm” aramasında kalan sözü bölüm sayar', () => {
    const result = searchLookup(index, 'hacettepe tıp');
    expect(result.found[0].name).toBe('Hacettepe Üniversitesi');
    expect(result.department).toBe('tıp');
    expect(searchLookup(index, 'hacettepe').department).toBe('');
    expect(searchLookup(index, 'qqqq tıp').found).toEqual([]);
  });

  it('program aramasında kısaltma yalnız o üniversiteyi getirir', () => {
    const names = (query: string) => [
      ...new Set(uni.programs.filter((p) => matches(p.search, query)).map((p) => p.uni)),
    ];
    expect(names('itü')).toEqual(['İstanbul Teknik Üniversitesi']);
    expect(names('odtü')).toEqual(['Orta Doğu Teknik Üniversitesi']);
    expect(uni.programs.some((p) => matches(p.search, 'odtü') && p.city === 'Ankara')).toBe(true);
  });

  it('taban oluşan en yeni yılı bulur', () => {
    expect(latestBase({ scores: [500, 490, 0, 0] } as Program)).toBe(0);
    expect(latestBase({ scores: [0, 0, 410, 400] } as Program)).toBe(2);
    expect(latestBase({ scores: [0, 0, 0, 0] } as Program)).toBe(-1);
  });

  it('yıla uygun eki yazar', () => {
    expect([2023, 2024, 2025, 2026].map(inYear)).toEqual(['2023’te', '2024’te', '2025’te', '2026’da']);
  });
});

describe('veri dosyaları', () => {
  it('programlar ve okullar eksiksiz çözülür', () => {
    expect(uni.programs.length).toBeGreaterThan(20000);
    expect(uni.byCode.size).toBe(uni.programs.length);
    expect(schools.schools.length).toBeGreaterThan(3000);
    expect(schools.byId.size).toBe(schools.schools.length);
    expect(uni.programs.filter((p) => !(p.group && p.uni && p.city && p.type))).toEqual([]);
  });
  // 22 Temmuz 2024 ilk yerleştirme listesindeki değerler; eski kaynaktaki yanlış puanlar geri gelmesin
  it('2024 lise tabanları yayımlanan listeyle aynıdır', () => {
    const base = (district: string, name: string) =>
      schools.schools.find((s) => s.city === 'Ordu' && s.district === district && s.name === name)?.scores[
        meta.years.indexOf(2024)
      ];
    expect(base('Altınordu', 'Ordu Fen Lisesi')).toBe(460.0375);
    expect(base('Fatsa', 'Fatsa Fen Lisesi')).toBe(439.0621);
  });
  it('üniversite adında şehir tekrar etmez', () => {
    expect(uni.programs.filter((p) => p.uni.endsWith(`(${p.city})`))).toEqual([]);
  });
  it('bölüm adı ekte yinelenmez, ad yazımları bozulmaz', () => {
    const simple = (text: string) => fold(text).replace(/[^a-z0-9]/g, '');
    expect(uni.programs.filter((p) => p.extra && simple(p.extra).startsWith(simple(p.group)))).toEqual([]);
    const text = uni.programs.map((p) => `${p.uni}|${p.faculty}|${p.extra}`).join('\n');
    expect(text).not.toMatch(/\(\(|-İ |İtü|Odtü|Kto |Wılm|\(uolp|\(suny/);
  });
  it('devletin ücretli programlarını ücretsiz saymaz', () => {
    const paid = uni.programs.filter((p) => p.uniType === 'DEVLET' && p.scholarship.startsWith('%'));
    expect(paid.length).toBeGreaterThan(0);
    expect(paid.every((p) => cost(p) > 0)).toBe(true);
  });
});

describe('metin, sayı ve dışa aktarma', () => {
  it('Türkçe karakter farkı aramayı engellemez', () => {
    expect(fold('IŞIK İzmir')).toBe('isik izmir');
    expect(matches(fold('Bilgisayar Mühendisliği İzmir'), 'muhendis IZMİR')).toBe(true);
  });
  it('Türkçe yazılmış sayıları okur', () => {
    expect(parseNumber('1.234', { integerOnly: true })).toBe(1234);
    expect(parseNumber('405,30')).toBe(405.3);
    expect(parseNumber('abc')).toBeNull();
  });
  it('CSV’de formül enjeksiyonunu engeller, sayıları bozmaz', () => {
    expect(toCsv([['=1+1', -2.5, 'a;b']])).toContain(`'=1+1;-2,5;"a;b"`);
  });
});
