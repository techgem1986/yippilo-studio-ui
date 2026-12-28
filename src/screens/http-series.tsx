import { useCallback, useEffect, useState } from 'react';
import type {
  ApprovalModeDto,
  AspectRatioDto,
  NicheDto,
  ProjectDto,
  SeriesDto,
  SeriesScheduleDto,
} from '@/api/contracts';
import { describeHttpError } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import { Badge, Button, Field, Input, Panel, PanelHeader, Select, Switch } from '@/components/ui';

const APPROVAL_MODES: ApprovalModeDto[] = [
  'FULLY_CONTROLLED',
  'AI_WITH_REVIEW',
  'REVIEW_BEFORE_PUBLISH',
  'FULLY_AUTOMATED',
];

const APPROVAL_LABELS: Record<ApprovalModeDto, string> = {
  FULLY_CONTROLLED: 'Fully controlled',
  AI_WITH_REVIEW: 'AI with review',
  REVIEW_BEFORE_PUBLISH: 'Review before publish',
  FULLY_AUTOMATED: 'Fully automated',
};

interface SeriesFormState {
  projectId: string;
  name: string;
  nicheName: string;
  language: string;
  tone: string;
  audience: string;
  targetDurationSeconds: string;
  aspectRatio: AspectRatioDto;
  visualStyle: string;
  narrationVoice: string;
  approvalMode: ApprovalModeDto;
  frequency: 'DAILY' | 'WEEKLY';
  daysOfWeek: string;
  timeOfDay: string;
  dailyLimit: string;
  monthlyLimit: string;
  currency: string;
}

const EMPTY_FORM: SeriesFormState = {
  projectId: '',
  name: '',
  nicheName: 'AI & Consumer Tech',
  language: 'English',
  tone: 'Conversational',
  audience: 'Tech-curious professionals',
  targetDurationSeconds: '60',
  aspectRatio: '9:16',
  visualStyle: 'Cinematic',
  narrationVoice: 'Serena · English (warm)',
  approvalMode: 'REVIEW_BEFORE_PUBLISH',
  frequency: 'WEEKLY',
  daysOfWeek: '1,3,5',
  timeOfDay: '09:00',
  dailyLimit: '5',
  monthlyLimit: '100',
  currency: 'USD',
};

interface EditState {
  id: string;
  tone: string;
  targetDurationSeconds: string;
  visualStyle: string;
  approvalMode: ApprovalModeDto;
}

/**
 * HTTP-mode Content Series Studio (T031). Every series and niche operation is backed by the
 * persisted `/api/v1` content endpoints; no mock data is rendered. Series deletion is restricted to
 * workspace administrators (backend enforced).
 */
