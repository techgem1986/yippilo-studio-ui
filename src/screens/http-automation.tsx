import { useCallback, useEffect, useState } from 'react';
import type {
  AutomationApprovalModeDto,
  AutomationConfigDto,
  AutomationConfigRequest,
  AutomationFrequencyDto,
  AutomationRunDto,
  AutomationRunOutcomeDto,
  NotificationDto,
  NotificationLevelDto,
  SeriesDto,
  SocialPlatformDto,
} from '@/api/contracts';
import { describeHttpError } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import {
  Badge,
  Button,
  Field,
  Input,
  Panel,
  PanelHeader,
  Select,
  type Tone,
} from '@/components/ui';
import { dtShort } from '@/lib/format';

const RUN_TONE: Record<AutomationRunOutcomeDto, Tone> = {
  RUNNING: 'primary',
  SUCCEEDED: 'success',
  FAILED: 'danger',
};

const NOTIFICATION_TONE: Record<NotificationLevelDto, Tone> = {
  INFO: 'neutral',
  SUCCESS: 'success',
  WARNING: 'warning',
  ERROR: 'danger',
};

const WEEKDAYS: { value: number; label: string }[] = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 7, label: 'Sun' },
];

const DESTINATIONS: { value: SocialPlatformDto; label: string }[] = [
  { value: 'YOUTUBE', label: 'YouTube' },
  { value: 'FACEBOOK', label: 'Facebook Page' },
  { value: 'INSTAGRAM', label: 'Instagram' },
];

const APPROVAL_MODES: AutomationApprovalModeDto[] = ['MANUAL', 'AUTOMATIC'];

interface AutomationForm {
  seriesId: string;
  frequency: AutomationFrequencyDto;
  timeOfDay: string;
  daysOfWeek: number[];
  timezone: string;
  destinations: SocialPlatformDto[];
  autoPublish: boolean;
  scriptApproval: AutomationApprovalModeDto;
  videoApproval: AutomationApprovalModeDto;
  publishingApproval: AutomationApprovalModeDto;
  dailyLimit: string;
  monthlyLimit: string;
}

function browserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

const EMPTY_FORM: AutomationForm = {
  seriesId: '',
  frequency: 'DAILY',
  timeOfDay: '09:00',
  daysOfWeek: [1, 3, 5],
  timezone: 'UTC',
  destinations: ['YOUTUBE'],
  autoPublish: true,
  scriptApproval: 'MANUAL',
  videoApproval: 'MANUAL',
  publishingApproval: 'MANUAL',
  dailyLimit: '',
  monthlyLimit: '',
};

function formFromConfig(config: AutomationConfigDto): AutomationForm {
  const budget = config.budget ?? {};
  const stringify = (value: unknown) =>
    value === undefined || value === null ? '' : String(value);
  return {
    seriesId: config.seriesId,
    frequency: config.frequency,
    timeOfDay: config.timeOfDay,
    daysOfWeek: config.daysOfWeek,
    timezone: config.timezone,
    destinations: config.destinations,
    autoPublish: config.autoPublish,
    scriptApproval: config.scriptApproval,
    videoApproval: config.videoApproval,
    publishingApproval: config.publishingApproval,
    dailyLimit: stringify(budget.dailyLimit),
    monthlyLimit: stringify(budget.monthlyLimit),
  };
}

function scheduleLabel(config: AutomationConfigDto): string {
  if (config.frequency === 'DAILY') {
    return `Daily ${config.timeOfDay} (${config.timezone})`;
  }
  const days = config.daysOfWeek
    .map((day) => WEEKDAYS.find((entry) => entry.value === day)?.label ?? String(day))
    .join(', ');
  return `Weekly ${days} ${config.timeOfDay} (${config.timezone})`;
}

