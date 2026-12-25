import { CheckCircle2, LayoutGrid, List, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { AddProviderModal } from '@/components/providers/add-provider-modal';
import { ProviderDrawer } from '@/components/providers/provider-drawer';
import { RoutingTable } from '@/components/providers/routing-table';
import { Badge, Button, Chip, Panel, Select, StatusDot } from '@/components/ui';
import { HEALTH_TONE } from '@/data/labels';
import type { Provider } from '@/data/types';
import { relative } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useApp } from '@/store/app-context';

function ProviderCard({ provider, onOpen }: { provider: Provider; onOpen: () => void }) {
  const { db } = useApp();
  const keys = db.credentials.filter((c) => c.providerId === provider.id && c.enabled).length;
  const models = db.models.filter((m) => m.providerId === provider.id).length;

  return (
    <button
      type="button"
      onClick={onOpen}
      className="rounded-xl border border-line bg-panel p-4 text-left transition hover:border-primary/40 hover:bg-panel2/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-lg text-xs font-bold text-white" style={{ background: provider.accent }}>
            {provider.providerName.slice(0, 2).toUpperCase()}
          </span>
          <div>
            <div className="text-sm font-semibold leading-tight">{provider.providerName}</div>
            <div className="text-[11px] text-muted">{provider.vendor}</div>
          </div>
        </div>
        <Badge tone={provider.enabled ? 'success' : 'neutral'}>{provider.enabled ? 'ACTIVE' : 'INACTIVE'}</Badge>
      </div>

      <div className="mt-4 space-y-2 text-[11px]">
        <CardRow label="Slug" value={provider.providerCode} mono />
        <CardRow label="URL" value={provider.baseUrl} mono truncate />
        <CardRow label="Active keys" value={String(keys)} />
        <CardRow label="Models" value={String(models)} />
        <CardRow label="Added" value={relative(provider.createdAt)} />
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-[11px] text-muted">
        <span className="flex items-center gap-1.5">
          <StatusDot tone={HEALTH_TONE[provider.health]} pulse={provider.health === 'HEALTHY'} />
          {provider.health}
        </span>
        <span>{provider.healthLatencyMs ? `${provider.healthLatencyMs} ms` : 'no telemetry'}</span>
      </div>
    </button>
  );
}

function CardRow({ label, value, mono, truncate }: { label: string; value: string; mono?: boolean; truncate?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="shrink-0 text-muted">{label}</span>
      <span className={cn('text-right', mono && 'font-mono text-[10px]', truncate && 'max-w-[190px] truncate')}>{value}</span>
    </div>
  );
}

type Filter = 'ALL' | 'ACTIVE' | 'INACTIVE' | 'ISSUES';

const STAT_TONES: Record<string, string> = {
  primary: 'bg-primary/15 text-primary',
  success: 'bg-success/15 text-success',
  violet: 'bg-violet/15 text-violet',
  neutral: 'bg-panel2 text-muted',
};

