import { Construction } from 'lucide-react';
import { Panel } from '@/components/ui';

/**
 * HTTP-mode placeholder for screens whose backend phase has not landed yet. It keeps the shared
 * prototype layout (shell, header, panel) but never renders mock data in HTTP mode.
 */
export function HttpPlaceholderScreen({
  title,
  phase,
  description,
}: {
  title: string;
  phase?: string;
  description?: string;
}) {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 text-xs text-muted">Connected to your local backend · {phase ?? 'not ready yet'}</p>
      </div>

      <Panel className="px-6 py-12 text-center">
        <span className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-primary/15 text-primary">
          <Construction className="h-5 w-5" />
        </span>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <h2 className="text-sm font-semibold">{title} isn’t available on this backend yet</h2>
        </div>
        <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-muted">
          {description ??
            'This page needs a newer version of the local backend. Ask whoever installed this studio to update it, or use demo mode to try it with sample data.'}
        </p>
      </Panel>
    </div>
  );
}

