import { X } from 'lucide-react';
import type { ComponentPropsWithRef, ReactElement, ReactNode } from 'react';
import { cloneElement, isValidElement, useEffect, useId, useRef } from 'react';
import { cn } from '@/lib/utils';

/* ------------------------------- buttons ------------------------------- */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'outline' | 'violet';
type ButtonSize = 'sm' | 'md' | 'icon';

const VARIANTS: Record<ButtonVariant, string> = {
  // Solid primary/violet surfaces use the `*-strong` tokens so white text clears 4.5:1.
  primary: 'bg-primary-strong text-white hover:bg-primary-strong/90',
  violet: 'bg-violet-strong text-white hover:bg-violet-strong/90',
  secondary: 'bg-panel2 text-fg border border-line hover:border-primary/50 hover:bg-line/40',
  outline: 'border border-line text-fg hover:bg-panel2',
  ghost: 'text-muted hover:text-fg hover:bg-panel2 disabled:border-transparent disabled:bg-transparent',
  danger: 'bg-danger/15 text-danger border border-danger/35 hover:bg-danger/25',
  success: 'bg-success/15 text-success border border-success/35 hover:bg-success/25',
};

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-2.5 text-xs gap-1.5 rounded-lg',
  md: 'h-9 px-3.5 text-sm gap-2 rounded-lg py-2',
  icon: 'h-9 w-9 rounded-lg justify-center',
};

// Focus: `.focus-ring` paints an outline on :focus-visible (A11Y-001) — the Tailwind ring
// utilities never painted in this build. Disabled: explicit muted colours instead of opacity so
// the label keeps ≥3:1 contrast in both themes (A11Y-004).
const BASE =
  'inline-flex items-center font-medium transition disabled:cursor-not-allowed disabled:bg-panel2 disabled:text-muted disabled:border-line disabled:shadow-none focus:outline-none focus-ring';

/** Shared button styling for links that should look like buttons (avoids `<a><button>` nesting). */
export function buttonClass(variant: ButtonVariant = 'secondary', size: ButtonSize = 'md', className?: string) {
  return cn(BASE, VARIANTS[variant], SIZES[size], className);
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  children,
  ...props
}: ComponentPropsWithRef<'button'> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return (
    <button className={buttonClass(variant, size, className)} {...props}>
      {children}
    </button>
  );
}

/* -------------------------------- panels ------------------------------- */

export function Panel({ className, children, ...rest }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('min-w-0 rounded-xl border border-line bg-panel', className)} {...rest}>
      {children}
    </div>
  );
}

export function PanelHeader({ title, subtitle, action, className }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-start justify-between gap-3 border-b border-line px-4 py-3', className)}>
      <div className="min-w-0">
        <div className="truncate text-sm font-semibold">{title}</div>
        {subtitle ? <div className="mt-0.5 text-xs text-muted">{subtitle}</div> : null}
      </div>
      {action}
    </div>
  );
}

/* -------------------------------- banners ------------------------------ */

/** A plain-language message plus the support details (backend code + request id) behind a disclosure. */
export interface BannerError {
  message: string;
  details?: string | null;
}

/**
 * Error banner (COPY-001): the visible sentence is written for a creator; the backend code and
 * request id stay available to support behind a closed disclosure. Only the sentence is announced
 * through `role="alert"` so a screen reader never reads out a request id.
 */
export function ErrorBanner({ error, className }: { error: string | BannerError; className?: string }) {
  const message = typeof error === 'string' ? error : error.message;
  const details = typeof error === 'string' ? null : error.details ?? null;
  return (
    <div className={cn('rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-xs text-danger', className)}>
      <div role="alert">{message}</div>
      {details ? (
        <details className="mt-1">
          <summary className="cursor-pointer text-[11px] underline-offset-2 hover:underline">
            Details for support
          </summary>
          <span className="mt-1 block font-mono text-[11px]">{details}</span>
        </details>
      ) : null}
    </div>
  );
}

