import { Activity, CalendarDays, CheckCircle2, Clock, Plus, Wallet, Workflow } from 'lucide-react';
import { Link } from 'react-router-dom';
import { HBarList, LineChart } from '@/components/charts';
import { Badge, Panel, PanelHeader, StatTile, StatusDot, buttonClass } from '@/components/ui';
import {
  HEALTH_LABELS,
  PLATFORM_DOT,
  PLATFORM_LABELS,
  PRODUCTION_STATUS_LABELS,
  PRODUCTION_TONE,
  PUBLISHING_STATUS_LABELS,
  PUBLISHING_TONE,
  activityKindLabel,
} from '@/data/labels';
import { dayShort, isSameDay, monthGrid, monthLabel, percentDelta, recentSpend, recentSpendBetween, relative, timeShort, usd } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useApp } from '@/store/app-context';

const DAY_MS = 86_400_000;

export function DashboardScreen() {
  const { db } = useApp();
  const now = new Date();
  const nowMs = now.getTime();

  const upcoming7 = db.publishingJobs.filter((j) => {
    const at = new Date(j.scheduledAt).getTime();
    return j.status !== 'CANCELLED' && at >= nowMs && at < nowMs + 7 * DAY_MS;
  });
  const previous7 = db.publishingJobs.filter((j) => {
    const at = new Date(j.scheduledAt).getTime();
    return j.status !== 'CANCELLED' && at >= nowMs - 7 * DAY_MS && at < nowMs;
  });
  const queue = db.publishingJobs.filter((j) => ['APPROVAL_REQUIRED', 'SCHEDULED', 'PUBLISHING'].includes(j.status)).length;
  const awaiting = db.publishingJobs.filter((j) => j.approvalStatus === 'PENDING').length;
  const spend30 = recentSpend(db.transactions, 30);
  const spendPrev30 = recentSpendBetween(db.transactions, 60, 30);
  const activeRuns = db.automationRuns.filter((r) => r.outcome === 'SUCCEEDED').length;
  const activeProviders = db.providers.filter((p) => p.enabled).length;
  const platformCount = new Set(upcoming7.map((j) => j.platform)).size;
  const isFirstRun = db.videos.length === 0 && db.series.length === 0;

  const scheduledDelta = percentDelta(upcoming7.length, previous7.length);
  const spendDelta = percentDelta(spend30, spendPrev30);
  const performanceDelta = (() => {
    const points = db.analytics.videoPerformance;
    if (points.length < 2) return undefined;
    return percentDelta(Number(points[points.length - 1].renders ?? 0), Number(points[0].renders ?? 0));
  })();

  const steps = [
    {
      key: 'provider',
      label: 'Connect an AI provider',
      detail: activeProviders > 0 ? `${activeProviders} connected` : 'Choose the AI that writes scripts and makes images.',
      done: activeProviders > 0,
      to: '/providers',
      cta: 'Connect an AI provider',
    },
    {
      key: 'series',
      label: 'Create a series',
      detail: db.series.length > 0 ? `${db.series.length} ready` : 'A series sets the niche, visual style and schedule.',
      done: db.series.length > 0,
      to: '/series',
      cta: 'Create your first series',
    },
    {
      key: 'script',
      label: 'Write your first script',
      detail: db.scripts.length > 0 ? `${db.scripts.length} in your studio` : 'Generate topics and a script for your first video.',
      done: db.scripts.length > 0,
      to: '/scripts',
      cta: 'Write your first script',
    },
  ];
  const nextStep = steps.find((s) => !s.done) ?? steps[steps.length - 1];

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
          <h1 className="text-xl font-semibold tracking-tight">Dashboard</h1>
          <h2 className="mt-1 text-base font-medium">
            {isFirstRun ? `Welcome, ${db.user.displayName} — let’s make your first video` : `Welcome back, ${db.user.displayName} 👋`}
          </h2>
          <p className="mt-1 text-xs text-muted">
            {isFirstRun
              ? 'Your studio is empty and ready. Three short steps and you can preview your first Short or Reel.'
              : `${db.videos.length} video projects · ${db.series.length} series · ${activeProviders} providers enabled · ${awaiting} approvals waiting`}
          </p>
        </div>
        {isFirstRun ? null : (
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/scripts" className={buttonClass('secondary', 'sm')}>
              <Plus className="h-3.5 w-3.5" /> Generate content
            </Link>
            <Link to="/calendar" className={buttonClass('primary', 'sm')}>
              <CalendarDays className="h-3.5 w-3.5" /> Publishing calendar
            </Link>
          </div>
        )}
      </div>

      {isFirstRun ? (
        <>
          <Panel>
            <div className="border-b border-line px-4 py-3">
              <h2 className="text-sm font-semibold">Start here</h2>
              <p className="mt-0.5 text-xs text-muted">Three steps and your first Short or Reel is on its way.</p>
            </div>
            <ol className="space-y-2 px-4 py-4">
              {steps.map((step, index) => (
                <li key={step.key} className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-panel2 px-3 py-2.5">
                  <span
                    className={cn(
                      'grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[11px] font-semibold',
                      step.done ? 'border-success/50 bg-success/15 text-success' : 'border-line text-muted',
                    )}
                  >
                    {step.done ? <CheckCircle2 className="h-3.5 w-3.5" aria-label="Done" /> : index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold">{step.label}</div>
                    <div className="mt-0.5 text-[11px] text-muted">{step.detail}</div>
                  </div>
                  {step.key === nextStep.key && !step.done ? (
                    <Link to={step.to} className={buttonClass('primary', 'sm')}>
                      {step.cta}
                    </Link>
                  ) : (
                    <Link to={step.to} className={buttonClass('ghost', 'sm')}>
                      {step.done ? 'Open' : 'Go'}
                    </Link>
                  )}
                </li>
              ))}
            </ol>
          </Panel>

          <Panel>
            <PanelHeader title="Video queue" subtitle="Your videos will appear here." />
            <div className="px-4 py-10 text-center text-xs text-muted">
              <p>No videos yet — connect an AI provider and create a series, then your first script becomes a video.</p>
              <div className="mt-3">
                <Link to="/providers" className={buttonClass('secondary', 'sm')}>
                  Connect an AI provider
                </Link>
              </div>
            </div>
          </Panel>
        </>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile
              label="Scheduled videos"
              value={upcoming7.length}
              delta={scheduledDelta}
              deltaLabel="vs previous 7 days"
              icon={<CalendarDays className="h-4 w-4" />}
              tone="primary"
              hint={platformCount > 0 ? `Next 7 days across ${platformCount} ${platformCount === 1 ? 'platform' : 'platforms'}` : 'Nothing scheduled in the next 7 days'}
            />
            <StatTile
              label="In publishing queue"
              value={queue}
              icon={<Clock className="h-4 w-4" />}
              tone="warning"
              hint={awaiting > 0 ? `${awaiting} ${awaiting === 1 ? 'post needs' : 'posts need'} your approval` : 'Nothing waiting for you'}
            />
            <StatTile
              label="AI spend · 30 days"
              value={usd(spend30)}
              delta={spendDelta}
              deltaLabel="vs previous 30 days"
              icon={<Wallet className="h-4 w-4" />}
              tone="violet"
              hint={`Included credits ${usd(db.managedBalanceUsd)}`}
            />
            <StatTile
              label="Automation runs"
              value={activeRuns}
              icon={<Workflow className="h-4 w-4" />}
              tone="success"
              hint={`${db.series.filter((s) => s.automationEnabled).length} series automated`}
            />
          </div>

          <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
            <div className="min-w-0 space-y-5">
          <Panel>
            <PanelHeader
              title="Video queue"
              subtitle="Open any project in the editor"
              action={
                <Link to="/videos" className={buttonClass('ghost', 'sm')}>
                  View all
                </Link>
              }
            />
            <div className="divide-y divide-line/70">
              {videoQueue.map(({ video, nextJob }) => (
                <Link
                  key={video.id}
                  to={`/editor?video=${video.id}`}
                  className="flex flex-wrap items-center gap-3 px-4 py-3 transition hover:bg-panel2/60 sm:flex-nowrap"
                >
                  <div className="h-12 w-16 shrink-0 rounded-lg border border-line" style={{ background: video.accent }} />
                  <div className="min-w-0 flex-1 basis-[min(100%,180px)]">
                    <div className="truncate text-sm font-medium" title={video.title}>
                      {video.title}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                      <span>{db.series.find((s) => s.id === video.seriesId)?.name ?? 'Standalone'}</span>
                      <span>·</span>
                      <span>{video.scenes.length} scenes</span>
                      <span>·</span>
                      <span>{video.aspectRatio}</span>
                    </div>
                  </div>
                  <div className="hidden shrink-0 text-right sm:block">
                    {nextJob ? (
                      <>
                        <div className="flex items-center justify-end gap-1.5 text-[11px] text-muted">
                          <span className={cn('h-2 w-2 rounded-full', PLATFORM_DOT[nextJob.platform])} />
                          {PLATFORM_LABELS[nextJob.platform]}
                        </div>
                        <div className="text-[11px] text-muted">
                          {dayShort(nextJob.scheduledAt)} · {timeShort(nextJob.scheduledAt)}
                        </div>
                      </>
                    ) : (
                      <div className="text-[11px] text-muted">No schedule</div>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:flex-col sm:items-end">
                    <Badge tone={PRODUCTION_TONE[video.productionStatus]}>{PRODUCTION_STATUS_LABELS[video.productionStatus]}</Badge>
                    {nextJob ? <Badge tone={PUBLISHING_TONE[nextJob.status]}>{PUBLISHING_STATUS_LABELS[nextJob.status]}</Badge> : null}
                  </div>
                </Link>
              ))}
            </div>
          </Panel>

          <div className="grid gap-5 lg:grid-cols-2">
            <Panel>
              <PanelHeader
                title="Video performance"
                subtitle="Renders vs publishes · last 8 days"
                action={performanceDelta ? <Badge tone="success">{performanceDelta} vs first day</Badge> : undefined}
              />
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
                  <span className="text-muted">Your own AI keys</span>
                  <span className="font-medium">{usd(Math.abs(db.transactions.filter((t) => t.ledger === 'BYOK').reduce((s, t) => s + t.amount, 0)))}</span>
                </div>
              </div>
            </Panel>
          </div>
        </div>

        <div className="min-w-0 space-y-5">
          <Panel>
            <PanelHeader
              title={monthLabel(now)}
              subtitle="Publishing calendar"
              action={
                <Link to="/calendar" className="inline-flex min-h-6 items-center text-[11px] text-primary">
                  Open
                </Link>
              }
            />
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
            <PanelHeader
              title="Provider health"
              subtitle="How your AI services are responding"
              action={
                <Link to="/providers" className="inline-flex min-h-6 items-center text-[11px] text-primary">
                  Manage
                </Link>
              }
            />
            <div className="divide-y divide-line/70">
              {db.providers.slice(0, 6).map((p) => (
                <div key={p.id} className="flex items-center gap-3 px-4 py-2.5">
                  <StatusDot
                    tone={p.health === 'HEALTHY' ? 'success' : p.health === 'DEGRADED' ? 'warning' : p.health === 'DOWN' ? 'danger' : 'neutral'}
                    pulse={p.health === 'HEALTHY'}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium" title={p.providerName}>
                      {p.providerName}
                    </div>
                    <div className="truncate text-[10px] text-muted">{p.supportedCapabilities.join(' · ') || 'no capabilities'}</div>
                  </div>
                  <div className="shrink-0 text-[11px] text-muted">
                    {HEALTH_LABELS[p.health]}
                    {p.healthLatencyMs ? ` · ${p.healthLatencyMs} ms` : ''}
                  </div>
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
                      {activityKindLabel(ev.kind)} · {relative(ev.at)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>

          </div>
        </>
      )}
    </div>
  );
}
