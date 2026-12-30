import api from '@/api/client';
import { Badge, Panel, PanelHeader, Progress, Switch, type Tone } from '@/components/ui';
import { APPROVAL_MODE_LABELS, JOB_STATUS_LABELS } from '@/data/labels';
import type { ApprovalMode, JobType } from '@/data/types';
import { dtShort, relative, usd } from '@/lib/format';
import { useApp } from '@/store/app-context';

const JOB_TONE: Record<string, Tone> = { QUEUED: 'neutral', RUNNING: 'primary', SUCCEEDED: 'success', FAILED: 'danger' };
const RUN_TONE: Record<string, Tone> = { RUNNING: 'primary', SUCCEEDED: 'success', FAILED: 'danger' };
const RUN_LABEL: Record<string, string> = { RUNNING: 'Running', SUCCEEDED: 'Done', FAILED: 'Failed' };

const JOB_TYPE_LABELS: Record<JobType, string> = {
  TOPIC_GENERATION: 'topic ideas',
  SCRIPT_GENERATION: 'scripts',
  IMAGE_GENERATION: 'images',
  VIDEO_CLIP_GENERATION: 'video clips',
  VOICE_GENERATION: 'voice-overs',
  SUBTITLE_GENERATION: 'subtitles',
  VIDEO_RENDER: 'videos being rendered',
  PUBLISHING: 'posts going out',
  ANALYTICS_SYNC: 'stats updates',
  USAGE_RECONCILIATION: 'spend checks',
};

const QUEUE_LABELS: Record<string, string> = {
  'topic-generation': 'Topic ideas',
  'script-generation': 'Scripts',
  'image-generation': 'Images',
  'video-generation': 'Video clips',
  'video-rendering': 'Rendering',
  'audio-generation': 'Voice and music',
  'publishing-youtube': 'YouTube uploads',
  'publishing-instagram': 'Instagram uploads',
  'publishing-facebook': 'Facebook uploads',
  'analytics-sync': 'Stats',
  'usage-reconciliation': 'Spend checks',
};

/** Strips tooling names out of stored job messages so they read like progress (COPY-003). */
function creatorMessage(message: string): string {
  const first = message.split('·')[0].trim();
  return first.replace(/^Encoding\b/i, 'Making').replace(/\bffmpeg\b[^,;]*/gi, '').trim();
}

function humaniseApprovalTokens(text: string): string {
  return text.replace(/\(([A-Z_]+)\)/g, (whole, token: string) =>
    token in APPROVAL_MODE_LABELS ? `(${APPROVAL_MODE_LABELS[token as ApprovalMode]})` : whole,
  );
}

export function AutomationScreen() {
  const { db, act, busy } = useApp();
  const activeJobs = db.jobs.filter((job) => job.status === 'QUEUED' || job.status === 'RUNNING');
  const inProgress = Object.entries(
    activeJobs.reduce<Record<string, number>>((acc, job) => {
      acc[job.jobType] = (acc[job.jobType] ?? 0) + 1;
      return acc;
    }, {}),
  ).map(([type, count]) => `${count} ${JOB_TYPE_LABELS[type as JobType] ?? 'jobs'}`);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Automation</h1>
        <p className="mt-1 text-xs text-muted">
          Choose which series make videos automatically — and see what ran, what is waiting and what needs you.
        </p>
      </div>

      <Panel>
        <PanelHeader title="Series automation" subtitle="Pause or resume at any time — running work finishes, no new work is scheduled" />
        <div className="divide-y divide-line/70">
          {db.series.map((s) => {
            const produced = db.videos.filter((v) => v.seriesId === s.id).length;
            return (
              <div key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{s.name}</div>
                  <div className="mt-0.5 text-[11px] text-muted">
                    {s.schedule.frequency === 'DAILY' ? 'Daily' : s.schedule.daysOfWeek.join(', ')} · {s.schedule.timeOfDay} ·{' '}
                    {APPROVAL_MODE_LABELS[s.approvalMode]}
                  </div>
                </div>
                <div className="text-right text-[11px] text-muted">
                  <div>
                    {usd(s.budget.dailyLimit, 0)}/day · {usd(s.budget.monthlyLimit, 0)}/mo
                  </div>
                  <div>
                    {produced} {produced === 1 ? 'video' : 'videos'} produced
                  </div>
                </div>
                <Badge tone={s.automationEnabled ? 'success' : 'neutral'}>{s.automationEnabled ? 'On' : 'Paused'}</Badge>
                <Switch checked={s.automationEnabled} onChange={() => act('toggle-automation', () => api.series.toggleAutomation(s.id))} label={`Toggle ${s.name}`} />
              </div>
            );
          })}
        </div>
      </Panel>

      <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
        <Panel className="min-w-0 overflow-hidden">
          <PanelHeader title="In progress" subtitle={inProgress.length > 0 ? inProgress.join(' · ') : 'Nothing is running right now'} />
          <div className="px-4 py-4 text-xs text-muted">
            {inProgress.length === 0 ? <p>When a series runs, what it is making shows up here.</p> : <p>{inProgress.join(' · ')}.</p>}
            <details className="mt-3 rounded-lg border border-line bg-panel2 px-3 py-2">
              <summary className="cursor-pointer select-none text-[11px] font-medium text-fg">Technical details</summary>
              <div className="mt-2 overflow-x-auto">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th>Work</th>
                      <th className="text-right">Waiting</th>
                      <th className="text-right">Workers</th>
                      <th className="text-right">At once</th>
                    </tr>
                  </thead>
                  <tbody>
                    {db.queues.map((q) => (
                      <tr key={q.name}>
                        <td className="text-[11px]">{QUEUE_LABELS[q.name] ?? 'Work'}</td>
                        <td className="text-right">{q.pending > 0 ? <Badge tone="warning">{q.pending}</Badge> : <span className="text-muted">0</span>}</td>
                        <td className="text-right">{q.consumers}</td>
                        <td className="text-right">{q.concurrency}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </div>
        </Panel>

        <div className="min-w-0 space-y-5">
          <Panel>
            <PanelHeader title="What’s running" subtitle="Live progress of recent work" action={busy ? <Badge tone="primary">{busy}</Badge> : undefined} />
            <div className="space-y-2.5 px-4 py-3">
              {db.jobs.slice(0, 5).map((job) => (
                <div key={job.id} className="rounded-lg border border-line bg-panel2 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium">{QUEUE_LABELS[job.queue] ?? 'Work'}</span>
                    <Badge tone={JOB_TONE[job.status]}>{JOB_STATUS_LABELS[job.status]}</Badge>
                  </div>
                  <div className="mt-1 text-[11px]">{creatorMessage(job.message)}</div>
                  <Progress value={job.progress} className="mt-2" tone={job.status === 'FAILED' ? 'danger' : 'primary'} />
                  <div className="mt-1 flex items-center justify-between text-[10px] text-muted">
                    <span>{job.progress}%</span>
                    <span>{relative(job.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Automation runs" subtitle="What automation did for each series" />
            <div className="space-y-2.5 px-4 py-3">
              {db.automationRuns.map((run) => (
                <div key={run.id} className="rounded-lg border border-line bg-panel2 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium">{db.series.find((s) => s.id === run.seriesId)?.name ?? 'Series'}</span>
                    <Badge tone={RUN_TONE[run.outcome] ?? 'neutral'}>{RUN_LABEL[run.outcome] ?? run.outcome}</Badge>
                  </div>
                  <div className="mt-1 text-[11px] text-muted">{run.trigger}</div>
                  <div className="mt-1 text-[11px]">{humaniseApprovalTokens(run.note)}</div>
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