/* -------------------------------- badges ------------------------------- */

export type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'violet';

const TONES: Record<Tone, string> = {
  neutral: 'bg-panel2 text-muted border-line',
  primary: 'bg-primary/15 text-primary border-primary/30',
  success: 'bg-success/15 text-success border-success/30',
  warning: 'bg-warning/15 text-warning border-warning/30',
  danger: 'bg-danger/15 text-danger border-danger/30',
  violet: 'bg-violet/15 text-violet-text border-violet/30',
};

export function Badge({
  tone = 'neutral',
  className,
  title,
  children,
}: {
  tone?: Tone;
  className?: string;
  title?: string;
  children: ReactNode;
}) {
  return (
    <span
      title={title}
      className={cn('inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-semibold', TONES[tone], className)}
    >
      {children}
    </span>
  );
}

/* ------------------------------- progress ------------------------------ */

export function Progress({ value, tone = 'primary', className }: { value: number; tone?: Tone; className?: string }) {
  const bar: Record<Tone, string> = {
    neutral: 'bg-muted',
    primary: 'bg-primary',
    success: 'bg-success',
    warning: 'bg-warning',
    danger: 'bg-danger',
    violet: 'bg-violet',
  };
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-line/70', className)}>
      <div className={cn('h-full rounded-full transition-all duration-500', bar[tone])} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

/* -------------------------------- inputs ------------------------------- */

export function Input({ className, ...props }: ComponentPropsWithRef<'input'>) {
  return <input className={cn('input-base', className)} {...props} />;
}

export function Select({ className, children, ...props }: ComponentPropsWithRef<'select'>) {
  return (
    <select className={cn('input-base appearance-none pr-8', className)} {...props}>
      {children}
    </select>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
}) {
  const id = useId();
  const controlId = `${id}-control`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = error ? errorId : hint ? hintId : undefined;
  const control = isValidElement(children)
    ? cloneElement(children as ReactElement<Record<string, unknown>>, {
        id: (children.props as { id?: string }).id ?? controlId,
        ...(describedBy ? { 'aria-describedby': describedBy } : {}),
        ...(error ? { 'aria-invalid': true } : {}),
      })
    : children;

  return (
    <div className="block">
      <label className="block" htmlFor={controlId}>
        <span className="label-caps mb-1.5 block">{label}</span>
        {control}
      </label>
      {error ? (
        <span id={errorId} role="alert" className="mt-1 block text-[11px] font-medium text-danger">
          {error}
        </span>
      ) : null}
      {hint ? (
        <span id={hintId} className="mt-1 block text-[11px] text-muted">
          {hint}
        </span>
      ) : null}
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (next: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative h-6 w-10 shrink-0 rounded-full border transition focus:outline-none focus-ring',
        checked ? 'border-primary/60 bg-primary/80' : 'border-line bg-panel2',
      )}
    >
      <span className={cn('absolute top-1 h-4 w-4 rounded-full bg-white transition-all', checked ? 'left-[21px]' : 'left-1')} />
    </button>
  );
}

/* ------------------------------- overlays ------------------------------ */

export function useEscape(onClose: () => void, open: boolean) {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose, open]);
}

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/**
 * Moves focus into an overlay when it opens, keeps Tab/Shift+Tab inside it, and returns focus to
 * whatever was focused before it opened (A11Y-004).
 */