export function ProvidersScreen() {
  const { db } = useApp();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('ALL');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [page, setPage] = useState(1);
  const [addOpen, setAddOpen] = useState(false);
  const [selected, setSelected] = useState<Provider | null>(null);

  const pageSize = 6;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return db.providers.filter((p) => {
      const matchesQuery = !q || p.providerName.toLowerCase().includes(q) || p.vendor.toLowerCase().includes(q) || p.providerCode.includes(q);
      const matchesFilter =
        filter === 'ALL' ||
        (filter === 'ACTIVE' && p.enabled) ||
        (filter === 'INACTIVE' && !p.enabled) ||
        (filter === 'ISSUES' && (p.health === 'DEGRADED' || p.health === 'DOWN'));
      return matchesQuery && matchesFilter;
    });
  }, [db.providers, filter, query]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pages);
  const visible = filtered.slice((current - 1) * pageSize, current * pageSize);

  const active = db.providers.filter((p) => p.enabled).length;
  const totalKeys = db.credentials.filter((c) => c.enabled).length;
  const issues = db.providers.filter((p) => p.health === 'DEGRADED' || p.health === 'DOWN').length;

  const stats = [
    { label: 'Total', value: db.providers.length, tone: 'primary' },
    { label: 'Active', value: active, tone: 'success' },
    { label: 'Inactive', value: db.providers.length - active, tone: 'neutral' },
    { label: 'API keys', value: totalKeys, tone: 'violet' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">AI Providers</h1>
          <p className="mt-1 text-xs text-muted">{db.providers.length} providers configured · {totalKeys} demo credentials masked (not persisted)</p>
        </div>
        <Button variant="primary" onClick={() => setAddOpen(true)}>
          <Plus className="h-4 w-4" /> Add provider
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Panel key={stat.label} className="flex items-center gap-3 px-4 py-3">
            <span className={cn('grid h-9 w-9 place-items-center rounded-lg', STAT_TONES[stat.tone])}>
              <CheckCircle2 className="h-4 w-4" />
            </span>
            <div>
              <div className="text-lg font-semibold leading-none">{stat.value}</div>
              <div className="mt-1 text-[11px] uppercase tracking-wide text-muted">{stat.label}</div>
            </div>
          </Panel>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[260px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search providers…"
            className="input-base h-9 pl-9 text-xs"
          />
        </div>
        <Select
          className="h-9 w-[170px] text-xs"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value as Filter);
            setPage(1);
          }}
        >
          <option value="ALL">All status</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
          <option value="ISSUES">Health issues ({issues})</option>
        </Select>
        <div className="flex items-center gap-1 rounded-lg border border-line bg-panel2 p-1">
          <button onClick={() => setView('grid')} className={cn('rounded-md p-1.5', view === 'grid' ? 'bg-panel text-fg' : 'text-muted')} title="Grid view">
            <LayoutGrid className="h-3.5 w-3.5" />
          </button>
          <button onClick={() => setView('list')} className={cn('rounded-md p-1.5', view === 'list' ? 'bg-panel text-fg' : 'text-muted')} title="List view">
            <List className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {visible.length === 0 ? (
        <Panel className="px-6 py-12 text-center text-sm text-muted">No providers match this filter.</Panel>
      ) : view === 'grid' ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((provider) => (
            <ProviderCard key={provider.id} provider={provider} onOpen={() => setSelected(provider)} />
          ))}
        </div>
      ) : (
        <Panel className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Provider</th>
                <th>Slug</th>
                <th>Base URL</th>
                <th>Keys</th>
                <th>Health</th>
                <th>Added</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((provider) => (
                <tr key={provider.id} className="cursor-pointer hover:bg-panel2/60" onClick={() => setSelected(provider)}>
                  <td className="font-medium">{provider.providerName}</td>
                  <td className="font-mono text-[11px] text-muted">{provider.providerCode}</td>
                  <td className="max-w-[240px] truncate font-mono text-[11px] text-muted">{provider.baseUrl}</td>
                  <td>{db.credentials.filter((c) => c.providerId === provider.id && c.enabled).length}</td>
                  <td>
                    <Badge tone={HEALTH_TONE[provider.health]}>{provider.health}</Badge>
                  </td>
                  <td className="text-[11px] text-muted">{relative(provider.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}


      <div className="flex items-center justify-between text-[11px] text-muted">
        <span>
          {filtered.length === 0 ? 0 : (current - 1) * pageSize + 1}–{Math.min(current * pageSize, filtered.length)} of {filtered.length}
        </span>
        <div className="flex items-center gap-1">
          {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
            <Chip key={p} active={p === current} onClick={() => setPage(p)} className="px-2 py-1">
              {p}
            </Chip>
          ))}
        </div>
      </div>

      <RoutingTable />

      <AddProviderModal open={addOpen} onClose={() => setAddOpen(false)} />
      <ProviderDrawer provider={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
