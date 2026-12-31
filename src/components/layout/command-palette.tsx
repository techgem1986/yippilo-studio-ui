import { Search } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useFocusTrap } from '@/components/ui';
import { cn } from '@/lib/utils';

export interface PaletteEntry {
  label: string;
  hint: string;
  to: string;
}

/** ⌘K command palette: filters nav entries and opens the selected page. */
export function CommandPalette({
  entries,
  onClose,
  returnFocusTo,
  onNavigate,
}: {
  entries: PaletteEntry[];
  onClose: () => void;
  returnFocusTo?: React.RefObject<HTMLButtonElement | null>;
  onNavigate: (to: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(true, dialogRef);

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return entries;
    return entries.filter((entry) => `${entry.label} ${entry.hint}`.toLowerCase().includes(needle));
  }, [entries, query]);

  function close() {
    onClose();
    returnFocusTo?.current?.focus();
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((i) => Math.min(results.length - 1, i + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const target = results[active];
      if (target) onNavigate(target.to);
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-black/50 px-4 pt-[12vh]" onMouseDown={close} onKeyDown={onKeyDown}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Jump to page"
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-line bg-panel shadow-pop"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-line px-3.5 py-2.5">
          <Search className="h-4 w-4 text-muted" aria-hidden />
          <input
            autoFocus
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            placeholder="Jump to…"
            aria-label="Search pages"
            className="h-7 flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-muted"
          />
          <kbd className="rounded border border-line px-1.5 py-0.5 text-[10px] text-muted">esc</kbd>
        </div>
        <ul role="listbox" aria-label="Pages" className="max-h-72 overflow-y-auto p-1.5">
          {results.length === 0 ? (
            <li className="px-3 py-6 text-center text-xs text-muted">No matching pages</li>
          ) : (
            results.map((entry, index) => (
              <li key={entry.to} role="option" aria-selected={index === active}>
                <button
                  type="button"
                  onMouseEnter={() => setActive(index)}
                  onClick={() => onNavigate(entry.to)}
                  className={cn(
                    'flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[13px] transition',
                    index === active ? 'bg-primary/15 text-primary' : 'text-fg hover:bg-panel2',
                  )}
                >
                  <span className="font-medium">{entry.label}</span>
                  <span className="text-[10px] text-muted">{entry.hint}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
