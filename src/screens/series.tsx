import { CalendarClock, Layers, Pause, Pencil, Play, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { AutomationConfigDto, SeriesDto, SocialAccountDto } from '@/api/contracts';
import { toErrorBanner } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import { Badge, Button, ErrorBanner, Field, Input, Panel, Select, buttonClass } from '@/components/ui';
import type { BannerError } from '@/components/ui';
import { PLATFORM_META } from '@/data/platforms';
import { dtShort } from '@/lib/format';

interface EditState {
  id: string;
  name: string;
  tone: string;
  targetDurationSeconds: number;
  visualStyle: string;
  approvalMode: SeriesDto['approvalMode'];
}

function scheduleLabel(series: SeriesDto): string {
  const time = series.schedule.timeOfDay;
  if (series.schedule.frequency === 'WEEKLY' && series.schedule.daysOfWeek.length > 0) {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    return `${series.schedule.daysOfWeek.map((day) => days[day - 1]).join(', ')} at ${time}`;
  }
  return `Every day at ${time}`;
}

/** Series (persona 1): scheduled series with edit, pause/resume and delete. */
export function SeriesScreen() {
  const [series, setSeries] = useState<SeriesDto[]>([]);
  const [configs, setConfigs] = useState<Record<string, AutomationConfigDto>>({});
  const [accounts, setAccounts] = useState<SocialAccountDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | BannerError | null>(null);
  const [edit, setEdit] = useState<EditState | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [seriesList, configList, accountList] = await Promise.all([
      httpClient.listSeries('SERIES'),
      httpClient.listAutomationConfigs(),
      httpClient.listSocialAccounts(),
    ]);
    setSeries(seriesList);
    setConfigs(Object.fromEntries(configList.map((config) => [config.seriesId, config])));
    setAccounts(accountList);
  }, []);

  useEffect(() => {
    let active = true;
    // Deferred so the effect body itself never calls setState synchronously.
    void Promise.resolve().then(() => {
      setLoading(true);
      return load();
    }).then(() => active && setError(null))
      .catch((err: unknown) => active && setError(toErrorBanner(err)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [load]);

  async function run(key: string, action: () => Promise<void>) {
    setBusy(key);
    setError(null);
    try {
      await action();
      await load();
    } catch (err) {
      setError(toErrorBanner(err));
    } finally {
      setBusy(null);
    }
  }

  function startEdit(item: SeriesDto) {
    setEdit({
      id: item.id,
      name: item.name,
      tone: item.tone,
      targetDurationSeconds: item.targetDurationSeconds,
      visualStyle: item.visualStyle,
      approvalMode: item.approvalMode,
    });
  }

  function saveEdit(event: React.FormEvent) {
    event.preventDefault();
    if (!edit) return;
    void run(`save-${edit.id}`, async () => {
      await httpClient.updateSeries(edit.id, {
        name: edit.name.trim(),
        tone: edit.tone.trim(),
        targetDurationSeconds: edit.targetDurationSeconds,
        visualStyle: edit.visualStyle.trim(),
        approvalMode: edit.approvalMode,
      });
      setEdit(null);
    });
  }

  function accountNames(config: AutomationConfigDto | undefined): string[] {
    if (!config) return [];
    const named = (config.socialAccountIds ?? [])
      .map((id) => accounts.find((account) => account.id === id))
      .filter((account): account is SocialAccountDto => Boolean(account))
      .map((account) => `${PLATFORM_META[account.platform]?.label ?? account.platform} · ${account.accountName}`);
    if (named.length > 0) return named;
    return (config.destinations ?? []).map((platform) => PLATFORM_META[platform]?.label ?? platform);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Series</h1>
          <p className="mt-1 text-xs text-muted">Scheduled series — edit, pause or delete them any time.</p>
        </div>
        <Link to="/journey" className={buttonClass('primary', 'sm')}>
          <Layers className="h-4 w-4" /> Create Video
        </Link>
      </div>
      {error ? <ErrorBanner error={error} /> : null}

      {loading ? (
        <Panel className="p-4 text-xs text-muted">Loading series…</Panel>
      ) : series.length === 0 ? (
        <Panel className="p-8 text-center">
          <CalendarClock className="mx-auto h-6 w-6 text-muted" />
          <p className="mt-2 text-sm font-medium">No scheduled series yet</p>
          <p className="mx-auto mt-1 max-w-md text-xs text-muted">
            Create a video and choose “Schedule” on the last step — Yippilo generates and publishes a new video at every scheduled time.
          </p>
          <Link to="/journey" className={`${buttonClass('primary', 'sm')} mt-4`}>Create Video</Link>
        </Panel>
      ) : (
        <div className="space-y-3">
          {series.map((item) => {
            const config = configs[item.id];
            const paused = config?.paused ?? false;
            const targets = accountNames(config);
            return (
              <Panel key={item.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 text-[11px] text-muted">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-fg">{item.name}</span>
                      <Badge tone={paused ? 'warning' : config?.enabled ? 'success' : 'neutral'}>
                        {paused ? 'Paused' : config?.enabled ? 'Active' : 'Not scheduled'}
                      </Badge>
                    </div>
                    <div className="mt-1">{item.nicheName || 'No niche'} · {item.language} · {item.targetDurationSeconds}s · {item.visualStyle}</div>
                    <div className="mt-1">
                      {config ? scheduleLabel(item) : 'No schedule configured'}
                      {config?.nextRunAt ? ` · next run ${dtShort(config.nextRunAt)}` : ''}
                    </div>
                    {targets.length > 0 ? <div className="mt-1">Publishing to {targets.join(', ')}</div> : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {config && paused ? (
                      <Button size="sm" variant="secondary" disabled={busy === `resume-${item.id}`} onClick={() => void run(`resume-${item.id}`, async () => { await httpClient.resumeAutomation(config.id); })}>
                        <Play className="h-3.5 w-3.5" /> Resume
                      </Button>
                    ) : null}
                    {config && !paused ? (
                      <Button size="sm" variant="secondary" disabled={busy === `pause-${item.id}`} onClick={() => void run(`pause-${item.id}`, async () => { await httpClient.pauseAutomation(config.id); })}>
                        <Pause className="h-3.5 w-3.5" /> Pause
                      </Button>
                    ) : null}
                    <Button size="sm" variant="secondary" onClick={() => startEdit(item)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
                    {confirmDelete === item.id ? (
                      <>
                        <Button size="sm" variant="danger" disabled={busy === `delete-${item.id}`} onClick={() => void run(`delete-${item.id}`, async () => { await httpClient.deleteSeries(item.id); setConfirmDelete(null); })}>Confirm delete</Button>
                        <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(null)}>Cancel</Button>
                      </>
                    ) : (
                      <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(item.id)}><Trash2 className="h-3.5 w-3.5" /> Delete</Button>
                    )}
                  </div>
                </div>
                {edit?.id === item.id ? (
                  <form onSubmit={saveEdit} className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
                    <Field label="Series name"><Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
                    <Field label="Tone"><Input value={edit.tone} onChange={(e) => setEdit({ ...edit, tone: e.target.value })} /></Field>
                    <Field label="Video duration (seconds)">
                      <Input type="number" min={10} max={3600} value={edit.targetDurationSeconds} onChange={(e) => setEdit({ ...edit, targetDurationSeconds: Number(e.target.value) || 60 })} />
                    </Field>
                    <Field label="Visual style"><Input value={edit.visualStyle} onChange={(e) => setEdit({ ...edit, visualStyle: e.target.value })} /></Field>
                    <Field label="Approval mode">
                      <Select value={edit.approvalMode} onChange={(e) => setEdit({ ...edit, approvalMode: e.target.value as SeriesDto['approvalMode'] })}>
                        <option value="FULLY_AUTOMATED">Fully automated</option>
                        <option value="REVIEW_BEFORE_PUBLISH">Review before publish</option>
                        <option value="AI_WITH_REVIEW">AI with review</option>
                        <option value="FULLY_CONTROLLED">Fully controlled</option>
                      </Select>
                    </Field>
                    <div className="flex items-end gap-2 sm:col-span-2">
                      <Button type="submit" variant="primary" size="sm" disabled={busy === `save-${edit.id}`}>
                        {busy === `save-${edit.id}` ? 'Saving…' : 'Save changes'}
                      </Button>
                      <Button type="button" variant="ghost" size="sm" onClick={() => setEdit(null)}>Cancel</Button>
                    </div>
                  </form>
                ) : null}
              </Panel>
            );
          })}
        </div>
      )}
    </div>
  );
}

