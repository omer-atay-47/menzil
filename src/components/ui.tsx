import { Check, ChevronDown, Search, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { STATUS, type Status } from '../lib/chance';
import { parseNumber } from '../lib/format';
import { fold, matches } from '../lib/text';

export function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Sayı girişi: yazarken metne dokunmaz, geçerli sayı oluştukça bildirir.
 * Dışarıdan değer değişirse (grafik sürükleme gibi) metni yeniler.
 */
export function NumberInput({
  value,
  onChange,
  format,
  integerOnly = false,
  ...props
}: {
  value: number | null;
  onChange: (value: number | null) => void;
  format?: (value: number) => string;
  integerOnly?: boolean;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const shown = value === null ? '' : (format?.(value) ?? String(value).replace('.', ','));
  return (
    <input
      {...props}
      inputMode={integerOnly ? 'numeric' : 'decimal'}
      autoComplete="off"
      value={focused ? text : shown}
      onFocus={(event) => {
        setText(shown);
        setFocused(true);
        const input = event.target;
        requestAnimationFrame(() => input.select());
      }}
      onBlur={() => setFocused(false)}
      onChange={(event) => {
        setText(event.target.value);
        onChange(parseNumber(event.target.value, { integerOnly }));
      }}
    />
  );
}

export function StatusPill({ status }: { status: Status }) {
  return (
    <span className={`pill pill-${status}`} title={STATUS[status].explain}>
      {STATUS[status].label}
    </span>
  );
}

export function SearchField({
  value,
  onChange,
  placeholder,
  label = placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label?: string;
}) {
  return (
    <label className="search">
      <Search size={18} aria-hidden />
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={label}
        title={label}
        enterKeyHint="search"
        autoCorrect="off"
        autoComplete="off"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
      />
      {value && (
        <button type="button" className="icon-button" aria-label="Aramayı temizle" onClick={() => onChange('')}>
          <X size={16} />
        </button>
      )}
    </label>
  );
}

/** Aranabilir çoklu seçim (şehir, bölüm...). */
export function MultiPicker({
  label,
  options,
  selected,
  onChange,
}: {
  label: string;
  options: string[];
  selected: string[];
  onChange: (selected: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const folded = useMemo(() => options.map((o) => [o, fold(o)] as const), [options]);
  const visible = useMemo(() => {
    const found = folded.filter(([, f]) => matches(f, query)).map(([o]) => o);
    // Seçililer üstte
    return [...found.filter((o) => selected.includes(o)), ...found.filter((o) => !selected.includes(o))];
  }, [folded, query, selected]);

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('focusin', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('focusin', close);
    };
  }, [open]);

  const summary =
    selected.length === 0 ? 'Tümü' : selected.length === 1 ? selected[0] : `${selected.length} seçili`;

  return (
    <div
      className="picker"
      ref={root}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.stopPropagation();
          setOpen(false);
          root.current?.querySelector('button')?.focus();
        }
      }}
    >
      <span className="field-label">{label}</span>
      <button
        type="button"
        className={`picker-toggle${selected.length ? ' is-active' : ''}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setOpen(!open);
          setQuery('');
        }}
      >
        <span>{summary}</span>
        <ChevronDown size={16} aria-hidden />
      </button>
      {open && (
        // tabIndex: seçenek yazısına tıklanınca odak panelde kalsın, yoksa dışarı kayıp liste seçmeden kapanır
        <div className="picker-panel" id={panelId} tabIndex={-1}>
          <input
            autoFocus={!window.matchMedia('(pointer: coarse)').matches}
            enterKeyHint="search"
            autoCorrect="off"
            className="input"
            placeholder={`${label} ara`}
            aria-label={`${label} ara`}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {selected.length > 0 && (
            <button type="button" className="link-button" onClick={() => onChange([])}>
              Seçimi temizle
            </button>
          )}
          <ul>
            {visible.slice(0, 150).map((option) => {
              const checked = selected.includes(option);
              return (
                <li key={option}>
                  <label>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        onChange(checked ? selected.filter((s) => s !== option) : [...selected, option])
                      }
                    />
                    <span className="checkbox" aria-hidden>
                      {checked && <Check size={13} strokeWidth={3.5} />}
                    </span>
                    {option}
                  </label>
                </li>
              );
            })}
            {visible.length === 0 && <li className="muted">Eşleşen yok</li>}
            {visible.length > 150 && <li className="muted">Daha fazlası için aramayı daralt</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Sağdan (telefonda alttan) açılan panel. Odak içeride kalır, Esc kapatır. */
export function Drawer({
  title,
  onClose,
  children,
  footer,
  contentKey,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** Değişince içerik başa kaydırılır (panel açıkken başka kayda geçmek) */
  contentKey?: string | number;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (content.current) content.current.scrollTop = 0;
  }, [contentKey]);
  useEffect(() => {
    const element = dialog.current!;
    const previous = document.activeElement as HTMLElement | null;
    element.showModal();
    document.documentElement.classList.add('locked');
    return () => {
      document.documentElement.classList.remove('locked');
      element.close();
      previous?.focus?.();
    };
  }, []);
  const drag = useRef<{ y: number; time: number } | null>(null);
  const release = (event: React.PointerEvent, cancelled = false) => {
    const start = drag.current;
    const element = dialog.current;
    if (!start || !element) return;
    drag.current = null;
    const distance = event.clientY - start.y;
    const speed = distance / Math.max(1, event.timeStamp - start.time);
    element.classList.remove('is-dragging');
    element.style.transform = '';
    // Yeterince uzağa ya da hızla aşağı çekildiyse kapat
    if (!cancelled && (distance > 110 || (distance > 30 && speed > 0.5))) onClose();
  };

  return createPortal(
    <dialog
      ref={dialog}
      className="drawer"
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === dialog.current && onClose()}
    >
      <div className="drawer-body">
        <header
          onPointerDown={(event) => {
            const sheet = window.matchMedia('(max-width: 720px)').matches;
            if (!sheet || event.pointerType === 'mouse' || (event.target as Element).closest('button')) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { y: event.clientY, time: event.timeStamp };
            dialog.current?.classList.add('is-dragging');
          }}
          onPointerMove={(event) => {
            if (!drag.current || !dialog.current) return;
            dialog.current.style.transform = `translateY(${Math.max(0, event.clientY - drag.current.y)}px)`;
          }}
          onPointerUp={(event) => release(event)}
          onPointerCancel={(event) => release(event, true)}
        >
          <h2>{title}</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Kapat" autoFocus>
            <X size={20} />
          </button>
        </header>
        <div className="drawer-content" ref={content}>
          {children}
        </div>
        {footer && <footer>{footer}</footer>}
      </div>
    </dialog>,
    document.body,
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {children}
    </div>
  );
}

export function Loading({ error, retry, label }: { error: boolean; retry: () => void; label: string }) {
  if (error) {
    return (
      <Empty title="Veri yüklenemedi">
        <p>Bağlantını kontrol edip tekrar dene.</p>
        <button type="button" className="button" onClick={retry}>
          Tekrar dene
        </button>
      </Empty>
    );
  }
  return (
    <div className="loading" role="status">
      <span className="spinner" aria-hidden />
      {label}
    </div>
  );
}

// ── Kısa bildirimler ────────────────────────────────────────
let announce: (message: string) => void = () => {};
export const toast = (message: string) => announce(message);

export function Toaster() {
  // Metin kaybolurken yerinde kalır; yoksa sönen kutu bir an boş görünür
  const [message, setMessage] = useState({ text: '', visible: false });
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let timer = 0;
    announce = (text) => {
      const element = box.current;
      // Açık panel (modal dialog) tarayıcının en üst katmanındadır; bildirim de o katmana yeniden eklenir
      if (element?.showPopover) {
        if (element.matches(':popover-open')) element.hidePopover();
        element.showPopover();
        void element.offsetWidth; // geçiş görünsün diye ilk durum hesaplatılır
      }
      setMessage({ text, visible: true });
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setMessage({ text, visible: false }), 2600);
    };
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div ref={box} popover="manual" className={`toast${message.visible ? ' is-visible' : ''}`} role="status">
      {message.text}
    </div>
  );
}
