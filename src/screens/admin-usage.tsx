import { BarChart3, Coins, Film, Send, Wallet } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AdminUsageOverviewDto, ExchangeRateDto } from '@/api/contracts';
import { toErrorBanner } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import { ProviderBillingSection } from '@/components/admin/provider-billing';
import { UsageBreakdownTable } from '@/components/admin/usage-breakdown-table';
import { ChargeReview } from '@/components/charge-review';
import { VBarChart } from '@/components/charts';
import { Button, ErrorBanner, Panel, PanelHeader, StatTile } from '@/components/ui';
import type { BannerError } from '@/components/ui';
import { inInr, num, usageText } from '@/lib/format';

type RangeId = AdminUsageOverviewDto['range'];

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

  const [exchange, setExchange] = useState<ExchangeRateDto | null>();

  useEffect(() => {
    let active = true;
    httpClient
      .adminExchangeRate()
      .then((loaded) => active && setExchange(loaded))
      .catch(() => active && setExchange(null));
    return () => {
      active = false;
    };
  }, []);

  // Costs are recorded in USD; hold them back until the rate has loaded so they don't flash in USD.
  const ratePending = exchange === undefined;
  const formatMoney = useMemo(() => inInr(exchange?.rate), [exchange]);

  const chart = useMemo(
    () =>
      (data?.timeseries ?? []).map((point) => ({
        label: new Date(point.bucketStart).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        value: point.estimatedSpend,
        color: 'hsl(var(--primary))',
      })),
    [data],
  );

  const totals = data?.totals;
  const costTile = (amount?: number | null) =>
    loading || ratePending ? '…' : amount == null ? '—' : formatMoney(amount);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Usage Dashboard</h1>
          <p className="mt-1 text-xs text-muted">
            All user accounts · videos created vs published, actual and estimated usage and cost, average cost per video.
          </p>
          {ratePending ? null : (
            <p className="mt-1 text-[11px] text-muted">
              {exchange?.rate
                ? `Amounts in INR at 1 USD = ₹${exchange.rate} (European Central Bank rate of ${exchange.asOf}).`
                : 'The exchange rate is unavailable, so amounts are shown in USD.'}
            </p>
          )}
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
          value={loading ? '…' : `${num(totals?.calls ?? 0)} calls`}
          hint={totals ? `Actual: ${usageText(totals.actualUsage)} · Estimated: ${usageText(totals.estimatedUsage)}` : undefined}
          icon={<BarChart3 className="h-4 w-4" />}
          tone="violet"
        />
        <StatTile
          label="Estimated cost"
          value={costTile(totals?.estimatedCost)}
          hint="Usage × model prices"
          icon={<Wallet className="h-4 w-4" />}
          tone="warning"
        />
        {totals?.actualCost != null ? (
          <StatTile
            label="Actual cost"
            value={costTile(totals.actualCost)}
            hint="Confirmed charges"
            icon={<Wallet className="h-4 w-4" />}
            tone="success"
          />
        ) : null}
      </div>

      {totals && totals.unpricedCalls > 0 ? (
        <p className="text-xs text-muted">
          * {num(totals.unpricedCalls)} calls have no price set, so they are not in the cost. Set prices under Admin
          Settings → AI Provider → Discovered models.
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <StatTile
          label="Average estimated cost per video"
          value={costTile(data?.avgEstimatedCostPerVideo)}
          hint="Estimated cost ÷ videos created in the range"
          icon={<Coins className="h-4 w-4" />}
          tone="primary"
        />
        <StatTile
          label="Average estimated cost per published video"
          value={costTile(data?.avgEstimatedCostPerPublishedVideo)}
          hint="Estimated cost ÷ videos published in the range"
          icon={<Coins className="h-4 w-4" />}
          tone="success"
        />
        {data?.avgActualCostPerVideo != null ? (
          <StatTile
            label="Average actual cost per video"
            value={costTile(data.avgActualCostPerVideo)}
            hint="Confirmed charges ÷ videos created in the range"
            icon={<Coins className="h-4 w-4" />}
            tone="primary"
          />
        ) : null}
        {data?.avgActualCostPerPublishedVideo != null ? (
          <StatTile
            label="Average actual cost per published video"
            value={costTile(data.avgActualCostPerPublishedVideo)}
            hint="Confirmed charges ÷ videos published in the range"
            icon={<Coins className="h-4 w-4" />}
            tone="success"
          />
        ) : null}
      </div>

      <Panel>
        <PanelHeader
          title="Estimated cost over time"
          subtitle={data ? `${new Date(data.from).toLocaleString()} → ${new Date(data.to).toLocaleString()} · per ${data.bucket.toLowerCase()}` : 'Loading…'}
        />
        {chart.length === 0 ? (
          <p className="px-4 py-4 text-xs text-muted">No estimated cost in this range yet.</p>
        ) : (
          <div className="px-4 py-4">
            <VBarChart items={chart} height={170} format={(value) => formatMoney(value)} />
          </div>
        )}
      </Panel>

      <UsageBreakdownTable title="By task" subtitle="Where the AI calls were spent" rows={data?.byTask ?? []} formatCost={formatMoney} />
      <UsageBreakdownTable title="By model" subtitle="Consumption per routed model" rows={data?.byModel ?? []} formatCost={formatMoney} />
      <UsageBreakdownTable title="Usage by provider" subtitle="Calls, usage and cost per AI service" rows={data?.byProvider ?? []} formatCost={formatMoney} />

      <ProviderBillingSection range={range} formatMoney={formatMoney} />
    </div>
  );
}
