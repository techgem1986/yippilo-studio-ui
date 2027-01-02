import { Eye, Film, RefreshCw, Send, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AutomationConfigDto, AutomationRunDto, SeriesDto, SocialAccountDto, VideoLibraryItemDto } from '@/api/contracts';
import { toErrorBanner } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import { Badge, Button, ErrorBanner, Field, Input, Modal, Panel, Select, type Tone } from '@/components/ui';
import type { BannerError } from '@/components/ui';
import { PLATFORM_META, PLATFORM_ORDER } from '@/data/platforms';
import { failureReasonLabel } from '@/data/labels';
import { dtShort, mmss, num } from '@/lib/format';

const STATUS_TONE: Record<string, Tone> = {
  DRAFT: 'neutral',
  GENERATING: 'primary',
  RENDER_QUEUED: 'primary',
  RENDERING: 'primary',
  READY: 'success',
  FAILED: 'danger',
};
const TARGET_TONE: Record<string, Tone> = {
  PUBLISHED: 'success',
  FAILED: 'danger',
  CANCELLED: 'neutral',
  SCHEDULED: 'primary',
  PUBLISHING: 'primary',
  APPROVAL_REQUIRED: 'warning',
  DRAFT: 'neutral',
};

/**
 * Video Library (persona 1, /videos): every generated video with preview, the accounts it was or
 * will be published to, failure reasons and retry actions.
 */
