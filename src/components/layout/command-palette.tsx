import { Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { apiMode } from '@/api/transport';
import { PRODUCTION_STATUS_LABELS } from '@/data/labels';
import { cn } from '@/lib/utils';
import { useApp } from '@/store/app-context';

export interface PaletteEntry {
  label: string;
  hint: string;
  to: string;
}

export function CommandPalette({
  entries,
  onClose,
  onNavigate,
  returnFocusTo,
}: {
  entries: PaletteEntry[];
  onClose: () => void;
  onNavigate: (to: string) => void;
  /** Trigger element that opened the palette; focus returns here on close (A11Y-003). */
  returnFocusTo?: { current: HTMLElement | null };
}) {
  const { db } = useApp();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState<number | null>(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef(onClose);
  const returnRef = useRef(returnFocusTo);

  useEffect(() => {
    closeRef.current = onClose;
    returnRef.current = returnFocusTo;
  });

  useEffect(() => {
    inputRef.current?.focus();
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeRef.current();
      }
    };
    window.addEventListener('keydown', handler);
    return () => {
      window.removeEventListener('keydown', handler);
      returnRef.current?.current?.focus?.();
    };
  }, []);

  const results = useMemo<PaletteEntry[]>(() => {
    const q = query.trim().toLowerCase();
    const pages = entries.filter((e) => e.label.toLowerCase().includes(q));
    // HTTP mode never surfaces mock records from the prototype database.
    if (apiMode === 'http') {
      return pages.slice(0, 12);
    }
    const videos = db.videos
      .filter((v) => v.title.toLowerCase().includes(q))
      .map((v) => ({ label: v.title, hint: `Video · ${PRODUCTION_STATUS_LABELS[v.productionStatus]}`, to: `/editor?video=${v.id}` }));
    const series = db.series.filter((s) => s.name.toLowerCase().includes(q)).map((s) => ({ label: s.name, hint: 'Series', to: `/series?series=${s.id}` }));
    const providers = db.providers.filter((p) => p.providerName.toLowerCase().includes(q)).map((p) => ({ label: p.providerName, hint: 'AI provider', to: '/providers' }));
    return [...pages, ...videos, ...series, ...providers].slice(0, 12);
  }, [db, entries, query]);

  const activeIndex = Math.min(active ?? 0, Math.max(0, results.length - 1));

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => (results.length ? ((i ?? 0) + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (results.length ? ((i ?? 0) - 1 + results.length) % results.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = results[activeIndex];
      if (target) onNavigate(target.to);
    }
  }

  const activeId = results.length > 0 ? `palette-option-${activeIndex}` : undefined;

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-black/60 p-6 backdrop-blur-sm animate-fadeIn" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        title="Search everything"
        className="mt-24 w-full max-w-xl rounded-2xl border border-line bg-panel shadow-pop"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <h2 className="sr-only">Search everything</h2>
        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          <Search className="h-4 w-4 text-muted" aria-hidden="true" />
          <label htmlFor="palette-search" className="sr-only">
            Search everything
          </label>
          <input
            ref={inputRef}
            id="palette-search"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-results"
            aria-autocomplete="list"
            aria-activedescendant={activeId}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Jump to a page, video, series or provider…"
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted/70"
          />
        </div>
        <div id="palette-results" role="listbox" aria-label="Search results" className="max-h-[340px] overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="px-3 py-8 text-center text-xs text-muted">No matches</div>
          ) : (
            results.map((r, i) => (
              <button
                key={`${r.to}-${i}`}
                id={`palette-option-${i}`}
                type="button"
                role="option"
                aria-selected={i === activeIndex}
                onMouseEnter={() => setActive(i)}
                onClick={() => onNavigate(r.to)}
                className={cn(
                  'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition',
                  i === activeIndex ? 'bg-panel2 text-fg' : 'hover:bg-panel2',
                )}
              >
                <span className="truncate">{r.label}</span>
                <span className="shrink-0 text-[10px] uppercase tracking-wide text-muted">{r.hint}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
