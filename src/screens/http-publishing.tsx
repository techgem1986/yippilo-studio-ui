import { useCallback, useEffect, useState } from 'react';
import type {
  PublishingJobDetailDto,
  PublishingJobDto,
  PublishingPrivacyDto,
  PublishingStatusDto,
  SocialAccountDto,
  VideoProjectDto,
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
  Textarea,
  type Tone,
} from '@/components/ui';
import { PLATFORM_META } from '@/data/platforms';
import { dtShort, toLocalInput } from '@/lib/format';

const STATUS_TONE: Record<PublishingStatusDto, Tone> = {
  DRAFT: 'neutral',
  SCHEDULED: 'primary',
  APPROVAL_REQUIRED: 'warning',
  PUBLISHING: 'primary',
  PUBLISHED: 'success',
  FAILED: 'danger',
  CANCELLED: 'neutral',
};

const STATUS_FILTERS: { value: string; label: string }[] = [
  { value: '', label: 'All statuses' },
  { value: 'APPROVAL_REQUIRED', label: 'Awaiting approval' },
  { value: 'SCHEDULED', label: 'Scheduled' },
  { value: 'PUBLISHED', label: 'Published' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

const PRIVACY_OPTIONS: { value: PublishingPrivacyDto; label: string }[] = [
  { value: 'PRIVATE', label: 'Private' },
  { value: 'UNLISTED', label: 'Unlisted' },
  { value: 'PUBLIC', label: 'Public' },
];

function newIdempotencyKey(): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `ui-publish-${random}`;
}

function publishable(project: VideoProjectDto): boolean {
  return project.renders.some((render) => render.status === 'SUCCEEDED' && render.outputAvailable);
}

/**
 * HTTP-mode publishing queue (T055): schedule a rendered video to an authorized account, respect the
 * approval gate, cancel, retry, run a due job and inspect attempt history (FR-SOC-012..015,
 * FR-AUTO-010). Calendar automation arrives with Phase 8.
 */
export function HttpPublishingScreen({ workspaceId }: { workspaceId: string | null }) {
  const [jobs, setJobs] = useState<PublishingJobDto[]>([]);
  const [projects, setProjects] = useState<VideoProjectDto[]>([]);
  const [accounts, setAccounts] = useState<SocialAccountDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [videoProjectId, setVideoProjectId] = useState('');
  const [socialAccountId, setSocialAccountId] = useState('');
  const [scheduledAt, setScheduledAt] = useState(() =>
    toLocalInput(new Date(Date.now() + 3_600_000).toISOString()),
  );
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [privacy, setPrivacy] = useState<PublishingPrivacyDto>('PRIVATE');
  const [requireApproval, setRequireApproval] = useState(true);
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [detail, setDetail] = useState<PublishingJobDetailDto | null>(null);
  const [cancelConfirmId, setCancelConfirmId] = useState<string | null>(null);
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [rescheduleAt, setRescheduleAt] = useState(() =>
    toLocalInput(new Date(Date.now() + 3_600_000).toISOString()),
  );

  const load = useCallback(async () => {
    if (!workspaceId) return;
    const [page, videoList, accountList] = await Promise.all([
      httpClient.listPublishingJobs({ status: statusFilter || undefined, size: 100 }),
      httpClient.listVideos(),
      httpClient.listSocialAccounts(),
    ]);
    setJobs(page.items);
    setProjects(videoList);
    setAccounts(accountList);
  }, [workspaceId, statusFilter]);

  useEffect(() => {
    if (!workspaceId) return;
    let active = true;
    Promise.all([
      httpClient.listPublishingJobs({ status: statusFilter || undefined, size: 100 }),
      httpClient.listVideos(),
      httpClient.listSocialAccounts(),
    ])
      .then(([page, videoList, accountList]) => {
        if (!active) return;
        setJobs(page.items);
        setProjects(videoList);
        setAccounts(accountList);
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
  }, [workspaceId, statusFilter]);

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

  async function createJob() {
    const projectId = videoProjectId || readyProjects[0]?.id || '';
    const accountId = socialAccountId || connectedAccounts[0]?.id || '';
    if (!projectId || !accountId) {
      setError('Select a rendered video project and an authorized account.');
      return;
    }
    await run('create', async () => {
      const created = await httpClient.createPublishingJob({
        videoProjectId: projectId,
        socialAccountId: accountId,
        scheduledAt: new Date(scheduledAt).toISOString(),
        title: title.trim() || undefined,
        caption: caption.trim() || undefined,
        privacy,
        requireApproval,
        idempotencyKey,
      });
      setIdempotencyKey(newIdempotencyKey());
      setTitle('');
      setCaption('');
      return created.status === 'APPROVAL_REQUIRED'
        ? 'Publishing job queued and waiting for approval.'
        : 'Publishing job scheduled.';
    });
  }

  async function openDetail(jobId: string) {
    setBusy(`detail-${jobId}`);
    setError(null);
    try {
      setDetail(await httpClient.getPublishingJob(jobId));
    } catch (err) {
      setError(describeHttpError(err));
    } finally {
      setBusy(null);
    }
  }

  const readyProjects = projects.filter(publishable);
  const connectedAccounts = accounts.filter(
    (account) => account.authorizationStatus === 'CONNECTED',
  );
  const effectiveProjectId = videoProjectId || readyProjects[0]?.id || '';
  const effectiveAccountId = socialAccountId || connectedAccounts[0]?.id || '';
  const accountName = (id: string) =>
    accounts.find((account) => account.id === id)?.accountName ?? id;
  const projectTitle = (id: string) =>
    projects.find((project) => project.id === id)?.title ?? id;

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Publishing calendar</h1>
        <p className="mt-1 text-xs text-muted">
          {jobs.length} jobs · approval-gated, duplicate-protected and retried only after the remote
          state is reconciled
        </p>
      </div>
      <Field label="Status">
        <Select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          aria-label="Filter publishing jobs by status"
        >
          {STATUS_FILTERS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      </Field>
    </div>
  );

  if (!workspaceId) {
    return (
      <div className="space-y-5">
        {header}
        <Panel className="p-6 text-xs text-muted">
          Select a workspace to schedule publishing.
        </Panel>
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

      <Panel>
        <PanelHeader
          title="Schedule a publish"
          subtitle="Only projects with a successful render can be published; duplicates for the same video and account are rejected"
        />
        <div className="grid gap-3 px-4 py-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Video project">
            <Select
              value={effectiveProjectId}
              onChange={(event) => setVideoProjectId(event.target.value)}
              aria-label="Video project"
            >
              {readyProjects.length === 0 ? <option value="">No rendered videos</option> : null}
              {readyProjects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.title}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Social account">
            <Select
              value={effectiveAccountId}
              onChange={(event) => setSocialAccountId(event.target.value)}
              aria-label="Social account"
            >
              {connectedAccounts.length === 0 ? (
                <option value="">No authorized accounts</option>
              ) : null}
              {connectedAccounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {PLATFORM_META[account.platform].label} · {account.accountName}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Scheduled at" hint="Local workspace time">
            <Input
              type="datetime-local"
              value={scheduledAt}
              onChange={(event) => setScheduledAt(event.target.value)}
              aria-label="Scheduled at"
            />
          </Field>
          <Field label="Title" hint="Required by YouTube metadata">
            <Input
              value={title}
              placeholder="Launch trailer"
              onChange={(event) => setTitle(event.target.value)}
              aria-label="Title"
            />
          </Field>
          <Field label="Privacy">
            <Select
              value={privacy}
              onChange={(event) => setPrivacy(event.target.value as PublishingPrivacyDto)}
              aria-label="Privacy"
            >
              {PRIVACY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Require approval">
            <Select
              value={requireApproval ? 'yes' : 'no'}
              onChange={(event) => setRequireApproval(event.target.value === 'yes')}
              aria-label="Require approval"
            >
              <option value="yes">Approval required</option>
              <option value="no">Publish automatically</option>
            </Select>
          </Field>
          <div className="sm:col-span-2 lg:col-span-3">
            <Field label="Caption / description" hint="Platform limits are enforced by the backend">
              <Textarea
                value={caption}
                rows={2}
                placeholder="Watch the launch #demo"
                onChange={(event) => setCaption(event.target.value)}
                aria-label="Caption"
              />
            </Field>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
          <span className="text-[11px] text-muted">We won&rsquo;t send the same video to the same account twice.</span>
          <Button
            variant="primary"
            size="sm"
            disabled={busy !== null || readyProjects.length === 0 || connectedAccounts.length === 0}
            onClick={() => void createJob()}
          >
            Schedule post
          </Button>
        </div>
      </Panel>


      <Panel className="overflow-hidden">
        <PanelHeader
          title="Publishing jobs"
          subtitle="Approve, cancel, retry or run a due job; attempted uploads are recorded and never blindly resent"
        />
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Video</th>
                <th>Destination</th>
                <th>Scheduled</th>
                <th>Status</th>
                <th>Approval</th>
                <th>External post</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {jobs.map((job) => (
                <tr key={job.id} className="hover:bg-panel2/50">
                  <td className="font-medium">
                    {job.title || projectTitle(job.videoProjectId)}
                    {job.lastError ? (
                      <span className="block max-w-md text-[10px] text-danger">{job.lastError}</span>
                    ) : null}
                  </td>
                  <td className="text-[11px]">
                    <span className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ background: PLATFORM_META[job.platform].accent }}
                      />
                      {PLATFORM_META[job.platform].label} · {accountName(job.socialAccountId)}
                    </span>
                  </td>
                  <td className="text-[11px] text-muted">{dtShort(job.scheduledAt)}</td>
                  <td>
                    <Badge tone={STATUS_TONE[job.status]}>{job.status}</Badge>
                  </td>
                  <td>
                    <Badge tone={job.approvalStatus === 'PENDING' ? 'warning' : 'neutral'}>
                      {job.approvalStatus}
                    </Badge>
                  </td>
                  <td className="font-mono text-[11px] text-muted">{job.externalPostId ?? '—'}</td>
                  <td>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      {job.status === 'APPROVAL_REQUIRED' ? (
                        <>
                          <Button
                            variant="primary"
                            size="sm"
                            disabled={busy !== null}
                            onClick={() =>
                              void run('approve', async () => {
                                await httpClient.approvePublishingJob(job.id);
                                return 'Job approved and scheduled.';
                              })
                            }
                          >
                            Approve
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={busy !== null}
                            onClick={() =>
                              void run('reject', async () => {
                                await httpClient.rejectPublishingJob(job.id);
                                return 'Job rejected and cancelled.';
                              })
                            }
                          >
                            Reject
                          </Button>
                        </>
                      ) : null}
                      {job.status === 'SCHEDULED' ? (
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={busy !== null}
                          onClick={() =>
                            void run('run', async () => {
                              const result = await httpClient.runPublishingJob(job.id);
                              if (result.status === 'PUBLISHED') {
                                return `Published as ${result.externalPostId ?? 'external post'}.`;
                              }
                              if (result.status === 'SCHEDULED') {
                                return 'Job is not due yet; it publishes at its scheduled time.';
                              }
                              return `Publish run finished with status ${result.status}.`;
                            })
                          }
                        >
                          Publish now
                        </Button>
                      ) : null}
                      {job.status === 'FAILED' ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={busy !== null}
                          onClick={() =>
                            void run('retry', async () => {
                              const rearmed = await httpClient.retryPublishingJob(job.id);
                              return `Job re-armed (attempt ${rearmed.retryCount + 1}).`;
                            })
                          }
                        >
                          Retry
                        </Button>
                      ) : null}
                      {job.status === 'SCHEDULED' ? (
                        rescheduleId === job.id ? (
                          <span className="inline-flex items-center gap-1">
                            <Input
                              aria-label="New scheduled time"
                              type="datetime-local"
                              value={rescheduleAt}
                              onChange={(event) => setRescheduleAt(event.target.value)}
                            />
                            <Button
                              variant="primary"
                              size="sm"
                              disabled={busy !== null}
                              onClick={() =>
                                void run('reschedule', async () => {
                                  await httpClient.reschedulePublishingJob(job.id, {
                                    scheduledAt: new Date(rescheduleAt).toISOString(),
                                  });
                                  setRescheduleId(null);
                                  return 'Job rescheduled.';
                                })
                              }
                            >
                              Confirm reschedule
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setRescheduleId(null)}>
                              Keep
                            </Button>
                          </span>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={busy !== null}
                            onClick={() => setRescheduleId(job.id)}
                          >
                            Reschedule
                          </Button>
                        )
                      ) : null}


                      {job.status === 'CANCELLED' ||
                      job.status === 'PUBLISHED' ||
                      job.status === 'PUBLISHING' ? null : cancelConfirmId === job.id ? (
                        <>
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={busy !== null}
                            onClick={() =>
                              void run('cancel', async () => {
                                await httpClient.cancelPublishingJob(job.id);
                                setCancelConfirmId(null);
                                return 'Job cancelled.';
                              })
                            }
                          >
                            Confirm cancel
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setCancelConfirmId(null)}
                          >
                            Keep
                          </Button>
                        </>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busy !== null}
                          onClick={() => setCancelConfirmId(job.id)}
                        >
                          Cancel
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={busy !== null}
                        onClick={() => void openDetail(job.id)}
                      >
                        Attempts
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {jobs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-xs text-muted">
                    {loading
                      ? 'Loading publishing jobs…'
                      : 'No publishing jobs yet — schedule a rendered video above.'}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>


      {detail ? (
        <Panel className="overflow-hidden">
          <PanelHeader
            title={`Attempts · ${detail.job.title || projectTitle(detail.job.videoProjectId)}`}
            subtitle={`${detail.job.status} · attempt history is append-only and reconciled before any retry`}
            action={
              <Button variant="ghost" size="sm" onClick={() => setDetail(null)}>
                Close
              </Button>
            }
          />
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Status</th>
                  <th>External post</th>
                  <th>Detail</th>
                  <th>Started</th>
                  <th>Finished</th>
                </tr>
              </thead>
              <tbody>
                {detail.attempts.map((attempt) => (
                  <tr key={attempt.id}>
                    <td>{attempt.attemptNumber}</td>
                    <td>
                      <Badge tone={attempt.status === 'SUCCEEDED' ? 'success' : 'danger'}>
                        {attempt.status}
                      </Badge>
                    </td>
                    <td className="font-mono text-[11px] text-muted">
                      {attempt.externalPostId ?? '—'}
                    </td>
                    <td className="max-w-lg text-[11px] text-muted">{attempt.detail ?? '—'}</td>
                    <td className="text-[11px] text-muted">
                      {attempt.startedAt ? dtShort(attempt.startedAt) : '—'}
                    </td>
                    <td className="text-[11px] text-muted">
                      {attempt.finishedAt ? dtShort(attempt.finishedAt) : '—'}
                    </td>
                  </tr>
                ))}
                {detail.attempts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-xs text-muted">
                      No upload attempts yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </Panel>
      ) : null}
    </div>
  );
}

