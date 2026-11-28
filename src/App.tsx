import { BookOpen, Calculator as CalculatorIcon, GitCompareArrows, GraduationCap, House, ListOrdered, Monitor, Moon, School, Sun } from 'lucide-react';
import { useEffect } from 'react';
import { Loading, Toaster } from './components/ui';
import { loadMeta, useResource } from './lib/data';
import { EMBEDDED } from './lib/host';
import { useRoute } from './lib/router';
import { update, useStore, type State } from './lib/store';
import { Calculator } from './pages/Calculator';
import { Compare } from './pages/Compare';
import { Guide } from './pages/Guide';
import { Home } from './pages/Home';
import { Lookup } from './pages/Lookup';
import { MyList } from './pages/MyList';
import { Schools } from './pages/Schools';
import { Universities } from './pages/Universities';

const NAV = [
  { path: '/', label: 'Ana sayfa', short: 'Ana', icon: House },
  { path: '/universite', label: 'Üniversiteler', short: 'Üniversite', icon: GraduationCap },
  { path: '/lise', label: 'Liseler', short: 'Lise', icon: School },
  { path: '/hesapla', label: 'Hesapla', short: 'Hesapla', icon: CalculatorIcon },
  { path: '/listem', label: 'Listem', short: 'Listem', icon: ListOrdered },
  { path: '/rehber', label: 'Rehber', short: 'Rehber', icon: BookOpen },
];

const PAGES = {
  '/': Home,
  '/sorgula': Lookup,
  '/universite': Universities,
  '/lise': Schools,
  '/hesapla': Calculator,
  '/listem': MyList,
  '/karsilastir': Compare,
  '/rehber': Guide,
};

/** Üst çubuğun rengi: base.css'teki --bg ile aynı */
const CHROME = { light: '#eef1f8', dark: '#0c1027' };

// Uygulamayı çerçeveleyen sayfa kendi temasını aynı özellikle bildirebilir; "sistem" seçiliyken ona dokunulmaz.
let forced = false;
let hostTheme: string | undefined;

function applyTheme(theme: State['theme']) {
  const { dataset } = document.documentElement;
  if (theme === 'auto') {
    if (forced) {
      if (hostTheme) dataset.theme = hostTheme;
      else delete dataset.theme;
      forced = false;
    }
    return;
  }
  // Tek başına açıldığında bu özelliği yalnız uygulama yazar (index.html'deki ilk boyama betiği dahil).
  if (!forced) hostTheme = EMBEDDED ? dataset.theme : undefined;
  dataset.theme = theme;
  forced = true;
}

const THEMES: Record<State['theme'], { next: State['theme']; label: string; icon: typeof Sun }> = {
  auto: { next: 'light', label: 'Tema: sistem', icon: Monitor },
  light: { next: 'dark', label: 'Tema: açık', icon: Sun },
  dark: { next: 'auto', label: 'Tema: koyu', icon: Moon },
};

function Logo() {
  return (
    <a className="logo" href="#/">
      <img src="./icon.svg" alt="" width={34} height={34} />
      Menzil
    </a>
  );
}

export function App() {
  const { path } = useRoute();
  const theme = useStore((s) => s.theme);
  const listed = useStore((s) => s.list.yks.length + s.list.lgs.length);
  const compare = useStore((s) => s.compare.length);
  const meta = useResource(loadMeta);
  const Page = Object.hasOwn(PAGES, path) ? PAGES[path as keyof typeof PAGES] : Home;

  useEffect(() => {
    applyTheme(theme);
    // Telefonun durum çubuğu seçilen temayla aynı renkte olsun
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((tag) => {
      const scheme = theme === 'auto' ? tag.dataset.scheme! : theme;
      tag.content = CHROME[scheme as keyof typeof CHROME];
    });
  }, [theme]);

  useEffect(() => {
    window.scrollTo(0, 0);
    const current = NAV.find((n) => n.path === path);
    const label = path === '/karsilastir' ? 'Karşılaştır' : path === '/sorgula' ? 'Taban sorgula' : current?.label;
    document.title = path === '/' || !label ? 'Menzil: puanın nereye uzanıyor?' : `${label} | Menzil`;
  }, [path]);

  const { next, label, icon: ThemeIcon } = THEMES[theme];
  const links = (short: boolean) =>
    NAV.map(({ path: target, label: name, short: brief, icon: Icon }) => (
      <a key={target} href={`#${target}`} aria-current={path === target ? 'page' : undefined}>
        {short && <Icon size={21} aria-hidden />}
        <span>{short ? brief : name}</span>
        {target === '/listem' && listed > 0 && <b className="badge">{listed}</b>}
      </a>
    ));

  return (
    <>
      <a className="skip" href="#icerik" onClick={(e) => { e.preventDefault(); document.getElementById('icerik')?.focus(); }}>
        İçeriğe geç
      </a>
      <header className="topbar">
        <div className="wrap">
          <Logo />
          <nav aria-label="Ana menü">{links(false)}</nav>
          <button type="button" className="icon-button" onClick={() => update(() => ({ theme: next }))} aria-label={label} title={label}>
            <ThemeIcon size={20} />
          </button>
        </div>
      </header>
      <main id="icerik" className="wrap" tabIndex={-1}>
        {meta.data ? <Page meta={meta.data} /> : <Loading error={meta.error} retry={meta.retry} label="Menzil açılıyor" />}
      </main>
      <footer className="site-footer wrap">
        <p>
          Menzil resmî bir uygulama değildir; ÖSYM, YÖK ya da MEB ile bağlantısı yoktur. Tercih öncesi güncel kılavuzu
          kontrol et.
        </p>
        <a href="#/rehber">Veri kaynakları ve yöntem</a>
      </footer>
      {/* Karşılaştırmaya ekleme düğmesi olan her ekranda oraya giden yol görünür */}
      {compare > 0 && ['/universite', '/sorgula', '/listem'].includes(path) && (
        <a className="compare-fab" href="#/karsilastir">
          <GitCompareArrows size={18} aria-hidden /> {compare} programı karşılaştır
        </a>
      )}
      <nav className="tabbar" aria-label="Alt menü">
        {links(true)}
      </nav>
      <Toaster />
    </>
  );
}
