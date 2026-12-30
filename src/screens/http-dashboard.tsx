import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { DashboardSummaryDto } from '@/api/contracts';
import { describeHttpError } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import { Badge, Button, Panel, PanelHeader, StatTile, type Tone } from '@/components/ui';
import { PLATFORM_META } from '@/data/platforms';
import { dtShort } from '@/lib/format';

/** Backend audit codes → creator words (COPY-008). */
const EVENT_LABELS: Record<string, string> = {
  SOCIAL_ACCOUNT_CONNECTED: 'Social account connected',
  SOCIAL_ACCOUNT_DISCONNECTED: 'Social account disconnected',
  SOCIAL_OAUTH_APP_CONFIGURED: 'Social app set up',
  PROVIDER_REGISTERED: 'AI provider added',
  PROVIDER_CREDENTIAL_VALIDATED: 'AI key tested',
  SERIES_CREATED: 'Series created',
  SCRIPT_GENERATED: 'Script written',
  VIDEO_CREATED: 'Video created',
  RENDER_FINISHED: 'Video rendered',
  PUBLISHING_JOB_CREATED: 'Post scheduled',
  PUBLISHING_JOB_PUBLISHED: 'Post published',
};
const eventLabel = (kind: string) => {
  if (EVENT_LABELS[kind]) return EVENT_LABELS[kind];
  const words = kind.toLowerCase().replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

const HEALTH_TONE: Record<string, Tone> = {
  HEALTHY: 'success',
  DEGRADED: 'warning',
  UNHEALTHY: 'danger',
  UNKNOWN: 'neutral',
};

function number(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

/**
 * HTTP-mode Dashboard (T070): persisted workspace KPIs, AI expenditure (estimated vs
 * provider-reported actual), upcoming publishing, provider health and the recent activity feed.
 */
export function HttpDashboardScreen({ workspaceId }: { workspaceId: string | null }) {
  const [summary, setSummary] = useState<DashboardSummaryDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!workspaceId) return;
    setSummary(await httpClient.dashboardSummary());
  }, [workspaceId]);

  useEffect(() => {
    if (!workspaceId) return;
    let active = true;
    httpClient
      .dashboardSummary()
      .then((result) => {
        if (!active) return;
        setSummary(result);
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) setError(describeHttpError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [workspaceId]);

  async function refresh() {
    setError(null);
    try {
      await load();
    } catch (err) {
      setError(describeHttpError(err));
    }
  }

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-xs text-muted">
          Persisted workspace state · AI spend distinguishes estimated from provider-reported actual
          cost
        </p>
      </div>
      <Button variant="secondary" size="sm" onClick={() => void refresh()}>
        Refresh
      </Button>
    </div>
  );

  if (!workspaceId) {
    return (
      <div className="space-y-5">
        {header}
        <Panel className="p-6 text-xs text-muted">Select a workspace to see its dashboard.</Panel>
      </div>
    );
  }

  const expenditure = summary?.aiExpenditure ?? {};

  return (
    <div className="space-y-5">
      {header}
      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger"
        >
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Video projects" value={summary?.totalVideos ?? 0} hint="All projects" />
        <StatTile
          label="In production"
          value={summary?.generatedVideos ?? 0}
          hint="Beyond the draft stage"
        />
        <StatTile
          label="Published posts"
          value={summary?.publishedVideos ?? 0}
          hint="External posts recorded"
        />
        <StatTile
          label="Active automations"
          value={summary?.automationActive ?? 0}
          hint="Enabled and not paused"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel>
          <PanelHeader
            title="AI expenditure"
            subtitle="Recorded provider usage; actual cost appears only when the provider reported it"
            action={
              <Link to="/billing" className="text-[11px] text-primary">
                Usage &amp; billing
              </Link>
            }
          />
          <div className="space-y-2 px-4 py-4 text-xs">
            <div className="flex justify-between">
              <span className="text-muted">Requests</span>
              <span>{number(expenditure.requests)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Estimated cost</span>
              <span>${number(expenditure.estimatedCostUsd).toFixed(4)} (estimated)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Provider-reported cost</span>
              <span>
                {expenditure.actualCostUsd === null || expenditure.actualCostUsd === undefined
                  ? 'not reported'
                  : `$${number(expenditure.actualCostUsd).toFixed(4)} (actual)`}
              </span>
            </div>
          </div>
        </Panel>

        <Panel>
          <PanelHeader
            title="Provider health"
            subtitle="Latest health check per provider"
            action={
              <Link to="/providers" className="text-[11px] text-primary">
                Provider hub
              </Link>
            }
          />
          <div className="divide-y divide-line/70">
            {(summary?.providerHealth ?? []).map((provider) => (
              <div key={provider.id} className="flex items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium">{provider.providerName}</div>
                  <div className="text-[11px] text-muted">{provider.providerCode}</div>
                </div>
                <Badge tone={HEALTH_TONE[provider.health] ?? 'neutral'}>{provider.health}</Badge>
              </div>
            ))}
            {summary && summary.providerHealth.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-muted">No providers configured.</p>
            ) : null}
          </div>
        </Panel>
      </div>


      <Panel className="overflow-hidden">
        <PanelHeader
          title="Upcoming publishing"
          subtitle="Scheduled jobs and jobs waiting for approval"
          action={
            <Link to="/calendar" className="text-[11px] text-primary">
              Publishing calendar
            </Link>
          }
        />
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Destination</th>
                <th>Scheduled</th>
                <th>Status</th>
                <th>Approval</th>
              </tr>
            </thead>
            <tbody>
              {(summary?.upcomingPublishing ?? []).map((job) => (
                <tr key={job.id}>
                  <td className="text-xs">
                    {PLATFORM_META[job.platform].label}
                    {job.title ? ` · ${job.title}` : ''}
                  </td>
                  <td className="text-[11px] text-muted">{dtShort(job.scheduledAt)}</td>
                  <td>
                    <Badge tone={job.status === 'APPROVAL_REQUIRED' ? 'warning' : 'primary'}>
                      {job.status}
                    </Badge>
                  </td>
                  <td className="text-[11px] text-muted">{job.approvalStatus}</td>
                </tr>
              ))}
              {summary && summary.upcomingPublishing.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-xs text-muted">
                    {loading ? 'Loading dashboard…' : 'Nothing scheduled yet.'}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel>
        <PanelHeader title="Recent activity" subtitle="Append-only audit trail for this workspace" />
        <div className="divide-y divide-line/70">
          {(summary?.recentActivity ?? []).map((event) => (
            <div key={event.id} className="flex items-start gap-3 px-4 py-2.5">
              <Badge tone="neutral">{eventLabel(event.kind)}</Badge>
              <span className="min-w-0 flex-1 text-[11px] text-muted">{event.message}</span>
              <span className="text-[10px] text-muted">{dtShort(event.at)}</span>
            </div>
          ))}
          {summary && summary.recentActivity.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-muted">No activity recorded yet.</p>
          ) : null}
        </div>
      </Panel>
    </div>
  );
}