export function useFocusTrap(open: boolean, container: { current: HTMLElement | null }) {
  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const node = container.current;
    const items = () => Array.from(node?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    (node ?? items()[0])?.focus?.();

    const handler = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const focusable = items();
      if (focusable.length === 0) {
        e.preventDefault();
        node?.focus?.();
        return;
      }
      const index = focusable.indexOf(document.activeElement as HTMLElement);
      if (e.shiftKey && index <= 0) {
        e.preventDefault();
        focusable[focusable.length - 1].focus();
      } else if (!e.shiftKey && index === focusable.length - 1) {
        e.preventDefault();
        focusable[0].focus();
      }
    };
    document.addEventListener('keydown', handler);
    return () => {
      document.removeEventListener('keydown', handler);
      if (previouslyFocused && document.contains(previouslyFocused)) previouslyFocused.focus();
    };
  }, [open, container]);
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = 'max-w-2xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEscape(onClose, open);
  useFocusTrap(open, ref);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/65 p-6 backdrop-blur-sm animate-fadeIn" onMouseDown={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn('my-auto w-full rounded-2xl border border-line bg-panel shadow-pop animate-slideUp outline-none', width)}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-base font-semibold">{title}</h2>
            {subtitle ? <p className="mt-0.5 text-xs text-muted">{subtitle}</p> : null}
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-muted transition hover:bg-panel2 hover:text-fg focus:outline-none focus-ring" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer ? <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3">{footer}</div> : null}
      </div>
    </div>
  );
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = 'w-[440px]',
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  useEscape(onClose, open);
  useFocusTrap(open, ref);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/55 backdrop-blur-sm animate-fadeIn" onMouseDown={onClose}>
      <aside
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : 'Details'}
        tabIndex={-1}
        className={cn('flex h-full flex-col border-l border-line bg-panel shadow-pop animate-slideUp outline-none', width)}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-4 py-4">
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">{title}</div>
            {subtitle ? <div className="mt-0.5 text-xs text-muted">{subtitle}</div> : null}
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-muted transition hover:bg-panel2 hover:text-fg focus:outline-none focus-ring" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-4">{children}</div>
        {footer ? <div className="flex items-center justify-end gap-2 border-t border-line px-4 py-3">{footer}</div> : null}
      </aside>
    </div>
  );
}

/* --------------------------- small composites -------------------------- */

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: string; count?: number }[] }) {
  return (
    <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-line bg-panel2 p-1">
      {items.map((it) => (
        <button
          key={it.value}
          onClick={() => onChange(it.value)}
          className={cn('rounded-md px-2.5 py-1.5 text-xs font-medium transition focus:outline-none focus-ring', value === it.value ? 'bg-panel text-fg shadow-sm' : 'text-muted hover:text-fg')}
        >
          {it.label}
          {typeof it.count === 'number' ? <span className="ml-1.5 text-[10px] opacity-70">{it.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function StatTile({
  label,
  value,
  delta,
  deltaLabel,
  icon,
  tone = 'primary',
  hint,
}: {
  label: string;
  value: ReactNode;
  delta?: string;
  /** Comparison window for `delta`, e.g. "vs previous 30 days". */
  deltaLabel?: string;
  icon?: ReactNode;
  tone?: Tone;
  hint?: string;
}) {
  const iconTone: Record<Tone, string> = {
    neutral: 'bg-panel2 text-muted',
    primary: 'bg-primary/15 text-primary',
    success: 'bg-success/15 text-success',
    warning: 'bg-warning/15 text-warning',
    danger: 'bg-danger/15 text-danger',
    violet: 'bg-violet/15 text-violet-text',
  };
  return (
    <Panel className="px-4 py-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {icon ? <span className={cn('grid h-8 w-8 place-items-center rounded-lg', iconTone[tone])}>{icon}</span> : null}
          <div>
            <div className="text-xl font-semibold tracking-tight">{value}</div>
            <div className="text-[11px] text-muted">{label}</div>
          </div>
        </div>
        {delta ? (
          <span className="flex flex-col items-end gap-0.5">
            <span className="rounded-md border border-success/30 bg-success/10 px-1.5 py-0.5 text-[10px] font-semibold text-success">{delta}</span>
            {deltaLabel ? <span className="text-[9px] leading-tight text-muted">{deltaLabel}</span> : null}
          </span>
        ) : null}
      </div>
      {hint ? <div className="mt-2 text-[11px] text-muted">{hint}</div> : null}
    </Panel>
  );
}



