import { useMemo, useSyncExternalStore } from 'react';

// Adres çubuğunun # kısmı: "#/universite?q=tıp&sehir=Ankara"
const subscribe = (listener: () => void) => {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
};
const read = () => window.location.hash.slice(1) || '/';

export function useRoute() {
  const hash = useSyncExternalStore(subscribe, read);
  return useMemo(() => {
    const [path, query = ''] = hash.split('?');
    return { path, params: new URLSearchParams(query) };
  }, [hash]);
}

export function href(path: string, params?: Record<string, string>) {
  const query = params ? new URLSearchParams(params).toString() : '';
  return `#${path}${query ? `?${query}` : ''}`;
}

export function navigate(path: string, params?: Record<string, string>) {
  window.location.hash = href(path, params);
}

/** Sayfadan ayrılmadan parametreleri günceller; boş değerler silinir. */
export function setParams(patch: Record<string, string | null>) {
  const [path, query = ''] = read().split('?');
  const params = new URLSearchParams(query);
  for (const [key, value] of Object.entries(patch)) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  const next = params.toString();
  history.replaceState(null, '', `#${path}${next ? `?${next}` : ''}`);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}