function toRequest(form: AutomationForm): AutomationConfigRequest {
  const budget: Record<string, unknown> = {};
  if (form.dailyLimit.trim()) budget.dailyLimit = Number(form.dailyLimit);
  if (form.monthlyLimit.trim()) budget.monthlyLimit = Number(form.monthlyLimit);
  return {
    seriesId: form.seriesId,
    enabled: true,
    frequency: form.frequency,
    timeOfDay: form.timeOfDay,
    daysOfWeek: form.frequency === 'WEEKLY' ? form.daysOfWeek : [],
    timezone: form.timezone.trim(),
    destinations: form.destinations,
    autoPublish: form.autoPublish,
    scriptApproval: form.scriptApproval,
    videoApproval: form.videoApproval,
    publishingApproval: form.publishingApproval,
    budget,
  };
}

/**
 * HTTP-mode Automation screen (T063): per-series automation configuration (schedule with timezone,
 * destinations, approval gates, budget), pause/resume, an operator "Run now" trigger, run history
 * and persisted notifications (FR-AUTO-001..012). Every action is backed by the `/api/v1`
 * automation and notification endpoints; nothing is simulated locally.
 */
export function HttpAutomationScreen({
  workspaceId,
  isAdmin,
}: {
  workspaceId: string | null;
  isAdmin: boolean;
}) {
  const [configs, setConfigs] = useState<AutomationConfigDto[]>([]);
  const [series, setSeries] = useState<SeriesDto[]>([]);
  const [runs, setRuns] = useState<AutomationRunDto[]>([]);
  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [form, setForm] = useState<AutomationForm>({ ...EMPTY_FORM, timezone: browserTimezone() });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [runSeriesFilter, setRunSeriesFilter] = useState('');

  const load = useCallback(async () => {
    if (!workspaceId) return;
    const [configList, seriesList, runList, notificationList] = await Promise.all([
      httpClient.listAutomationConfigs(),
      httpClient.listSeries(),
      httpClient.listAutomationRuns(runSeriesFilter || undefined),
      httpClient.listNotifications(unreadOnly),
    ]);
    setConfigs(configList);
    setSeries(seriesList);
    setRuns(runList);
    setNotifications(notificationList);
  }, [workspaceId, runSeriesFilter, unreadOnly]);

  useEffect(() => {
    if (!workspaceId) return;
    let active = true;
    Promise.all([
      httpClient.listAutomationConfigs(),
      httpClient.listSeries(),
      httpClient.listAutomationRuns(runSeriesFilter || undefined),
      httpClient.listNotifications(unreadOnly),
    ])
      .then(([configList, seriesList, runList, notificationList]) => {
        if (!active) return;
        setConfigs(configList);
        setSeries(seriesList);
        setRuns(runList);
        setNotifications(notificationList);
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
  }, [workspaceId, runSeriesFilter, unreadOnly]);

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

  const configuredSeriesIds = new Set(configs.map((config) => config.seriesId));
  const availableSeries = series.filter(
    (item) => editingId !== null || !configuredSeriesIds.has(item.id),
  );
  const effectiveSeriesId = form.seriesId || availableSeries[0]?.id || '';
  const seriesName = (id: string) => series.find((item) => item.id === id)?.name ?? id;

  function setField<K extends keyof AutomationForm>(key: K, value: AutomationForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function toggleDay(day: number) {
    setForm((current) => ({
      ...current,
      daysOfWeek: current.daysOfWeek.includes(day)
        ? current.daysOfWeek.filter((value) => value !== day)
        : [...current.daysOfWeek, day].sort((a, b) => a - b),
    }));
  }

  function toggleDestination(destination: SocialPlatformDto) {
    setForm((current) => ({
      ...current,
      destinations: current.destinations.includes(destination)
        ? current.destinations.filter((value) => value !== destination)
        : [...current.destinations, destination],
    }));
  }

  function startEdit(config: AutomationConfigDto) {
    setEditingId(config.id);
    setForm(formFromConfig(config));
    setMessage(null);
    setError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, timezone: browserTimezone() });
  }

  async function saveConfig() {
    const seriesId = form.seriesId || activeSeriesId();
    if (!seriesId) {
      setError('Create a content series before configuring automation.');
      return;
    }
    await run(editingId === null ? 'create' : 'update', async () => {
      const request = toRequest({ ...form, seriesId });
      if (editingId === null) {
        await httpClient.createAutomationConfig(request);
        cancelEdit();
        return 'Automation created.';
      }
      await httpClient.updateAutomationConfig(editingId, request);
      cancelEdit();
      return 'Automation updated.';
    });
  }

  function activeSeriesId(): string {
    return form.seriesId || availableSeries[0]?.id || '';
  }


  const header = (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Automation engine</h1>
        <p className="mt-1 text-xs text-muted">
          {configs.length} automations · {configs.filter((c) => !c.paused && c.enabled).length}{' '}
          active · schedules run in each configuration&apos;s timezone and stop at approval,
          budget, or authorization boundaries
        </p>
      </div>
      {notifications.some((item) => !item.read) ? (
        <Button
          variant="secondary"
          size="sm"
          disabled={busy !== null}
          onClick={() =>
            void run('notifications', async () => {
              await httpClient.markAllNotificationsRead();
              return 'All notifications marked read.';
            })
          }
        >
          Mark all notifications read
        </Button>
      ) : null}
    </div>
  );

  if (!workspaceId) {
    return (
      <div className="space-y-5">
        {header}
        <Panel className="p-6 text-xs text-muted">
          Select a workspace to configure automation.
        </Panel>
      </div>
    );
  }


  const approvalFields = [
    { key: 'scriptApproval', label: 'Script approval' },
    { key: 'videoApproval', label: 'Video approval' },
    { key: 'publishingApproval', label: 'Publishing approval' },
  ] as const;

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
      {message ? (
        <div
          role="status"
          className="rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-xs text-success"
        >
          {message}
        </div>
      ) : null}

      <Panel>
        <PanelHeader
          title={editingId === null ? 'New automation' : 'Edit automation'}
          subtitle="Recurrence uses the configured timezone; approvals stop the workflow for a person"
          action={
            editingId === null ? undefined : (
              <Button variant="ghost" size="sm" onClick={cancelEdit}>
                Cancel edit
              </Button>
            )
          }
        />
        <div className="grid gap-3 px-4 py-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Series">
            <Select
              aria-label="Series"
              value={effectiveSeriesId}
              disabled={editingId !== null}
              onChange={(event) => setField('seriesId', event.target.value)}
            >
              {availableSeries.length === 0 ? <option value="">No series available</option> : null}
              {availableSeries.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Frequency">
            <Select
              aria-label="Frequency"
              value={form.frequency}
              onChange={(event) =>
                setField('frequency', event.target.value as AutomationFrequencyDto)
              }
            >
              <option value="DAILY">Daily</option>
              <option value="WEEKLY">Weekly</option>
            </Select>
          </Field>
          <Field label="Time of day" hint="Local time in the timezone below">
            <Input
              aria-label="Time of day"
              type="time"
              value={form.timeOfDay}
              onChange={(event) => setField('timeOfDay', event.target.value)}
            />
          </Field>
          <Field label="Timezone" hint="IANA zone, e.g. Europe/Berlin">
            <Input
              aria-label="Timezone"
              value={form.timezone}
              onChange={(event) => setField('timezone', event.target.value)}
            />
          </Field>
        </div>
        <div className="space-y-2 px-4 pb-4">
          {form.frequency === 'WEEKLY' ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="label-caps">Days</span>
              {WEEKDAYS.map((day) => (
                <label key={day.value} className="inline-flex items-center gap-1 text-[11px]">
                  <input
                    type="checkbox"
                    aria-label={day.label}
                    checked={form.daysOfWeek.includes(day.value)}
                    onChange={() => toggleDay(day.value)}
                  />
                  {day.label}
                </label>
              ))}
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <span className="label-caps">Destinations</span>
            {DESTINATIONS.map((destination) => (
              <label key={destination.value} className="inline-flex items-center gap-1 text-[11px]">
                <input
                  type="checkbox"
                  aria-label={destination.label}
                  checked={form.destinations.includes(destination.value)}
                  onChange={() => toggleDestination(destination.value)}
                />
                {destination.label}
              </label>
            ))}
          </div>
        </div>

        <div className="grid gap-3 border-t border-line px-4 py-4 sm:grid-cols-2 lg:grid-cols-4">
          {approvalFields.map((approval) => (
            <Field key={approval.key} label={approval.label}>
              <Select
                aria-label={approval.label}
                value={form[approval.key]}
                onChange={(event) =>
                  setField(approval.key, event.target.value as AutomationApprovalModeDto)
                }
              >
                {APPROVAL_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {mode === 'MANUAL' ? 'Manual approval' : 'Automatic'}
                  </option>
                ))}
              </Select>
            </Field>
          ))}
          <Field label="Daily budget (USD)" hint="Blank uses the workspace budget">
            <Input
              aria-label="Daily budget"
              inputMode="decimal"
              value={form.dailyLimit}
              onChange={(event) => setField('dailyLimit', event.target.value)}
            />
          </Field>
          <Field label="Monthly budget (USD)" hint="Blank uses the workspace budget">
            <Input
              aria-label="Monthly budget"
              inputMode="decimal"
              value={form.monthlyLimit}
              onChange={(event) => setField('monthlyLimit', event.target.value)}
            />
          </Field>
          <div className="flex items-end">
            <label className="inline-flex items-center gap-2 text-[11px]">
              <input
                type="checkbox"
                aria-label="Automatic publishing"
                checked={form.autoPublish}
                onChange={(event) => setField('autoPublish', event.target.checked)}
              />
              Publish automatically when ready
            </label>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3">
          <span className="text-[11px] text-muted">
            {loading
              ? 'Loading automation…'
              : availableSeries.length === 0 && editingId === null
                ? 'Create a content series first.'
                : 'Schedule, approvals and budget are validated by the backend.'}
          </span>
          <Button
            variant="primary"
            size="sm"
            disabled={busy !== null || effectiveSeriesId === ''}
            onClick={() => void saveConfig()}
          >
            {editingId === null ? 'Create automation' : 'Save automation'}
          </Button>
        </div>
      </Panel>


      <Panel className="overflow-hidden">
        <PanelHeader
          title="Configured automations"
          subtitle="Pause stops claiming new slots; resume recomputes the next slot from now (missed slots are skipped)"
        />
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Series</th>
                <th>Schedule</th>
                <th>Destinations</th>
                <th>Approvals</th>
                <th>Next run</th>
                <th>State</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {configs.map((config) => (
                <tr key={config.id} className="hover:bg-panel2/50">
                  <td className="font-medium">{seriesName(config.seriesId)}</td>
                  <td className="text-[11px] text-muted">{scheduleLabel(config)}</td>
                  <td className="text-[11px] text-muted">
                    {config.destinations.length === 0 ? '—' : config.destinations.join(', ')}
                  </td>
                  <td className="text-[11px] text-muted">
                    script {config.scriptApproval} · video {config.videoApproval} · publish{' '}
                    {config.publishingApproval}
                  </td>
                  <td className="text-[11px] text-muted">
                    {config.nextRunAt ? dtShort(config.nextRunAt) : '—'}
                  </td>
                  <td>
                    {!config.enabled ? (
                      <Badge tone="neutral">Disabled</Badge>
                    ) : config.paused ? (
                      <Badge tone="warning">Paused</Badge>
                    ) : (
                      <Badge tone="success">Active</Badge>
                    )}
                    {config.pauseReason ? (
                      <span className="block max-w-xs text-[10px] text-muted">
                        {config.pauseReason}
                      </span>
                    ) : null}
                  </td>
                  <td>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={busy !== null || config.paused || !config.enabled}
                        onClick={() =>
                          void run('run-now', async () => {
                            const result = await httpClient.runAutomationNow(config.id);
                            return `Run finished: ${result.outcome} at ${result.stage}.`;
                          })
                        }
                      >
                        Run now
                      </Button>

                      {config.paused ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={busy !== null}
                          onClick={() =>
                            void run('resume', async () => {
                              await httpClient.resumeAutomation(config.id);
                              return 'Automation resumed.';
                            })
                          }
                        >
                          Resume
                        </Button>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={busy !== null}
                          onClick={() =>
                            void run('pause', async () => {
                              await httpClient.pauseAutomation(
                                config.id,
                                'Paused from the automation screen.',
                              );
                              return 'Automation paused.';
                            })
                          }
                        >
                          Pause
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={busy !== null}
                        onClick={() => startEdit(config)}
                      >
                        Edit
                      </Button>
                      {isAdmin ? (
                        confirmDeleteId === config.id ? (
                          <>
                            <Button
                              variant="danger"
                              size="sm"
                              disabled={busy !== null}
                              onClick={() =>
                                void run('delete', async () => {
                                  await httpClient.deleteAutomationConfig(config.id);
                                  setConfirmDeleteId(null);
                                  return 'Automation deleted.';
                                })
                              }
                            >
                              Confirm delete
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setConfirmDeleteId(null)}>
                              Keep
                            </Button>
                          </>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={busy !== null}
                            onClick={() => setConfirmDeleteId(config.id)}
                          >
                            Delete
                          </Button>
                        )
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
              {configs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-xs text-muted">
                    {loading
                      ? 'Loading automations…'
                      : 'No automation configured yet — create one for a content series above.'}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>


      <Panel className="overflow-hidden">
        <PanelHeader
          title="Run history"
          subtitle="Each (automation, slot) runs at most once; the note explains where a run stopped"
          action={
            <Select
              aria-label="Filter runs by series"
              value={runSeriesFilter}
              onChange={(event) => setRunSeriesFilter(event.target.value)}
            >
              <option value="">All series</option>
              {series.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
          }
        />
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Series</th>
                <th>Trigger</th>
                <th>Outcome</th>
                <th>Stage</th>
                <th>Note</th>
                <th>Started</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((item) => (
                <tr key={item.id}>
                  <td className="font-medium">{seriesName(item.seriesId)}</td>
                  <td className="text-[11px] text-muted">{item.trigger}</td>
                  <td>
                    <Badge tone={RUN_TONE[item.outcome]}>{item.outcome}</Badge>
                  </td>
                  <td className="text-[11px] text-muted">{item.stage}</td>
                  <td className="max-w-md text-[11px] text-muted">{item.note ?? '—'}</td>
                  <td className="text-[11px] text-muted">{dtShort(item.startedAt)}</td>
                </tr>
              ))}
              {runs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-muted">
                    No automation runs yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel>
        <PanelHeader
          title="Notifications"
          subtitle="Terminal failures and automation pauses are persisted so they survive a refresh (FR-AUTO-012)"
          action={
            <label className="inline-flex items-center gap-2 text-[11px]">
              <input
                type="checkbox"
                aria-label="Unread only"
                checked={unreadOnly}
                onChange={(event) => setUnreadOnly(event.target.checked)}
              />
              Unread only
            </label>
          }
        />
        <div className="divide-y divide-line/70">
          {notifications.map((item) => (
            <div key={item.id} className="flex items-start gap-3 px-4 py-3">
              <Badge tone={NOTIFICATION_TONE[item.level]}>{item.level}</Badge>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium">
                  {item.title}
                  {item.read ? null : (
                    <span className="ml-2 text-[10px] text-primary">unread</span>
                  )}
                </div>
                <div className="text-[11px] text-muted">{item.body}</div>
              </div>
              <span className="text-[10px] text-muted">{dtShort(item.createdAt)}</span>
            </div>
          ))}
          {notifications.length === 0 ? (
            <p className="px-4 py-10 text-center text-xs text-muted">
              No notifications{unreadOnly ? ' unread' : ''}.
            </p>
          ) : null}
        </div>
      </Panel>
    </div>
  );
}

