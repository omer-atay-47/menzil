import type { Status } from './chance';

export interface Warning {
  level: 'risk' | 'uyari' | 'bilgi';
  text: string;
}

export interface ListItem {
  name: string;
  status: Status | null;
  /** Küçük = daha yüksek taban (sıra ya da yüzdelik) */
  base: number;
  /** Tabanları yalnız aynı gruptakiler (puan türü) arasında karşılaştırılır */
  group?: string;
}

/**
 * Tercih listesi denetimi. Yerleştirme, listedeki sıraya göre yapılır: üstteki bir
 * tercihe yerleşen aday alttakilere bakılmadan orada kalır.
 */
export function reviewList(items: ListItem[], limit: number): Warning[] {
  if (!items.length) return [];
  const warnings: Warning[] = [];
  // Puan türünde sırası girilmemiş tercihler denetim dışı kalır; ötekiler yine denetlenir
  const known = items.filter((item) => item.status !== null);
  const unknown = items.length - known.length;
  if (!known.length) {
    warnings.push({ level: 'bilgi', text: 'Sıranı ya da dilimini girersen listendeki riskleri de denetleyebiliriz.' });
  } else {
    if (unknown) {
      warnings.push({
        level: 'bilgi',
        text: `${unknown} tercihin puan türünde sıran girilmediği için denetim bu tercihleri kapsamıyor.`,
      });
    }
    const count = (status: Status) => known.filter((i) => i.status === status).length;
    const barred = count('baraj');
    if (barred) {
      warnings.push({
        level: 'risk',
        text: `${barred} tercihte başarı sırası şartını sağlamıyorsun; bu tercihler işleme alınmaz.`,
      });
    }
    if (!count('rahat')) {
      warnings.push({
        level: 'risk',
        text: `${unknown ? 'Denetlenen tercihlerin arasında' : 'Listende'} rahat yerleşebileceğin bir seçenek yok. Sona gerçekten gitmek isteyeceğin güvenli tercihler ekle.`,
      });
    }
    if (known.length >= 3 && count('zor') > known.length / 2) {
      warnings.push({
        level: 'uyari',
        text: `${unknown ? 'Denetlenen tercihlerin' : 'Tercihlerinin'} yarısından fazlası zor görünüyor. Menzilindekileri çoğalt.`,
      });
    }
    // Güvenli bir tercih, daha yüksek tabanlı bir tercihin üstündeyse alttaki büyük olasılıkla hiç sıra alamaz
    const blocked = new Set<number>();
    let blocker = '';
    items.forEach((item, i) => {
      if (item.status !== 'rahat') return;
      items.slice(i + 1).forEach((later, j) => {
        if (later.base && later.group === item.group && later.base < item.base) {
          blocked.add(i + 1 + j);
          blocker ||= item.name;
        }
      });
    });
    if (blocked.size) {
      warnings.push({
        level: 'uyari',
        text: `“${blocker}” gibi rahat bir tercih, tabanı daha yüksek ${blocked.size} tercihin üstünde. Üsttekine yerleşirsen alttakilere sıra gelmez. Sıralaman gerçek isteğin buysa sorun yok.`,
      });
    }
  }
  if (items.length < limit / 2) {
    warnings.push({
      level: 'bilgi',
      text: `${limit} tercih hakkından ${items.length} tanesini kullandın. İstemediğin hiçbir yeri yazma, ama hakkın var.`,
    });
  }
  if (!warnings.length) {
    warnings.push({ level: 'bilgi', text: 'Belirgin bir risk görünmüyor. Son olarak sıralamanın istek sırana uyduğunu kontrol et.' });
  }
  return warnings;
}
