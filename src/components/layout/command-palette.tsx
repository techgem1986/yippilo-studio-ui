import { Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { apiMode } from '@/api/transport';
import { useApp } from '@/store/app-context';

export interface PaletteEntry {
  label: string;
  hint: string;
  to: string;
}

export function CommandPalette({ entries, onClose, onNavigate }: { entries: PaletteEntry[]; onClose: () => void; onNavigate: (to: string) => void }) {
  const { db } = useApp();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  const results = useMemo<PaletteEntry[]>(() => {
    const q = query.trim().toLowerCase();
    const pages = entries.filter((e) => e.label.toLowerCase().includes(q));
    // HTTP mode never surfaces mock records from the prototype database.
    if (apiMode === 'http') {
      return pages.slice(0, 12);
    }
    const videos = db.videos.filter((v) => v.title.toLowerCase().includes(q)).map((v) => ({ label: v.title, hint: `video · ${v.productionStatus}`, to: `/editor?video=${v.id}` }));
    const series = db.series.filter((s) => s.name.toLowerCase().includes(q)).map((s) => ({ label: s.name, hint: 'series', to: `/series?series=${s.id}` }));
    const providers = db.providers.filter((p) => p.providerName.toLowerCase().includes(q)).map((p) => ({ label: p.providerName, hint: 'provider', to: '/providers' }));
    return [...pages, ...videos, ...series, ...providers].slice(0, 12);
  }, [db, entries, query]);

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-black/60 p-6 backdrop-blur-sm animate-fadeIn" onMouseDown={onClose}>
      <div className="mt-24 w-full max-w-xl rounded-2xl border border-line bg-panel shadow-pop" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          <Search className="h-4 w-4 text-muted" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a page, video, series or provider…"
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted/70"
          />
        </div>
        <div className="max-h-[340px] overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="px-3 py-8 text-center text-xs text-muted">No matches</div>
          ) : (
            results.map((r, i) => (
              <button
                key={`${r.to}-${i}`}
                onClick={() => onNavigate(r.to)}
                className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition hover:bg-panel2"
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
