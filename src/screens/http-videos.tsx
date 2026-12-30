import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type {
  RenderRecordDto,
  ScriptDto,
  VideoProjectDto,
  VideoProductionStatusDto,
} from '@/api/contracts';
import { describeHttpError } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import { Badge, Button, Field, Input, Panel, PanelHeader, Select, buttonClass, type Tone } from '@/components/ui';
import { mmss } from '@/lib/format';

const STATUS_TONE: Record<VideoProductionStatusDto, Tone> = {
  DRAFT: 'neutral',
  GENERATING: 'primary',
  RENDER_QUEUED: 'primary',
  RENDERING: 'primary',
  READY: 'success',
  FAILED: 'danger',
};

function latestSuccessful(renders: RenderRecordDto[]): RenderRecordDto | null {
  const succeeded = renders.filter((render) => render.status === 'SUCCEEDED');
  if (succeeded.length === 0) return null;
  return succeeded.reduce((best, item) => (item.version > best.version ? item : best));
}

function totalDuration(project: VideoProjectDto): number {
  return project.scenes.reduce((sum, scene) => sum + scene.durationSeconds, 0);
}

/**
 * HTTP-mode Video library (T047): lists persisted video projects with their manifests and render
 * history, creates projects from approved scripts (FR-VID-001), links into the timeline editor
 * and exposes the latest successful render's download and ADMIN-only deletion.
 */
export function HttpVideosScreen({
  workspaceId,
  isAdmin,
}: {
  workspaceId: string | null;
  isAdmin: boolean;
}) {
  const [videos, setVideos] = useState<VideoProjectDto[]>([]);
  const [scripts, setScripts] = useState<ScriptDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [scriptId, setScriptId] = useState('');
  const [title, setTitle] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!workspaceId) return;
    const [videoList, scriptList] = await Promise.all([
      httpClient.listVideos(),
      httpClient.listScripts(),
    ]);
    setVideos(videoList);
    setScripts(scriptList);
  }, [workspaceId]);

  useEffect(() => {
    if (!workspaceId) return;
    let active = true;
    Promise.all([httpClient.listVideos(), httpClient.listScripts()])
      .then(([videoList, scriptList]) => {
        if (!active) return;
        setVideos(videoList);
        setScripts(scriptList);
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

  const approvedScripts = scripts.filter((script) => script.status === 'APPROVED');
  const effectiveScriptId = scriptId || approvedScripts[0]?.id || '';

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

  async function createProject() {
    if (!effectiveScriptId) {
      setError('Approve a script in Script Studio before creating a video project.');
      return;
    }
    await run('create', async () => {
      const created = await httpClient.createVideo({
        scriptId: effectiveScriptId,
        title: title.trim() || undefined,
      });
      setTitle('');
      return `Created video project “${created.title}”.`;
    });
  }

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Video library</h1>
        <p className="mt-1 text-xs text-muted">
          {videos.length} projects · scene manifests are the rendering source of truth · FFmpeg
          renders with history and retry
        </p>
      </div>
      <Link to="/journey" className="inline-flex h-9 items-center rounded-lg bg-primary px-3.5 text-sm font-medium text-white">Start guided journey</Link>
    </div>
  );

  if (!workspaceId) {
    return (
      <div className="space-y-5">
        {header}
        <Panel className="p-6 text-xs text-muted">
          Select a workspace to manage video projects.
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
          title="Create video project"
          subtitle="Start from an approved script; scenes are derived from the script breakdown"
        />
        <form
          className="grid gap-2.5 p-4 md:grid-cols-[1fr_1fr_auto] md:items-end"
          onSubmit={(event) => {
            event.preventDefault();
            void createProject();
          }}
        >
          <Field label="Approved script">
            <Select
              aria-label="Approved script"
              value={effectiveScriptId}
              onChange={(event) => setScriptId(event.target.value)}
              disabled={approvedScripts.length === 0}
            >
              {approvedScripts.length === 0 ? (
                <option value="">No approved scripts yet — approve one in Script Studio</option>
              ) : null}
              {approvedScripts.map((script) => (
                <option key={script.id} value={script.id}>
                  {script.title}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Title (optional)">
            <Input
              aria-label="Video title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Defaults to the script title"
            />
          </Field>
          <Button
            type="submit"
            variant="primary"
            disabled={busy !== null || approvedScripts.length === 0}
          >
            Create video
          </Button>
        </form>
      </Panel>

      {loading ? (
        <Panel className="px-4 py-10 text-center text-xs text-muted">Loading video projects…</Panel>
      ) : videos.length === 0 ? (
        <Panel className="px-4 py-10 text-center text-xs text-muted">
          No video projects yet — create one from an approved script.
        </Panel>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {videos.map((video) => {
            const ready = latestSuccessful(video.renders);
            const latest = video.renders[0] ?? null;
            return (
              <Panel key={video.id} className="overflow-hidden">
                <div className="flex h-36 items-center justify-center bg-panel2">
                  {ready?.thumbnailAvailable ? (
                    <img
                      src={httpClient.videoThumbnailUrl(video.id)}
                      alt={`${video.title} thumbnail`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-[11px] uppercase tracking-wide text-muted">
                      {video.aspectRatio} · {video.resolution}
                    </span>
                  )}
                </div>
                <div className="space-y-2 p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="truncate text-sm font-semibold">{video.title}</h2>
                    <Badge tone={STATUS_TONE[video.productionStatus]}>
                      {video.productionStatus}
                    </Badge>
                  </div>
                  <div className="text-[11px] text-muted">
                    {video.scenes.length} scenes · {mmss(totalDuration(video))} · {video.aspectRatio}{' '}
                    · {video.resolution} @ {video.fps}fps
                  </div>
                  <div className="text-[11px] text-muted">
                    {latest
                      ? `Latest render v${latest.version}: ${latest.status}`
                      : 'No renders yet'}
                    {latest?.failedReason ? ` — ${latest.failedReason}` : ''}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-line pt-2.5">
                    <Link
                      to={`/editor?video=${video.id}`}
                      aria-label={`Open ${video.title} in the editor`}
                      className={buttonClass('primary', 'sm')}
                    >
                      Open editor
                    </Link>
                    {ready ? (
                      <a
                        href={httpClient.videoDownloadUrl(video.id)}
                        aria-label={`Download ${video.title}`}
                        className="rounded-lg border border-line px-2 py-1 text-[11px] font-medium text-muted transition hover:text-fg"
                      >
                        Download MP4
                      </a>
                    ) : null}
                    {isAdmin ? (
                      deleteConfirmId === video.id ? (
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={busy !== null}
                          aria-label={`Confirm delete ${video.title}`}
                          onClick={() =>
                            void run('delete', async () => {
                              await httpClient.deleteVideo(video.id);
                              setDeleteConfirmId(null);
                              return `Deleted video project “${video.title}”.`;
                            })
                          }
                        >
                          Confirm delete
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy !== null}
                          aria-label={`Delete ${video.title}`}
                          onClick={() => setDeleteConfirmId(video.id)}
                        >
                          Delete
                        </Button>
                      )
                    ) : null}
                  </div>
                </div>
              </Panel>
            );
          })}
        </div>
      )}
    </div>
  );
}

