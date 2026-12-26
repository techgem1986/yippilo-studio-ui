import { Construction } from 'lucide-react';
import { Badge, Panel } from '@/components/ui';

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
  phase: string;
  description?: string;
}) {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 text-xs text-muted">HTTP mode · backend-backed screens only</p>
      </div>

      <Panel className="px-6 py-12 text-center">
        <span className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-primary/15 text-primary">
          <Construction className="h-5 w-5" />
        </span>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <h2 className="text-sm font-semibold">{title} is not available in HTTP mode yet</h2>
          <Badge tone="warning">{phase}</Badge>
        </div>
        <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-muted">
          {description ??
            'This screen is not backed by the Spring Boot API yet. HTTP mode never renders prototype mock data; switch VITE_API_MODE=mock to explore the seeded prototype, or use the backend-backed pages in the sidebar.'}
        </p>
      </Panel>
    </div>
  );
}

