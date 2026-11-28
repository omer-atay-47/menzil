import { toast } from '../components/ui';
import { COMPARE_LIMIT, getState, LGS_LIMIT, update, YKS_LIMIT } from './store';

export function toggleProgram(code: number) {
  const { yks } = getState().list;
  const saved = yks.includes(code);
  if (!saved && yks.length >= YKS_LIMIT) {
    toast(`Tercih listesi en fazla ${YKS_LIMIT} program alır`);
    return;
  }
  update((s) => ({ list: { ...s.list, yks: saved ? yks.filter((c) => c !== code) : [...yks, code] } }));
  toast(saved ? 'Listeden çıkarıldı' : `Listene eklendi (${yks.length + 1}/${YKS_LIMIT})`);
}

export function toggleSchool(id: string) {
  const { lgs } = getState().list;
  const saved = lgs.includes(id);
  if (!saved && lgs.length >= LGS_LIMIT) {
    toast(`Merkezî tercih listesi en fazla ${LGS_LIMIT} okul alır`);
    return;
  }
  update((s) => ({ list: { ...s.list, lgs: saved ? lgs.filter((c) => c !== id) : [...lgs, id] } }));
  toast(saved ? 'Listeden çıkarıldı' : `Listene eklendi (${lgs.length + 1}/${LGS_LIMIT})`);
}

export function toggleCompare(code: number) {
  const { compare } = getState();
  const on = compare.includes(code);
  if (!on && compare.length >= COMPARE_LIMIT) {
    toast(`En fazla ${COMPARE_LIMIT} program karşılaştırılır`);
    return;
  }
  update(() => ({ compare: on ? compare.filter((c) => c !== code) : [...compare, code] }));
  if (!on) toast(`Karşılaştırmaya eklendi (${compare.length + 1}/${COMPARE_LIMIT})`);
}

export function move<T>(items: T[], from: number, to: number): T[] {
  if (to < 0 || to >= items.length || from === to) return items;
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
