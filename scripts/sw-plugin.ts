import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import type { Plugin } from 'vite';

/** Türkçe arayüzün kullanmadığı yazı tipi alt kümeleri önceden indirilmez. */
const UNUSED_FONT = /-(cyrillic|greek|vietnamese)/;

const filesUnder = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesUnder(path) : [path];
  });

/**
 * Derleme sonunda sw.js üretir: uygulama dosyaları ve veriler ilk ziyarette
 * saklanır, bağlantı yokken oradan açılır.
 */
export function serviceWorker(): Plugin {
  let publicDir = '';
  return {
    name: 'menzil-service-worker',
    apply: 'build',
    configResolved(config) {
      publicDir = config.publicDir;
    },
    generateBundle(_, bundle) {
      const hash = createHash('sha256');
      const publicFiles = filesUnder(publicDir).map((path) => {
        hash.update(readFileSync(path));
        return relative(publicDir, path).replaceAll('\\', '/');
      });
      const built = Object.keys(bundle).filter((name) => !UNUSED_FONT.test(name) && name !== 'index.html');
      const files = ['./', ...[...built, ...publicFiles].sort().map((name) => `./${name}`)];
      const template = readFileSync(resolve(import.meta.dirname, 'sw.template.js'), 'utf-8');
      hash.update(files.join('\n')).update(template);
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: template
          .replace('__VERSION__', JSON.stringify(hash.digest('hex').slice(0, 12)))
          .replace('__FILES__', JSON.stringify(files)),
      });
    },
  };
}
