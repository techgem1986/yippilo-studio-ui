import { useEffect, useState } from 'react';
import type { AnalyticsOverviewDto } from '@/api/contracts';
import { describeHttpError } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import { Badge, Button, Panel, PanelHeader, StatTile, type Tone } from '@/components/ui';

const AVAILABILITY_TONE: Record<string, Tone> = {
  AVAILABLE: 'success',
  PARTIAL: 'warning',
  UNAVAILABLE: 'neutral',
};

function text(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'number') return value.toLocaleString('en-US');
  return String(value);
}

/**
 * HTTP-mode Analytics screen (T070, FR-SOC-014): provider-supported engagement metrics only.
 * Missing metrics are reported as unavailable/PARTIAL rather than estimated.
 */
export function HttpAnalyticsScreen({ workspaceId }: { workspaceId: string | null }) {
  const [overview, setOverview] = useState<AnalyticsOverviewDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!workspaceId) return;
    let active = true;
    httpClient
      .analyticsOverview()
      .then((result) => {
        if (!active) return;
        setOverview(result);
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

  async function sync() {
    setBusy('sync');
    setError(null);
    setMessage(null);
    try {
      const updated = await httpClient.syncAnalytics();
      setOverview(updated);
      setMessage('Analytics sync completed.');
    } catch (err) {
      setError(describeHttpError(err));
    } finally {
      setBusy(null);
    }
  }

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Analytics</h1>
        <p className="mt-1 text-xs text-muted">
          Provider-supported engagement snapshots · missing metrics are never estimated
        </p>
      </div>
      <Button variant="secondary" size="sm" disabled={busy !== null} onClick={() => void sync()}>
        Sync analytics
      </Button>
    </div>
  );

  if (!workspaceId) {
    return (
      <div className="space-y-5">
        {header}
        <Panel className="p-6 text-xs text-muted">Select a workspace to see its analytics.</Panel>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {header}
      {error ? (
        <div role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
          {error}
        </div>
      ) : null}
      {message ? (
        <div role="status" className="rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-xs text-success">
          {message}
        </div>
      ) : null}

      <Panel className="flex items-center justify-between gap-3 px-4 py-3">
        <span className="text-xs text-muted">
          {loading ? 'Loading engagement snapshots…' : 'Engagement availability'}
        </span>
        <Badge tone={AVAILABILITY_TONE[overview?.metricsAvailability ?? 'UNAVAILABLE'] ?? 'neutral'}>
          {overview?.metricsAvailability ?? 'UNAVAILABLE'}
        </Badge>
      </Panel>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile label="Total views" value={overview?.totalViews ?? 0} hint="Provider-reported" />
        <StatTile
          label="Watch time (minutes)"
          value={overview?.totalWatchTimeMinutes ?? 0}
          hint="Provider-reported or unavailable"
        />
        <StatTile
          label="Publish success rate"
          value={`${Math.round((overview?.publishSuccessRate ?? 0) * 100)}%`}
          hint="Published vs attempted"
        />
      </div>

      <Panel className="overflow-hidden">
        <PanelHeader title="Published posts" subtitle="Latest engagement snapshot per post" />
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Post</th>
                <th>Platform</th>
                <th>Views</th>
                <th>Likes</th>
                <th>Comments</th>
              </tr>
            </thead>
            <tbody>
              {(overview?.publishedPosts ?? []).map((post, index) => (
                <tr key={String(post.id ?? index)}>
                  <td className="font-mono text-[11px] text-muted">
                    {text(post.externalPostId ?? post.id)}
                  </td>
                  <td className="text-[11px]">{text(post.platform)}</td>
                  <td className="text-[11px] text-muted">{text(post.views)}</td>
                  <td className="text-[11px] text-muted">{text(post.likes)}</td>
                  <td className="text-[11px] text-muted">{text(post.comments)}</td>
                </tr>
              ))}
              {overview && overview.publishedPosts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-muted">
                    No published posts with provider metrics yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
