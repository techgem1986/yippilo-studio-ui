import api from '@/api/client';
import { Badge, Panel, PanelHeader, Progress, Switch, type Tone } from '@/components/ui';
import type { JobStatus } from '@/data/types';
import { dtShort, relative, usd } from '@/lib/format';
import { useApp } from '@/store/app-context';

const JOB_TONE: Record<JobStatus, Tone> = { QUEUED: 'neutral', RUNNING: 'primary', SUCCEEDED: 'success', FAILED: 'danger' };
const RUN_TONE: Record<string, Tone> = { RUNNING: 'primary', SUCCEEDED: 'success', FAILED: 'danger' };

export function AutomationScreen() {
  const { db, act, busy } = useApp();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Automation engine</h1>
        <p className="mt-1 text-xs text-muted">Per-series automation config (§11.1) · 12 RabbitMQ queues (§11.4) · retries are idempotent and never blind (§11.5)</p>
      </div>

      <Panel>
        <PanelHeader title="Series automation" subtitle="Pause or resume at any time — running jobs finish, no new work is scheduled" />
        <div className="divide-y divide-line/70">
          {db.series.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{s.name}</div>
                <div className="mt-0.5 text-[11px] text-muted">
                  {s.schedule.frequency === 'DAILY' ? 'Daily' : s.schedule.daysOfWeek.join(', ')} · {s.schedule.timeOfDay} · {s.approvalMode.replace(/_/g, ' ')}
                </div>
              </div>
              <div className="text-right text-[11px] text-muted">
                <div>
                  {usd(s.budget.dailyLimit, 0)}/day · {usd(s.budget.monthlyLimit, 0)}/mo
                </div>
                <div>{db.videos.filter((v) => v.seriesId === s.id).length} videos produced</div>
              </div>
              <Badge tone={s.automationEnabled ? 'success' : 'neutral'}>{s.automationEnabled ? 'RUNNING' : 'PAUSED'}</Badge>
              <Switch checked={s.automationEnabled} onChange={() => act('toggle-automation', () => api.series.toggleAutomation(s.id))} label={`Toggle ${s.name}`} />
            </div>
          ))}
        </div>
      </Panel>

      <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
        <Panel className="overflow-hidden">
          <PanelHeader title="Queue depth" subtitle="topic → script → image → video → audio → subtitle → render → publish" />
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Queue</th>
                  <th className="text-right">Pending</th>
                  <th className="text-right">Consumers</th>
                  <th className="text-right">Concurrency</th>
                </tr>
              </thead>
              <tbody>
                {db.queues.map((q) => (
                  <tr key={q.name}>
                    <td className="font-mono text-[11px]">{q.name}</td>
                    <td className="text-right">{q.pending > 0 ? <Badge tone="warning">{q.pending}</Badge> : <span className="text-muted">0</span>}</td>
                    <td className="text-right">{q.consumers}</td>
                    <td className="text-right">{q.concurrency}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <div className="space-y-5">
          <Panel>
            <PanelHeader title="Recent jobs" subtitle="GET /api/v1/jobs" action={busy ? <Badge tone="primary">{busy}</Badge> : undefined} />
            <div className="space-y-2.5 px-4 py-3">
              {db.jobs.slice(0, 5).map((job) => (
                <div key={job.id} className="rounded-lg border border-line bg-panel2 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] text-muted">{job.id}</span>
                    <Badge tone={JOB_TONE[job.status]}>{job.status}</Badge>
                  </div>
                  <div className="mt-1 text-[11px]">{job.message}</div>
                  <Progress value={job.progress} className="mt-2" tone={job.status === 'FAILED' ? 'danger' : 'primary'} />
                  <div className="mt-1 flex items-center justify-between text-[10px] text-muted">
                    <span>{job.queue}</span>
                    <span>{relative(job.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Automation runs" subtitle="Scheduler history per series" />
            <div className="space-y-2.5 px-4 py-3">
              {db.automationRuns.map((run) => (
                <div key={run.id} className="rounded-lg border border-line bg-panel2 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium">{db.series.find((s) => s.id === run.seriesId)?.name ?? run.seriesId}</span>
                    <Badge tone={RUN_TONE[run.outcome] ?? 'neutral'}>{run.outcome}</Badge>
                  </div>
                  <div className="mt-1 text-[11px] text-muted">{run.trigger}</div>
                  <div className="mt-1 text-[11px]">{run.note}</div>
                  <div className="mt-1 text-[10px] text-muted">{dtShort(run.startedAt)}</div>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
