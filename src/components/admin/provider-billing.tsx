import { ExternalLink } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { ProviderBillingDto } from '@/api/contracts';
import { toErrorBanner } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import { Badge, Button, ErrorBanner, Panel, PanelHeader } from '@/components/ui';
import type { BannerError } from '@/components/ui';
import { compact } from '@/lib/format';

const STATUS = {
  AVAILABLE: { label: 'Reported', tone: 'success' },
  NOT_CONFIGURED: { label: 'Not configured', tone: 'neutral' },
  PERMISSION_REQUIRED: { label: 'Permission needed', tone: 'warning' },
  UNAVAILABLE: { label: 'Unavailable', tone: 'danger' },
} as const;

/** Billing and usage as reported by each provider, separate from the app's own estimates. */
export function ProviderBillingSection({
  range,
  formatMoney,
}: {
  range: string;
  formatMoney: (amount: number, currency?: string | null) => string;
}) {
  const [reports, setReports] = useState<ProviderBillingDto[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | BannerError | null>(null);

  const load = useCallback(
    async (refresh: boolean) => {
      setLoading(true);
      setError(null);
      try {
        setReports(await httpClient.adminProviderBilling({ range, refresh }));
      } catch (err) {
        setError(toErrorBanner(err));
      } finally {
        setLoading(false);
      }
    },
    [range],
  );

  useEffect(() => {
    // Deferred so the effect body itself never calls setState synchronously.
    void Promise.resolve().then(() => load(false));
  }, [load]);

  return (
    <Panel>
      <PanelHeader
        title="Provider billing"
        subtitle="Figures reported by each provider, refreshed every 15 minutes. Daily figures are in UTC."
        action={
          <Button size="sm" variant="ghost" disabled={loading} onClick={() => void load(true)}>
            {loading ? 'Loading…' : 'Refresh billing'}
          </Button>
        }
      />
      <div className="space-y-3 px-4 py-4 text-xs">
        {error ? <ErrorBanner error={error} /> : null}
        {!error && reports?.length === 0 ? <p className="text-muted">No AI providers have a usable API key. Add one under AI Providers.</p> : null}
        <div className="grid gap-3 lg:grid-cols-2">
          {reports?.map(({ providerId, providerName, consoleUrl, fetchedAt, report }) => (
            <section key={providerId} aria-label={providerName} className="rounded-lg border border-line bg-panel2 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">{providerName}</h3>
                <Badge tone={STATUS[report.status].tone}>{STATUS[report.status].label}</Badge>
              </div>
              {report.totalCost != null ? (
                <p className="mt-2 text-lg font-semibold">{formatMoney(report.totalCost, report.currency)}</p>
              ) : null}
              {report.metrics.length ? (
                <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
                  {report.metrics.map((metric) => (
                    <div key={metric.label}>
                      <dt className="text-[11px] text-muted">{metric.label}</dt>
                      <dd className="font-medium">
                        {[metric.value, metric.amount == null ? null : formatMoney(metric.amount, metric.currency)]
                          .filter(Boolean)
                          .join(' · ')}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : null}
              {report.message ? <p className="mt-2 text-muted">{report.message}</p> : null}
              {report.daily.length ? (
                <details className="mt-2">
                  <summary className="cursor-pointer">Daily usage ({report.daily.length} days)</summary>
                  <div className="mt-1 max-h-48 overflow-auto">
                    <table className="table-base">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Cost</th>
                          <th>Quantity</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.daily.map((day) => (
                          <tr key={day.date}>
                            <td>{day.date}</td>
                            <td>{day.cost == null ? '—' : formatMoney(day.cost, report.currency)}</td>
                            <td>{day.quantity == null ? '—' : `${compact(day.quantity)} ${day.unit ?? ''}`}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              ) : null}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
                <span>As of {new Date(fetchedAt).toLocaleTimeString()}</span>
                <a href={consoleUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">
                  Billing console <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </section>
          ))}
        </div>
      </div>
    </Panel>
  );
}
