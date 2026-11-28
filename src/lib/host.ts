import { useEffect, useState } from 'react';

// "artifact" kipinde uygulama claude.ai içinde bir çerçevede çalışır: yazdırma ve çevrimdışı
// katman yoktur, dosya yalnız çerçevenin sunduğu kaydetme izniyle indirilebilir.
export const EMBEDDED = import.meta.env.MODE === 'artifact';

export interface Saver {
  save(request: { filename: string; data: string }): Promise<unknown>;
}

type Host = { claude?: { use(name: 'downloads'): Promise<Saver | null> } };

let saver: Promise<Saver | null> | null = null;

/** Çerçeve içinde dosya kaydedici; yoksa null. */
export function getSaver() {
  saver ??= (window as unknown as Host).claude?.use('downloads').catch(() => null) ?? Promise.resolve(null);
  return saver;
}

/** İndirme düğmeleri yalnız dosya gerçekten kaydedilebiliyorsa gösterilir. */
export function useCanDownload() {
  const [can, setCan] = useState(!EMBEDDED);
  useEffect(() => {
    if (EMBEDDED) void getSaver().then((found) => setCan(Boolean(found)));
  }, []);
  return can;
}