export function HttpSeriesScreen({
  workspaceId,
  isAdmin,
}: {
  workspaceId: string | null;
  isAdmin: boolean;
}) {
  const [seriesList, setSeriesList] = useState<SeriesDto[]>([]);
  const [niches, setNiches] = useState<NicheDto[]>([]);
  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const [form, setForm] = useState<SeriesFormState>(EMPTY_FORM);
  const [nicheForm, setNicheForm] = useState({ name: '', description: '' });
  const [editState, setEditState] = useState<EditState | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!workspaceId) {
      setSeriesList([]);
      setNiches([]);
      setProjects([]);
      return;
    }
    const [series, nicheList, projectList] = await Promise.all([
      httpClient.listSeries(),
      httpClient.listNiches(),
      httpClient.listProjects(workspaceId),
    ]);
    setSeriesList(series);
    setNiches(nicheList);
    setProjects(projectList);
    setForm((current) =>
      current.projectId ? current : { ...current, projectId: projectList[0]?.id ?? '' },
    );
    setError(null);
  }, [workspaceId]);

  useEffect(() => {
    if (!workspaceId) {
      return;
    }
    let active = true;
    Promise.all([
      httpClient.listSeries(),
      httpClient.listNiches(),
      httpClient.listProjects(workspaceId),
    ])
      .then(([series, nicheList, projectList]) => {
        if (!active) return;
        setSeriesList(series);
        setNiches(nicheList);
        setProjects(projectList);
        setForm((current) => ({
          ...current,
          projectId: projectList.some((project) => project.id === current.projectId)
            ? current.projectId
            : (projectList[0]?.id ?? ''),
        }));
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

  async function run(label: string, action: () => Promise<string | void>) {
    setBusy(label);
    setError(null);
    setMessage(null);
    try {
      const result = await action();
      await load();
      if (result) setMessage(result);
    } catch (err) {
      setError(describeHttpError(err));
    } finally {
      setBusy(null);
    }
  }

  function createSeries(event: React.FormEvent) {
    event.preventDefault();
    void run('create', async () => {
      const days =
        form.frequency === 'WEEKLY'
          ? form.daysOfWeek
              .split(',')
              .map((value) => Number(value.trim()))
              .filter((value) => Number.isInteger(value) && value >= 0 && value <= 6)
          : [];
      const schedule: SeriesScheduleDto = {
        frequency: form.frequency,
        daysOfWeek: days,
        timeOfDay: form.timeOfDay || '09:00',
      };
      const created = await httpClient.createSeries({
        projectId: form.projectId || projects[0]?.id || '',
        name: form.name.trim(),
        nicheName: form.nicheName.trim(),
        language: form.language.trim(),
        tone: form.tone.trim(),
        audience: form.audience.trim(),
        targetDurationSeconds: Number(form.targetDurationSeconds),
        aspectRatio: form.aspectRatio,
        visualStyle: form.visualStyle.trim(),
        narrationVoice: form.narrationVoice.trim() || undefined,
        approvalMode: form.approvalMode,
        schedule,
        budget: {
          dailyLimit: Number(form.dailyLimit) || 0,
          monthlyLimit: Number(form.monthlyLimit) || 0,
          currency: (form.currency.trim() || 'USD').toUpperCase(),
        },
      });
      setForm((current) => ({ ...EMPTY_FORM, projectId: current.projectId }));
      return `Created series “${created.name}”.`;
    });
  }

  function createNiche(event: React.FormEvent) {
    event.preventDefault();
    void run('niche', async () => {
      const niche = await httpClient.createNiche({
        name: nicheForm.name.trim(),
        description: nicheForm.description.trim() || undefined,
      });
      setNicheForm({ name: '', description: '' });
      return `Niche “${niche.name}” ready.`;
    });
  }

  function toggleAutomation(series: SeriesDto) {
    void run(`toggle-${series.id}`, async () => {
      const updated = await httpClient.updateSeries(series.id, {
        automationEnabled: !series.automationEnabled,
      });
      return `${updated.name}: automation ${updated.automationEnabled ? 'enabled' : 'disabled'}.`;
    });
  }

  function changeApproval(series: SeriesDto, approvalMode: ApprovalModeDto) {
    void run(`approval-${series.id}`, async () => {
      const updated = await httpClient.updateSeries(series.id, { approvalMode });
      return `${updated.name}: approval mode ${APPROVAL_LABELS[updated.approvalMode]}.`;
    });
  }

  function startEdit(series: SeriesDto) {
    setEditState({
      id: series.id,
      tone: series.tone,
      targetDurationSeconds: String(series.targetDurationSeconds),
      visualStyle: series.visualStyle,
      approvalMode: series.approvalMode,
    });
  }

  function saveEdit(event: React.FormEvent) {
    event.preventDefault();
    if (!editState) return;
    const current = editState;
    void run(`edit-${current.id}`, async () => {
      const updated = await httpClient.updateSeries(current.id, {
        tone: current.tone.trim(),
        targetDurationSeconds: Number(current.targetDurationSeconds),
        visualStyle: current.visualStyle.trim(),
        approvalMode: current.approvalMode,
      });
      setEditState(null);
      return `Saved series “${updated.name}”.`;
    });
  }

  function deleteSeries(series: SeriesDto) {
    void run(`delete-${series.id}`, async () => {
      await httpClient.deleteSeries(series.id);
      setConfirmDeleteId(null);
      if (editState?.id === series.id) setEditState(null);
      return `Deleted series “${series.name}”.`;
    });
  }

  function setField<K extends keyof SeriesFormState>(key: K, value: SeriesFormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  const header = (
    <div>
      <h1 className="text-xl font-semibold tracking-tight">Content Series Studio</h1>
      <p className="mt-1 text-xs text-muted">
        A series is the automation unit: niche, language, tone, visual style, schedule and budget.
      </p>
    </div>
  );

  if (!workspaceId) {
    return (
      <div className="space-y-5">
        {header}
        <Panel className="p-6 text-xs text-muted">
          Select a workspace to manage content series and niches.
        </Panel>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {header}
      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {error}
        </div>
      ) : null}
      {message ? (
        <div
          role="status"
          className="rounded-lg border border-success/40 bg-success/10 px-4 py-3 text-sm text-success"
        >
          {message}
        </div>
      ) : null}
      <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <Panel>
          <PanelHeader
            title="New content series"
            subtitle="Niche, language, tone, duration, style, narration, schedule, budget and approval mode (FR-CONT-001…005)"
          />
          <form onSubmit={createSeries} className="grid gap-3 p-4 sm:grid-cols-2">
            <Field label="Series name">
              <Input
                aria-label="Series name"
                value={form.name}
                onChange={(event) => setField('name', event.target.value)}
                placeholder="Tech in 60 Seconds"
                maxLength={160}
                required
              />
            </Field>
            <Field label="Project">
              <Select
                aria-label="Project"
                value={form.projectId}
                onChange={(event) => setField('projectId', event.target.value)}
              >
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Niche">
              <Input
                aria-label="Niche"
                list="http-series-niches"
                value={form.nicheName}
                onChange={(event) => setField('nicheName', event.target.value)}
                maxLength={120}
                required
              />
              <datalist id="http-series-niches">
                {niches.map((niche) => (
                  <option key={niche.id} value={niche.name} />
                ))}
              </datalist>
            </Field>
            <Field label="Language">
              <Input
                aria-label="Language"
                value={form.language}
                onChange={(event) => setField('language', event.target.value)}
                maxLength={64}
                required
              />
            </Field>
            <Field label="Tone">
              <Input
                aria-label="Tone"
                value={form.tone}
                onChange={(event) => setField('tone', event.target.value)}
                maxLength={80}
                required
              />
            </Field>
            <Field label="Audience">
              <Input
                aria-label="Audience"
                value={form.audience}
                onChange={(event) => setField('audience', event.target.value)}
                maxLength={200}
                required
              />
            </Field>
            <Field label="Target duration (seconds)">
              <Input
                aria-label="Target duration (seconds)"
                type="number"
                min={10}
                max={3600}
                value={form.targetDurationSeconds}
                onChange={(event) => setField('targetDurationSeconds', event.target.value)}
              />
            </Field>
            <Field label="Aspect ratio">
              <Select
                aria-label="Aspect ratio"
                value={form.aspectRatio}
                onChange={(event) => setField('aspectRatio', event.target.value as AspectRatioDto)}
              >
                <option value="9:16">9:16 · vertical</option>
                <option value="1:1">1:1 · square</option>
                <option value="16:9">16:9 · landscape</option>
              </Select>
            </Field>
            <Field label="Visual style">
              <Input
                aria-label="Visual style"
                value={form.visualStyle}
                onChange={(event) => setField('visualStyle', event.target.value)}
                maxLength={120}
                required
              />
            </Field>
            <Field label="Narration voice">
              <Input
                aria-label="Narration voice"
                value={form.narrationVoice}
                onChange={(event) => setField('narrationVoice', event.target.value)}
                maxLength={160}
              />
            </Field>
            <Field label="Approval mode">
              <Select
                aria-label="Approval mode"
                value={form.approvalMode}
                onChange={(event) => setField('approvalMode', event.target.value as ApprovalModeDto)}
              >
                {APPROVAL_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {APPROVAL_LABELS[mode]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Publishing frequency">
              <Select
                aria-label="Publishing frequency"
                value={form.frequency}
                onChange={(event) =>
                  setField('frequency', event.target.value as SeriesFormState['frequency'])
                }
              >
                <option value="WEEKLY">Weekly</option>
                <option value="DAILY">Daily</option>
              </Select>
            </Field>
            <Field label="Publishing days (0-6, comma separated)">
              <Input
                aria-label="Publishing days (0-6, comma separated)"
                value={form.daysOfWeek}
                onChange={(event) => setField('daysOfWeek', event.target.value)}
                disabled={form.frequency === 'DAILY'}
              />
            </Field>
            <Field label="Time of day">
              <Input
                aria-label="Time of day"
                type="time"
                value={form.timeOfDay}
                onChange={(event) => setField('timeOfDay', event.target.value)}
              />
            </Field>
            <Field label="Daily AI budget (USD)">
              <Input
                aria-label="Daily AI budget (USD)"
                type="number"
                min={0}
                value={form.dailyLimit}
                onChange={(event) => setField('dailyLimit', event.target.value)}
              />
            </Field>
            <Field label="Monthly AI budget (USD)">
              <Input
                aria-label="Monthly AI budget (USD)"
                type="number"
                min={0}
                value={form.monthlyLimit}
                onChange={(event) => setField('monthlyLimit', event.target.value)}
              />
            </Field>
            <Field label="Currency">
              <Input
                aria-label="Currency"
                value={form.currency}
                onChange={(event) => setField('currency', event.target.value.toUpperCase())}
                maxLength={3}
              />
            </Field>
            <div className="sm:col-span-2">
              <Button
                type="submit"
                variant="primary"
                disabled={
                  busy === 'create' ||
                  !form.name.trim() ||
                  !(form.projectId || projects[0]?.id)
                }
              >
                {busy === 'create' ? 'Creating…' : 'Create series'}
              </Button>
            </div>
          </form>
        </Panel>
        <Panel>
          <PanelHeader
            title="Niches"
            subtitle={`${niches.length} custom niche${niches.length === 1 ? '' : 's'}`}
          />
          <div className="space-y-3 p-4">
            <form onSubmit={createNiche} className="space-y-3">
              <Field label="Niche name">
                <Input
                  aria-label="New niche name"
                  value={nicheForm.name}
                  onChange={(event) =>
                    setNicheForm((current) => ({ ...current, name: event.target.value }))
                  }
                  maxLength={120}
                  required
                />
              </Field>
              <Field label="Niche description">
                <Input
                  aria-label="New niche description"
                  value={nicheForm.description}
                  onChange={(event) =>
                    setNicheForm((current) => ({ ...current, description: event.target.value }))
                  }
                  maxLength={2000}
                />
              </Field>
              <Button
                type="submit"
                variant="secondary"
                disabled={busy === 'niche' || !nicheForm.name.trim()}
              >
                {busy === 'niche' ? 'Adding…' : 'Add niche'}
              </Button>
            </form>
            <div className="flex flex-wrap gap-1.5">
              {niches.map((niche) => (
                <span
                  key={niche.id}
                  className="rounded-md border border-line bg-panel2 px-2 py-0.5 text-[11px] text-muted"
                >
                  {niche.name}
                </span>
              ))}
              {niches.length === 0 ? (
                <span className="text-xs text-muted">
                  No niches yet — creating a series will reuse or create one by niche name.
                </span>
              ) : null}
            </div>
          </div>
        </Panel>
      </div>
      <Panel>
        <PanelHeader
          title="Content series"
          subtitle={loading ? 'Loading…' : `${seriesList.length} series in this workspace`}
        />
        <div className="p-4">
          {loading ? (
            <p className="text-xs text-muted">Loading series…</p>
          ) : seriesList.length === 0 ? (
            <p className="text-xs text-muted">No content series yet — create your first series.</p>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {seriesList.map((series) => (
                <div key={series.id} className="rounded-lg border border-line bg-panel2 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold">{series.name}</h3>
                      <p className="text-[11px] text-muted">
                        {series.nicheName || 'No niche'} · {series.language} · {series.tone}
                      </p>
                    </div>
                    <Badge tone={series.automationEnabled ? 'success' : 'neutral'}>
                      {series.automationEnabled ? 'AUTOMATION ON' : 'MANUAL'}
                    </Badge>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-muted">
                    {[
                      `${series.targetDurationSeconds}s`,
                      series.aspectRatio,
                      series.visualStyle,
                      series.audience,
                      APPROVAL_LABELS[series.approvalMode],
                    ].map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md border border-line bg-panel px-1.5 py-0.5 text-muted"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                  <div className="mt-2 text-[11px] text-muted">
                    {series.schedule.frequency === 'DAILY'
                      ? 'Daily'
                      : `Weekly · days ${series.schedule.daysOfWeek.join(', ') || '—'}`}{' '}
                    at {series.schedule.timeOfDay} · budget ${series.budget.dailyLimit}/day, $
                    {series.budget.monthlyLimit}/mo {series.budget.currency}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="flex items-center gap-2 text-[11px] text-muted">
                      Automation
                      <Switch
                        checked={series.automationEnabled}
                        onChange={() => toggleAutomation(series)}
                        label={`Toggle automation for ${series.name}`}
                      />
                    </span>
                    <Select
                      aria-label={`Approval mode for ${series.name}`}
                      className="h-8 w-[190px] text-[11px]"
                      value={series.approvalMode}
                      onChange={(event) =>
                        changeApproval(series, event.target.value as ApprovalModeDto)
                      }
                    >
                      {APPROVAL_MODES.map((mode) => (
                        <option key={mode} value={mode}>
                          {APPROVAL_LABELS[mode]}
                        </option>
                      ))}
                    </Select>
                    <Button variant="secondary" size="sm" onClick={() => startEdit(series)}>
                      Edit {series.name}
                    </Button>
                    {isAdmin ? (
                      confirmDeleteId === series.id ? (
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => deleteSeries(series)}
                          disabled={busy === `delete-${series.id}`}
                        >
                          Confirm delete {series.name}
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setConfirmDeleteId(series.id)}
                        >
                          Delete {series.name}
                        </Button>
                      )
                    ) : null}
                  </div>
                  {editState?.id === series.id ? (
                    <form
                      onSubmit={saveEdit}
                      className="mt-3 grid gap-2 rounded-lg border border-line bg-panel p-3 sm:grid-cols-2"
                    >
                      <Field label="Tone">
                        <Input
                          aria-label={`Edit tone for ${series.name}`}
                          value={editState.tone}
                          onChange={(event) =>
                            setEditState({ ...editState, tone: event.target.value })
                          }
                          maxLength={80}
                        />
                      </Field>
                      <Field label="Target duration (seconds)">
                        <Input
                          aria-label={`Edit duration for ${series.name}`}
                          type="number"
                          min={10}
                          max={3600}
                          value={editState.targetDurationSeconds}
                          onChange={(event) =>
                            setEditState({
                              ...editState,
                              targetDurationSeconds: event.target.value,
                            })
                          }
                        />
                      </Field>
                      <Field label="Visual style">
                        <Input
                          aria-label={`Edit visual style for ${series.name}`}
                          value={editState.visualStyle}
                          onChange={(event) =>
                            setEditState({ ...editState, visualStyle: event.target.value })
                          }
                          maxLength={120}
                        />
                      </Field>
                      <Field label="Approval mode">
                        <Select
                          aria-label={`Edit approval mode for ${series.name}`}
                          value={editState.approvalMode}
                          onChange={(event) =>
                            setEditState({
                              ...editState,
                              approvalMode: event.target.value as ApprovalModeDto,
                            })
                          }
                        >
                          {APPROVAL_MODES.map((mode) => (
                            <option key={mode} value={mode}>
                              {APPROVAL_LABELS[mode]}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <div className="flex gap-2 sm:col-span-2">
                        <Button
                          type="submit"
                          variant="primary"
                          size="sm"
                          disabled={busy === `edit-${series.id}`}
                        >
                          {busy === `edit-${series.id}` ? 'Saving…' : 'Save changes'}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditState(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </form>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>
      </Panel>
    </div>
  );
}
