import { Activity, CalendarDays, Clock, Plus, Wallet, Workflow } from 'lucide-react';
import { Link } from 'react-router-dom';
import { HBarList, LineChart } from '@/components/charts';
import { Badge, Button, Panel, PanelHeader, StatTile, StatusDot, type Tone } from '@/components/ui';
import { PUBLISHING_TONE, PLATFORM_DOT } from '@/data/labels';
import type { ProductionStatus } from '@/data/types';
import { dayShort, isSameDay, monthGrid, monthLabel, recentSpend, relative, timeShort, usd } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useApp } from '@/store/app-context';

const PROD_TONE: Record<ProductionStatus, Tone> = {
  DRAFT: 'neutral',
  GENERATING: 'primary',
  RENDER_QUEUED: 'primary',
  RENDERING: 'primary',
  READY: 'success',
  FAILED: 'danger',
};

export function DashboardScreen() {
  const { db } = useApp();

  const scheduled = db.publishingJobs.filter((j) => j.status === 'SCHEDULED').length;
  const queue = db.publishingJobs.filter((j) => ['APPROVAL_REQUIRED', 'SCHEDULED', 'PUBLISHING'].includes(j.status)).length;
  const awaiting = db.publishingJobs.filter((j) => j.approvalStatus === 'PENDING').length;
  const spend30 = recentSpend(db.transactions, 30);
  const activeRuns = db.automationRuns.filter((r) => r.outcome === 'SUCCEEDED').length;

  const now = new Date();
  const grid = monthGrid(now.getFullYear(), now.getMonth());
  const jobsByDay = (d: Date) => db.publishingJobs.filter((j) => isSameDay(new Date(j.scheduledAt), d) && j.status !== 'CANCELLED');

  const videoQueue = [...db.videos]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 5)
    .map((video) => {
      const nextJob = db.publishingJobs
        .filter((j) => j.videoProjectId === video.id && ['SCHEDULED', 'APPROVAL_REQUIRED', 'PUBLISHING'].includes(j.status))
        .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())[0];
      return { video, nextJob };
    });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Welcome back, {db.user.displayName} 👋</h1>
          <p className="mt-1 text-xs text-muted">
            {db.videos.length} video projects · {db.series.length} series · {db.providers.filter((p) => p.enabled).length} providers enabled · {awaiting} approvals waiting
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/scripts">
            <Button variant="secondary" size="sm">
              <Plus className="h-3.5 w-3.5" /> Generate content
            </Button>
          </Link>
          <Link to="/calendar">
            <Button variant="primary" size="sm">
              <CalendarDays className="h-3.5 w-3.5" /> Publishing calendar
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Scheduled videos" value={scheduled} delta="+12%" icon={<CalendarDays className="h-4 w-4" />} tone="primary" hint="Next 7 days across 3 platforms" />
        <StatTile label="In publishing queue" value={queue} icon={<Clock className="h-4 w-4" />} tone="warning" hint={`${awaiting} need approval before upload`} />
        <StatTile label="AI spend · 30 days" value={usd(spend30)} delta="+8%" icon={<Wallet className="h-4 w-4" />} tone="violet" hint={`Managed balance ${usd(db.managedBalanceUsd)}`} />
        <StatTile label="Automation runs" value={activeRuns} icon={<Workflow className="h-4 w-4" />} tone="success" hint={`${db.series.filter((s) => s.automationEnabled).length} series automated`} />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <div className="space-y-5">
          <Panel>
            <PanelHeader
              title="Video queue"
              subtitle="Scene manifest is the source of truth — open any project in the editor"
              action={
                <Link to="/videos">
                  <Button variant="ghost" size="sm">
                    View all
                  </Button>
                </Link>
              }
            />
            <div className="divide-y divide-line/70">
              {videoQueue.map(({ video, nextJob }) => (
                <Link key={video.id} to={`/editor?video=${video.id}`} className="flex items-center gap-3 px-4 py-3 transition hover:bg-panel2/60">
                  <div className="h-12 w-16 shrink-0 rounded-lg border border-line" style={{ background: video.accent }} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{video.title}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                      <span>{db.series.find((s) => s.id === video.seriesId)?.name ?? 'Standalone'}</span>
                      <span>·</span>
                      <span>{video.scenes.length} scenes</span>
                      <span>·</span>
                      <span>{video.aspectRatio}</span>
                    </div>
                  </div>
                  <div className="hidden text-right sm:block">
                    {nextJob ? (
                      <>
                        <div className="flex items-center justify-end gap-1.5 text-[11px] text-muted">
                          <span className={cn('h-2 w-2 rounded-full', PLATFORM_DOT[nextJob.platform])} />
                          {nextJob.platform}
                        </div>
                        <div className="text-[11px] text-muted">
                          {dayShort(nextJob.scheduledAt)} · {timeShort(nextJob.scheduledAt)}
                        </div>
                      </>
                    ) : (
                      <div className="text-[11px] text-muted">No schedule</div>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <Badge tone={PROD_TONE[video.productionStatus]}>{video.productionStatus}</Badge>
                    {nextJob ? <Badge tone={PUBLISHING_TONE[nextJob.status]}>{nextJob.status.replace('_', ' ')}</Badge> : null}
                  </div>
                </Link>
              ))}
            </div>
          </Panel>

          <div className="grid gap-5 lg:grid-cols-2">
            <Panel>
              <PanelHeader title="Video performance" subtitle="Renders vs publishes · last 8 days" action={<Badge tone="success">+18%</Badge>} />
              <div className="px-3 pb-3 pt-2">
                <LineChart
                  data={db.analytics.videoPerformance}
                  series={[
                    { key: 'renders', label: 'Renders', color: 'hsl(var(--primary))' },
                    { key: 'publishes', label: 'Publishes', color: 'hsl(var(--violet))' },
                  ]}
                />
                <div className="mt-1 flex items-center gap-4 px-2 text-[11px] text-muted">
                  <span className="flex items-center gap-1.5">
                    <StatusDot tone="primary" /> Renders
                  </span>
                  <span className="flex items-center gap-1.5">
                    <StatusDot tone="violet" /> Publishes
                  </span>
                </div>
              </div>
            </Panel>

            <Panel>
              <PanelHeader title="AI expenditure" subtitle="Estimated spend by provider" action={<Badge tone="warning">Estimated</Badge>} />
              <div className="px-4 py-4">
                <HBarList items={db.analytics.expenditureByProvider.map((e) => ({ label: e.providerName, value: e.amountUsd }))} format={(v) => usd(v)} />
                <div className="mt-4 flex items-center justify-between rounded-lg border border-line bg-panel2 px-3 py-2 text-[11px]">
                  <span className="text-muted">BYOK ledger</span>
                  <span className="font-medium">{usd(Math.abs(db.transactions.filter((t) => t.ledger === 'BYOK').reduce((s, t) => s + t.amount, 0)))}</span>
                </div>
              </div>
            </Panel>
          </div>
        </div>

        <div className="space-y-5">
          <Panel>
            <PanelHeader title={monthLabel(now)} subtitle="Publishing calendar" action={<Link to="/calendar" className="text-[11px] text-primary">Open</Link>} />
            <div className="px-4 py-3">
              <div className="grid grid-cols-7 gap-1 text-center text-[10px] uppercase tracking-wide text-muted">
                {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => (
                  <div key={d} className="py-1">
                    {d}
                  </div>
                ))}
              </div>
              <div className="mt-1 grid grid-cols-7 gap-1">
                {grid.slice(0, 35).map((d) => {
                  const inMonth = d.getMonth() === now.getMonth();
                  const jobs = jobsByDay(d);
                  const today = isSameDay(d, now);
                  return (
                    <div
                      key={d.toISOString()}
                      className={cn(
                        'flex h-9 flex-col items-center justify-center rounded-lg border text-[11px]',
                        today ? 'border-primary/60 bg-primary/15 text-primary' : 'border-transparent',
                        inMonth ? 'text-fg' : 'text-muted/45',
                      )}
                    >
                      <span>{d.getDate()}</span>
                      <span className="mt-0.5 flex gap-0.5">
                        {jobs.slice(0, 3).map((j) => (
                          <span key={j.id} className={cn('h-1 w-1 rounded-full', PLATFORM_DOT[j.platform])} />
                        ))}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-muted">
                <span>{db.publishingJobs.filter((j) => j.status === 'PUBLISHED').length} published</span>
                <span>{awaiting} awaiting approval</span>
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Provider health" subtitle="FR-AI-014" action={<Link to="/providers" className="text-[11px] text-primary">Manage</Link>} />
            <div className="divide-y divide-line/70">
              {db.providers.slice(0, 6).map((p) => (
                <div key={p.id} className="flex items-center gap-3 px-4 py-2.5">
                  <StatusDot
                    tone={p.health === 'HEALTHY' ? 'success' : p.health === 'DEGRADED' ? 'warning' : p.health === 'DOWN' ? 'danger' : 'neutral'}
                    pulse={p.health === 'HEALTHY'}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium">{p.providerName}</div>
                    <div className="truncate text-[10px] text-muted">{p.supportedCapabilities.join(' · ') || 'no capabilities'}</div>
                  </div>
                  <div className="text-[11px] text-muted">{p.healthLatencyMs ? `${p.healthLatencyMs} ms` : '—'}</div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Recent activity" subtitle="Audit trail" action={<Activity className="h-4 w-4 text-muted" />} />
            <div className="space-y-3 px-4 py-3.5">
              {db.activity.slice(0, 6).map((ev) => (
                <div key={ev.id} className="flex gap-3">
                  <div className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] leading-relaxed">{ev.message}</div>
                    <div className="text-[10px] text-muted">
                      {ev.kind} · {relative(ev.at)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>

      </div>
    </div>
  );
}