export function VideoLibraryScreen() {
  const [items, setItems] = useState<VideoLibraryItemDto[]>([]);
  const [runs, setRuns] = useState<AutomationRunDto[]>([]);
  const [series, setSeries] = useState<SeriesDto[]>([]);
  const [configs, setConfigs] = useState<AutomationConfigDto[]>([]);
  const [status, setStatus] = useState('');
  const [platform, setPlatform] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | BannerError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [preview, setPreview] = useState<VideoLibraryItemDto | null>(null);
  const [publishTarget, setPublishTarget] = useState<VideoLibraryItemDto | null>(null);
  const [accounts, setAccounts] = useState<SocialAccountDto[]>([]);
  const [chosenAccounts, setChosenAccounts] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [reconcileJob, setReconcileJob] = useState<string | null>(null);
  const [reconcilePublished, setReconcilePublished] = useState('');
  const [reconcilePostId, setReconcilePostId] = useState('');
  const [reconcileReason, setReconcileReason] = useState('');
  const [reconcileChecked, setReconcileChecked] = useState(false);
  const loadVersion = useRef(0);

  const load = useCallback(async () => {
    const version = ++loadVersion.current;
    const [videos, recentRuns, allSeries, allConfigs] = await Promise.allSettled([
      httpClient.videoLibrary({
        status: status || undefined,
        platform: platform || undefined,
        limit: 100,
      }),
      httpClient.listAutomationRuns(),
      httpClient.listSeries('ALL'),
      httpClient.listAutomationConfigs(),
    ]);
    if (version !== loadVersion.current) return;
    if (videos.status === 'rejected') throw videos.reason;
    setItems(videos.value);
    if (recentRuns.status === 'rejected' || allSeries.status === 'rejected' || allConfigs.status === 'rejected') {
      setRuns([]);
      setSeries([]);
      setConfigs([]);
      throw new Error('Could not load automation run status. Refresh to try again.');
    }
    setRuns(recentRuns.value);
    setSeries(allSeries.value);
    setConfigs(allConfigs.value);
  }, [status, platform]);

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

  async function act(key: string, action: () => Promise<string | null>) {
    setBusy(key);
    setError(null);
    setNotice(null);
    try {
      const message = await action();
      if (message) setNotice(message);
      await load();
    } catch (err) {
      setError(toErrorBanner(err));
    } finally {
      setBusy(null);
    }
  }

  function retryRender(item: VideoLibraryItemDto) {
    void act(`render-${item.videoId}`, async () => {
      const detail = await httpClient.getVideo(item.videoId);
      const failed = [...detail.renders]
        .filter((render) => render.status === 'FAILED')
        .sort((a, b) => b.version - a.version)[0];
      if (failed) await httpClient.retryVideoRender(item.videoId, failed.id);
      else await httpClient.renderVideo(item.videoId, {});
      return `Render restarted for “${item.title}”.`;
    });
  }

  function retryPublish(jobId: string) {
    void act(`publish-${jobId}`, async () => {
      await httpClient.retryPublishingJob(jobId);
      return 'Publishing retried.';
    });
  }

  function retryRun(runId: string) {
    void act(`run-${runId}`, async () => {
      await httpClient.retryAutomationRun(runId);
      return 'Video generation has been queued.';
    });
  }

  function reconcilePublish() {
    if (!reconcileJob || !reconcileChecked || !reconcilePublished || !reconcileReason.trim()
      || (reconcilePublished === 'yes' && !reconcilePostId.trim())) return;
    const jobId = reconcileJob;
    void act(`reconcile-${jobId}`, async () => {
      await httpClient.reconcilePublishingJob(jobId, reconcilePublished === 'yes',
        reconcilePublished === 'yes' ? reconcilePostId.trim() : null, reconcileReason.trim());
      setReconcileJob(null);
      return reconcilePublished === 'yes' ? 'The published post was recorded.' : 'The outcome was recorded. You can now retry publishing.';
    });
  }

  async function openPublishDialog(item: VideoLibraryItemDto) {
    setPublishTarget(item);
    setChosenAccounts([]);
    setError(null);
    try {
      const list = await httpClient.listSocialAccounts();
      setAccounts(list.filter((account) => account.authorizationStatus === 'CONNECTED'));
    } catch (err) {
      setError(toErrorBanner(err));
    }
  }

  function publishNow() {
    if (!publishTarget || chosenAccounts.length === 0) return;
    const videoId = publishTarget.videoId;
    void act(`now-${videoId}`, async () => {
      const results = await httpClient.publishNow(videoId, chosenAccounts);
      setPublishTarget(null);
      const ok = results.filter((result) => result.published).length;
      const failed = results.filter((result) => !result.published);
      if (failed.length > 0) {
        return `Published to ${num(ok)} account(s); ${failed.length} failed: ${failed.map((f) => `${f.accountName} (${f.detail ?? f.status})`).join('; ')}`;
      }
      return `Published to ${num(ok)} account(s) with generated caption and hashtags.`;
    });
  }

  const card = 'flex flex-wrap items-start justify-between gap-3';
  const meta = 'min-w-0 text-[11px] text-muted';
  const visibleRuns = runs.filter((run) =>
    (run.outcome === 'FAILED' ||
      (run.trigger === 'MANUAL' && series.some((item) => item.id === run.seriesId && item.mode === 'ONE_TIME'))) &&
    (!status ||
      (status === 'FAILED' && run.outcome === 'FAILED') ||
      (status === 'GENERATING' && run.outcome === 'RUNNING') ||
      (status === 'READY' && run.outcome === 'SUCCEEDED' && run.stage === 'COMPLETED')) &&
    (!platform || configs.some((config) => config.id === run.configId && config.destinations.some((destination) => destination === platform))),
  );
  const unmatchedRuns = visibleRuns.filter((run) => !items.some((item) => item.videoId === run.producedVideoId));
  const runDetails = (run: AutomationRunDto) => (
    <div key={run.id} className="mt-2 text-xs">
      <div className={run.outcome === 'FAILED' ? 'text-danger' : 'text-muted'}>
        Workflow {run.outcome.toLowerCase()} · {run.stage.toLowerCase().replace(/_/g, ' ')} · {dtShort(run.finishedAt ?? run.startedAt)}
      </div>
      {run.note ? <div className="mt-1 text-muted">{run.note}</div> : null}
      {run.outcome === 'FAILED' && run.stage === 'TOPIC_GENERATION' && run.note?.startsWith('AUTOMATION_BUDGET_EXHAUSTED:') ? (
        <Button size="sm" variant="secondary" disabled={busy !== null} onClick={() => retryRun(run.id)}>Retry generation</Button>
      ) : run.outcome === 'FAILED' ? (
        <div className="mt-1 text-muted">Resuming this workflow is not available. Render or publishing retries may be available on the video.</div>
      ) : null}
    </div>
  );
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Video Library</h1>
          <p className="mt-1 text-xs text-muted">Generated videos and status from your 100 most recent automation runs.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select aria-label="Filter by status" className="h-8 w-auto text-xs" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option value="READY">Ready</option>
            <option value="FAILED">Failed</option>
            <option value="GENERATING">Generating</option>
          </Select>
          <Select aria-label="Filter by platform" className="h-8 w-auto text-xs" value={platform} onChange={(e) => setPlatform(e.target.value)}>
            <option value="">All platforms</option>
            {PLATFORM_ORDER.map((p) => (
              <option key={p} value={p}>{PLATFORM_META[p].label}</option>
            ))}
          </Select>
          <Button size="sm" variant="ghost" onClick={() => void act('refresh', async () => null)} disabled={loading || busy !== null}>Refresh</Button>
        </div>
      </div>
      {error ? <ErrorBanner error={error} /> : null}
      {notice ? <div role="status" className="rounded-lg border border-success/30 bg-success/10 px-4 py-3 text-xs text-success">{notice}</div> : null}
      {loading ? (
        <Panel className="p-4 text-xs text-muted">Loading videos…</Panel>
      ) : items.length === 0 && unmatchedRuns.length === 0 ? (
        <Panel className="p-8 text-center">
          <Film className="mx-auto h-6 w-6 text-muted" />
          <p className="mt-2 text-sm font-medium">No videos yet</p>
          <p className="mt-1 text-xs text-muted">Videos you create appear here with preview and publishing status.</p>
        </Panel>
      ) : (
        <div className="space-y-3">
          {unmatchedRuns.map((run) => (
            <Panel key={run.id} className="p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold">{series.find((item) => item.id === run.seriesId)?.name ?? 'Video generation'}</span>
                <Badge tone={run.outcome === 'FAILED' ? 'danger' : run.outcome === 'RUNNING' ? 'primary' : 'success'}>
                  {run.outcome.toLowerCase()}
                </Badge>
              </div>
              {runDetails(run)}
            </Panel>
          ))}
          {items.map((item) => (
            <Panel key={item.videoId} className="p-4">
              <div className={card}>
                <div className={meta}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-fg">{item.title}</span>
                    <Badge tone={STATUS_TONE[item.productionStatus] ?? 'neutral'}>{item.productionStatus.toLowerCase().replace(/_/g, ' ')}</Badge>
                  </div>
                  <div className="mt-1">{dtShort(item.createdAt)}{item.durationSeconds ? ` · ${mmss(Math.round(item.durationSeconds))}` : ''} · {item.aspectRatio}</div>
                  {failureReasonLabel(item.failureReason) ? (
                    <div className="mt-1 text-danger">{failureReasonLabel(item.failureReason)}</div>
                  ) : null}
                  {visibleRuns.filter((run) => run.producedVideoId === item.videoId).map(runDetails)}
                  {item.publishTargets.length === 0 ? (
                    <div className="mt-1">Not published yet</div>
                  ) : (
                    <ul className="mt-1 space-y-1">
                      {item.publishTargets.map((target) => (
                        <li key={target.jobId} className="flex flex-wrap items-center gap-1.5">
                          <span className="font-medium text-fg">{PLATFORM_META[target.platform]?.label ?? target.platform}</span>
                          <span>{target.accountName ?? 'Unknown account'}</span>
                          <Badge tone={TARGET_TONE[target.status] ?? 'neutral'}>{target.status.toLowerCase().replace(/_/g, ' ')}</Badge>
                          {target.publishedAt ? <span>· {dtShort(target.publishedAt)}</span> : null}
                          {failureReasonLabel(target.failureReason) ? (
                            <span className="text-danger">· {failureReasonLabel(target.failureReason)}</span>
                          ) : null}
                          {target.canRetry ? (
                            <>
                              <button type="button" disabled={busy !== null} onClick={() => retryPublish(target.jobId)} className="text-primary underline-offset-2 hover:underline">Retry</button>
                              <button type="button" disabled={busy !== null} onClick={() => {
                                setReconcileJob(target.jobId);
                                setReconcilePublished('');
                                setReconcilePostId('');
                                setReconcileReason('');
                                setReconcileChecked(false);
                              }} className="text-primary underline-offset-2 hover:underline">Review outcome</button>
                            </>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {item.previewAvailable ? (
                    <Button size="sm" variant="secondary" onClick={() => setPreview(item)}><Eye className="h-3.5 w-3.5" /> Preview</Button>
                  ) : null}
                  {item.previewAvailable && item.productionStatus === 'READY' ? (
                    <Button size="sm" variant="secondary" onClick={() => void openPublishDialog(item)}><Send className="h-3.5 w-3.5" /> Publish now</Button>
                  ) : null}
                  {item.canRetryRender ? (
                    <Button size="sm" variant="secondary" disabled={busy !== null} onClick={() => retryRender(item)}><RefreshCw className="h-3.5 w-3.5" /> Retry render</Button>
                  ) : null}
                  {confirmDelete === item.videoId ? (
                    <>
                      <Button size="sm" variant="danger" disabled={busy !== null} onClick={() => void act(`del-${item.videoId}`, async () => { await httpClient.deleteVideo(item.videoId); setConfirmDelete(null); return 'Video deleted.'; })}>Confirm delete</Button>
                      <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(null)}>Cancel</Button>
                    </>
                  ) : (
                    <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(item.videoId)}><Trash2 className="h-3.5 w-3.5" /> Delete</Button>
                  )}
                </div>
              </div>
            </Panel>
          ))}
        </div>
      )}
      <Modal open={reconcileJob !== null} onClose={() => setReconcileJob(null)} title="Review publishing outcome"
        subtitle="Check the social account directly before recording the result."
        footer={<>
          <Button variant="ghost" onClick={() => setReconcileJob(null)}>Cancel</Button>
          <Button variant="primary" onClick={reconcilePublish} disabled={busy !== null || !reconcileChecked || !reconcilePublished || !reconcileReason.trim() || (reconcilePublished === 'yes' && !reconcilePostId.trim())}>Record outcome</Button>
        </>}>
        <div className="space-y-3 text-xs">
          {error ? <ErrorBanner error={error} /> : null}
          <p>Recording an incorrect outcome can cause a duplicate post. This does not start another upload.</p>
          <Field label="Was the video published?">
            <Select value={reconcilePublished} onChange={(event) => setReconcilePublished(event.target.value)}>
              <option value="">Choose an outcome</option>
              <option value="yes">Yes, it was published</option>
              <option value="no">No, it was not published</option>
            </Select>
          </Field>
          {reconcilePublished === 'yes' ? <Field label="Published post ID"><Input maxLength={200} value={reconcilePostId} onChange={(event) => setReconcilePostId(event.target.value)} /></Field> : null}
          <Field label="What did you check?"><Input maxLength={500} value={reconcileReason} onChange={(event) => setReconcileReason(event.target.value)} /></Field>
          <label className="flex items-center gap-2"><input type="checkbox" checked={reconcileChecked} onChange={(event) => setReconcileChecked(event.target.checked)} />I checked the social account directly.</label>
        </div>
      </Modal>
      <Modal open={preview !== null} onClose={() => setPreview(null)} title={preview?.title ?? 'Preview'} subtitle="Rendered video preview">
        {preview ? (
          <video controls className="w-full rounded-xl border border-line" src={httpClient.videoPreviewUrl(preview.videoId)} />
        ) : null}
      </Modal>

      <Modal
        open={publishTarget !== null}
        onClose={() => setPublishTarget(null)}
        title="Publish now"
        subtitle="Choose the accounts to publish to. A caption, title and hashtags are generated per account."
        footer={
          <>
            <Button variant="ghost" onClick={() => setPublishTarget(null)}>Cancel</Button>
            <Button variant="primary" disabled={chosenAccounts.length === 0 || busy !== null} onClick={publishNow}>
              {busy ? 'Publishing…' : `Publish to ${chosenAccounts.length} account(s)`}
            </Button>
          </>
        }
      >
        {accounts.length === 0 ? (
          <p className="text-xs text-muted">No connected social accounts yet — add one in Settings.</p>
        ) : (
          <ul className="space-y-2">
            {accounts.map((account) => (
              <li key={account.id}>
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-panel2 px-3 py-2 text-xs">
                  <input
                    type="checkbox"
                    checked={chosenAccounts.includes(account.id)}
                    onChange={(e) =>
                      setChosenAccounts(
                        e.target.checked
                          ? [...chosenAccounts, account.id]
                          : chosenAccounts.filter((id) => id !== account.id),
                      )
                    }
                  />
                  <span className="font-medium">{PLATFORM_META[account.platform]?.label ?? account.platform}</span>
                  <span className="text-muted">{account.accountName}</span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </Modal>

    </div>
  );
}

