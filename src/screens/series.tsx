import { CalendarClock, Layers, Plus, Workflow } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '@/api/client';
import { SeriesWizard } from '@/components/series/series-wizard';
import { Badge, Button, Drawer, Panel, Progress, Select, Switch, buttonClass, type Tone } from '@/components/ui';
import { APPROVAL_MODE_LABELS, PRODUCTION_STATUS_LABELS, PRODUCTION_TONE } from '@/data/labels';
import type { ApprovalMode, Series } from '@/data/types';
import { DAY_NAMES } from '@/data/labels';
import { dayShort, timeShort, usd } from '@/lib/format';
import { useApp } from '@/store/app-context';

const APPROVAL_TONE: Record<ApprovalMode, Tone> = {
  FULLY_CONTROLLED: 'neutral',
  AI_WITH_REVIEW: 'primary',
  REVIEW_BEFORE_PUBLISH: 'violet',
  FULLY_AUTOMATED: 'success',
};

const RUN_TONE: Record<string, Tone> = { RUNNING: 'primary', SUCCEEDED: 'success', FAILED: 'danger' };
const RUN_LABEL: Record<string, string> = { RUNNING: 'Running', SUCCEEDED: 'Done', FAILED: 'Failed' };
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function SeriesScreen() {
  const { db, act } = useApp();
  const [wizardOpen, setWizardOpen] = useState(false);
  const [selected, setSelected] = useState<Series | null>(null);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Series</h1>
          <p className="mt-1 text-xs text-muted">A series sets the niche, language, tone, visual style, schedule and budget for the videos it makes.</p>
        </div>
        <Button variant="primary" onClick={() => setWizardOpen(true)}>
          <Plus className="h-4 w-4" /> New series
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        {db.series.map((s) => {
          const videos = db.videos.filter((v) => v.seriesId === s.id);
          const scripts = db.scripts.filter((sc) => sc.seriesId === s.id);
          const runs = db.automationRuns.filter((r) => r.seriesId === s.id);
          return (
            <Panel key={s.id} className="overflow-hidden">
              <div className="relative h-24" style={{ background: s.accent }}>
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 flex flex-wrap items-end justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-white">{s.name}</div>
                    <div className="truncate text-[11px] text-white/70">{s.nicheName}</div>
                  </div>
                  <Badge tone={APPROVAL_TONE[s.approvalMode]}>{APPROVAL_MODE_LABELS[s.approvalMode]}</Badge>
                </div>
              </div>

              <div className="space-y-3 p-4">
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {[s.language, s.tone, `${s.targetDurationSeconds}s`, s.aspectRatio, s.visualStyle].map((tag) => (
                    <span key={tag} className="rounded-md border border-line bg-panel2 px-1.5 py-0.5 text-muted">
                      {tag}
                    </span>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  {[
                    { label: 'Videos', value: videos.length },
                    { label: 'Scripts', value: scripts.length },
                    { label: 'Runs', value: runs.length },
                  ].map((k) => (
                    <div key={k.label} className="rounded-lg border border-line bg-panel2 py-2">
                      <div className="text-sm font-semibold">{k.value}</div>
                      <div className="text-[10px] uppercase tracking-wide text-muted">{k.label}</div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
                  <span className="flex items-center gap-1.5">
                    <CalendarClock className="h-3.5 w-3.5" />
                    {s.schedule.frequency === 'DAILY' ? 'Daily' : s.schedule.daysOfWeek.map((d) => DAY_NAMES[d]).join(' · ') || 'Weekly'} at {s.schedule.timeOfDay}
                  </span>
                  <span>
                    {usd(s.budget.dailyLimit, 0)}/day · {usd(s.budget.monthlyLimit, 0)}/mo
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                  <span className="flex items-center gap-2 text-[11px] text-muted">
                    <Workflow className="h-3.5 w-3.5" /> Automation
                    <Switch checked={s.automationEnabled} onChange={() => act('toggle-automation', () => api.series.toggleAutomation(s.id))} label={`Toggle automation for ${s.name}`} />
                  </span>
                  <div className="flex items-center gap-2">
                    <Link to={`/scripts?series=${s.id}`} className={buttonClass('ghost', 'sm')}>
                      Scripts
                    </Link>
                    <Button variant="secondary" size="sm" onClick={() => setSelected(s)}>
                      Details
                    </Button>
                  </div>
                </div>
              </div>
            </Panel>
          );
        })}
      </div>

      <SeriesWizard open={wizardOpen} onClose={() => setWizardOpen(false)} />

      <Drawer
        open={!!selected}
        onClose={() => setSelected(null)}
        width="w-[480px]"
        title={selected?.name ?? ''}
        subtitle={selected ? `${selected.nicheName} · ${selected.language} · ${selected.tone}` : ''}
      >
        {selected ? <SeriesDetail series={selected} /> : null}
      </Drawer>
    </div>
  );
}

function SeriesDetail({ series }: { series: Series }) {
  const { db, act } = useApp();
  const videos = db.videos.filter((v) => v.seriesId === series.id);
  const runs = db.automationRuns.filter((r) => r.seriesId === series.id);
  const spent = db.transactions.filter((t) => t.ledger === 'BYOK' && t.amount < 0).reduce((sum, t) => sum + Math.abs(t.amount), 0);

  return (
    <div className="space-y-5">
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Automation configuration</h3>
          <Switch checked={series.automationEnabled} onChange={() => act('toggle-automation', () => api.series.toggleAutomation(series.id))} label="Toggle automation" />
        </div>
        <div className="space-y-3 rounded-lg border border-line bg-panel2 p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted">Approval mode</span>
            <Select
              className="h-8 w-[220px] text-[11px]"
              value={series.approvalMode}
              onChange={(e) => act('series-approval', () => api.series.update(series.id, { approvalMode: e.target.value as ApprovalMode }))}
            >
              {(Object.keys(APPROVAL_MODE_LABELS) as ApprovalMode[]).map((mode) => (
                <option key={mode} value={mode}>
                  {APPROVAL_MODE_LABELS[mode]}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted">Schedule</span>
            <span>
              {series.schedule.frequency === 'DAILY' ? 'Daily' : series.schedule.daysOfWeek.map((d) => DAY_NAMES[d]).join(', ')} · {series.schedule.timeOfDay}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted">Narration voice</span>
            <span>{series.narrationVoice}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted">Visual style</span>
            <Badge tone="primary">{series.visualStyle}</Badge>
          </div>
        </div>
      </section>

      <section>
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Budget</h3>
        <div className="rounded-lg border border-line bg-panel2 p-3">
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="text-muted">Monthly limit</span>
            <span className="font-medium">
              {usd(spent)} / {usd(series.budget.monthlyLimit, 0)}
            </span>
          </div>
          <Progress value={(spent / Math.max(1, series.budget.monthlyLimit)) * 100} tone={spent / Math.max(1, series.budget.monthlyLimit) > 0.8 ? 'warning' : 'primary'} />
          <div className="mt-2 text-[11px] text-muted">Daily limit {usd(series.budget.dailyLimit, 0)} · checked before every paid generation</div>
        </div>
      </section>

      <section>
        <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
          <Layers className="h-3.5 w-3.5" /> Videos in this series
        </h3>
        <div className="space-y-1.5">
          {videos.map((v) => (
            <Link key={v.id} to={`/editor?video=${v.id}`} className="flex items-center gap-3 rounded-lg border border-line bg-panel2 px-3 py-2 text-xs transition hover:border-primary/40">
              <span className="h-8 w-12 shrink-0 rounded" style={{ background: v.accent }} />
              <span className="min-w-0 flex-1 truncate">{v.title}</span>
              <Badge tone={PRODUCTION_TONE[v.productionStatus]}>{PRODUCTION_STATUS_LABELS[v.productionStatus]}</Badge>
            </Link>
          ))}
          {videos.length === 0 ? <div className="rounded-lg border border-line bg-panel2 px-3 py-4 text-center text-xs text-muted">No videos yet.</div> : null}
        </div>
      </section>

      <section>
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Automation runs</h3>
        <div className="space-y-1.5">
          {runs.map((r) => (
            <div key={r.id} className="rounded-lg border border-line bg-panel2 px-3 py-2">
              <div className="flex items-center justify-between text-xs">
                <span>{r.trigger}</span>
                <Badge tone={RUN_TONE[r.outcome] ?? 'neutral'}>{RUN_LABEL[r.outcome] ?? r.outcome}</Badge>
              </div>
              <div className="mt-1 text-[11px] text-muted">
                {dayShort(r.startedAt)} {timeShort(r.startedAt)} · {r.note}
              </div>
            </div>
          ))}
          {runs.length === 0 ? <div className="rounded-lg border border-line bg-panel2 px-3 py-4 text-center text-xs text-muted">No runs recorded.</div> : null}
        </div>
      </section>

      <p className="text-[11px] text-muted">Videos made by this series: {plural(videos.length, 'video', 'videos')}.</p>
    </div>
  );
}

