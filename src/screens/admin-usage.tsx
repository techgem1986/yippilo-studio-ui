import { BarChart3, Coins, Film, Send, Wallet } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AdminUsageOverviewDto } from '@/api/contracts';
import { toErrorBanner } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import { UsageBreakdownTable } from '@/components/admin/usage-breakdown-table';
import { ChargeReview } from '@/components/charge-review';
import { VBarChart } from '@/components/charts';
import { Badge, Button, ErrorBanner, Panel, PanelHeader, StatTile } from '@/components/ui';
import type { BannerError } from '@/components/ui';
import { compact, num, usd } from '@/lib/format';

type RangeId = AdminUsageOverviewDto['range'];

const COST_BASIS_LABELS: Record<AdminUsageOverviewDto['costBasis'], string> = {
  ESTIMATED: 'estimated costs',
  ACTUAL: 'reported costs',
  MIXED: 'estimated and reported costs',
};

const RANGES: { id: RangeId; label: string }[] = [
  { id: 'LAST_24_HOURS', label: 'Last 24 hours' },
  { id: 'LAST_7_DAYS', label: 'Last 7 days' },
  { id: 'LAST_30_DAYS', label: 'Last 30 days' },
  { id: 'LAST_2_MONTHS', label: 'Last 2 months' },
];

/** Usage Dashboard (persona 2): platform-wide analytics across all user accounts. */
export function AdminUsageScreen() {
  const [range, setRange] = useState<RangeId>('LAST_7_DAYS');
  const [data, setData] = useState<AdminUsageOverviewDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | BannerError | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await httpClient.adminUsageOverview({ range }));
    } catch (err) {
      setError(toErrorBanner(err));
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    // Deferred so the effect body itself never calls setState synchronously.
    void Promise.resolve().then(() => {
      setLoading(true);
      return load();
    });
  }, [load]);

  const chart = useMemo(
    () =>
      (data?.timeseries ?? []).map((point) => ({
        label: new Date(point.bucketStart).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        value: Number(point.spend.toFixed(2)),
        color: 'hsl(var(--primary))',
      })),
    [data],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Usage Dashboard</h1>
          <p className="mt-1 text-xs text-muted">
            All user accounts · videos created vs published, total usage and spend, average cost per video.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {RANGES.map((item) => (
            <Button key={item.id} size="sm" variant={range === item.id ? 'primary' : 'secondary'} onClick={() => setRange(item.id)}>
              {item.label}
            </Button>
          ))}
          <Button size="sm" variant="ghost" onClick={() => void load()} disabled={loading}>
            Refresh
          </Button>
        </div>
      </div>

      {error ? <ErrorBanner error={error} /> : null}

      <ChargeReview />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Videos created" value={loading ? '…' : num(data?.videosCreated ?? 0)} icon={<Film className="h-4 w-4" />} tone="primary" />
        <StatTile
          label="Videos published"
          value={loading ? '…' : num(data?.videosPublished ?? 0)}
          hint={data ? `${(data.publishSuccessRate * 100).toFixed(1)}% publish success` : undefined}
          icon={<Send className="h-4 w-4" />}
          tone="success"
        />
        <StatTile
          label="Total usage"
          value={loading ? '…' : `${num(data?.totalCalls ?? 0)} calls`}
          hint={data ? `${compact(data.inputTokens + data.outputTokens)} tokens` : undefined}
          icon={<BarChart3 className="h-4 w-4" />}
          tone="violet"
        />
        <StatTile
          label="Total spend"
          value={loading ? '…' : usd(data?.totalSpend ?? 0)}
          hint={data ? COST_BASIS_LABELS[data.costBasis] : undefined}
          icon={<Wallet className="h-4 w-4" />}
          tone="warning"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <StatTile
          label="Average cost per video"
          value={loading ? '…' : data?.avgCostPerVideo == null ? '—' : usd(data.avgCostPerVideo)}
          hint="Total spend ÷ videos created in the range"
          icon={<Coins className="h-4 w-4" />}
          tone="primary"
        />
        <StatTile
          label="Average cost per published video"
          value={loading ? '…' : data?.avgCostPerPublishedVideo == null ? '—' : usd(data.avgCostPerPublishedVideo)}
          hint="Total spend ÷ videos published in the range"
          icon={<Coins className="h-4 w-4" />}
          tone="success"
        />
      </div>

      <Panel>
        <PanelHeader
          title="Spend over time"
          subtitle={data ? `${new Date(data.from).toLocaleString()} → ${new Date(data.to).toLocaleString()} · per ${data.bucket.toLowerCase()}` : 'Loading…'}
          action={data ? <Badge tone={data.costBasis === 'ESTIMATED' ? 'neutral' : 'success'}>{data.costBasis.toLowerCase()} cost</Badge> : null}
        />
        {chart.length === 0 ? (
          <p className="px-4 py-4 text-xs text-muted">No spend recorded in this range yet.</p>
        ) : (
          <div className="px-4 py-4">
            <VBarChart items={chart} height={170} format={(value) => usd(value)} />
          </div>
        )}
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <UsageBreakdownTable title="Usage by provider" subtitle="Calls, tokens and spend per AI service" rows={data?.byProvider ?? []} />
        <UsageBreakdownTable title="By task" subtitle="Where the AI calls were spent" rows={data?.byTask ?? []} />
      </div>

      <UsageBreakdownTable title="By model" subtitle="Consumption per routed model" rows={data?.byModel ?? []} />
    </div>
  );
}
