import '@fontsource-variable/bricolage-grotesque/opsz.css';
import '@fontsource-variable/manrope';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { EMBEDDED } from './lib/host';
import './styles/base.css';
import './styles/components.css';
import './styles/pages.css';
import './styles/touch.css';

// Çevrimdışı çalışma yalnız derlenmiş sürümde ve güvenli bağlantıda (https ya da localhost) açılır.
if (import.meta.env.PROD && !EMBEDDED && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
