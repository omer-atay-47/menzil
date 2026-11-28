import { useSyncExternalStore } from 'react';
import type { Answers } from './scoring';
import type { ScoreType } from './types';

export interface State {
  theme: 'auto' | 'light' | 'dark';
  yks: {
    answers: Answers;
    diploma: string;
    placedBefore: boolean;
    year: number;
    type: ScoreType;
    /** Kullanıcının tercihlerde kullandığı başarı sırası, puan türüne göre */
    ranks: Partial<Record<ScoreType, number>>;
  };
  lgs: { answers: Answers; percentile: number | null };
  list: { yks: number[]; lgs: string[] };
  compare: number[];
  checklist: string[];
}

export const YKS_LIMIT = 24;
export const LGS_LIMIT = 10;
export const COMPARE_LIMIT = 3;

const KEY = 'menzil';

export const initialState: State = {
  theme: 'auto',
  yks: { answers: {}, diploma: '', placedBefore: false, year: 2026, type: 'SAY', ranks: {} },
  lgs: { answers: {}, percentile: null },
  list: { yks: [], lgs: [] },
  compare: [],
  checklist: [],
};

function restore(): State {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    return {
      ...initialState,
      ...saved,
      yks: { ...initialState.yks, ...saved.yks },
      lgs: { ...initialState.lgs, ...saved.lgs },
      list: { ...initialState.list, ...saved.list },
    };
  } catch {
    return initialState;
  }
}

let state: State = typeof localStorage === 'undefined' ? initialState : restore();
const listeners = new Set<() => void>();

export function getState() {
  return state;
}

export function update(change: (current: State) => Partial<State>) {
  state = { ...state, ...change(state) };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Gizli sekme vb.: kayıt tutulamasa da uygulama çalışır.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useStore<T>(select: (current: State) => T): T {
  return useSyncExternalStore(subscribe, () => select(state));
}

export const setYks = (patch: Partial<State['yks']>) => update((s) => ({ yks: { ...s.yks, ...patch } }));
export const setLgs = (patch: Partial<State['lgs']>) => update((s) => ({ lgs: { ...s.lgs, ...patch } }));

export function setRank(type: ScoreType, rank: number | null) {
  update((s) => {
    const ranks = { ...s.yks.ranks };
    if (rank) ranks[type] = Math.round(rank);
    else delete ranks[type];
    return { yks: { ...s.yks, ranks } };
  });
}
