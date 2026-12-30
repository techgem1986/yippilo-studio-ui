import { ArrowLeft } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type {
  JobDto,
  MediaAssetDto,
  MotionEffectDto,
  RenderQualityDto,
  RenderRecordDto,
  SubtitleStyleDto,
  TransitionKindDto,
  VideoProjectDto,
  VideoSceneDto,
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
  Progress,
  Select,
  Textarea,
  buttonClass,
  type Tone,
} from '@/components/ui';
import { mmss } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useHttpWorkspace } from './http-workspace-context';

const MOTION_OPTIONS: Array<{ value: MotionEffectDto; label: string }> = [
  { value: 'NONE', label: 'None' },
  { value: 'SLOW_ZOOM_IN', label: 'Slow zoom in' },
  { value: 'SLOW_ZOOM_OUT', label: 'Slow zoom out' },
  { value: 'PAN_LEFT', label: 'Pan left' },
  { value: 'PAN_RIGHT', label: 'Pan right' },
];

const TRANSITION_OPTIONS: Array<{ value: TransitionKindDto; label: string }> = [
  { value: 'CUT', label: 'Cut' },
  { value: 'FADE', label: 'Fade' },
  { value: 'WIPE', label: 'Wipe' },
];

const STATUS_TONE: Record<string, Tone> = {
  DRAFT: 'neutral',
  GENERATING: 'primary',
  RENDER_QUEUED: 'primary',
  RENDERING: 'primary',
  READY: 'success',
  FAILED: 'danger',
};

const RENDER_TONE: Record<string, Tone> = {
  QUEUED: 'primary',
  RUNNING: 'primary',
  SUCCEEDED: 'success',
  FAILED: 'danger',
};

type SettingsDraft = {
  aspectRatio: '9:16' | '16:9' | '1:1';
  resolution: '720p' | '1080p';
  fps: 24 | 30;
  subtitleStyle: SubtitleStyleDto;
  brandWatermark: boolean;
  musicTrackId: string;
  narrationTrackId: string;
};

type SceneDraft = {
  duration: string;
  motion: MotionEffectDto;
  transition: TransitionKindDto;
  narration: string;
  subtitle: string;
};

function latestSuccessful(renders: RenderRecordDto[]): RenderRecordDto | null {
  const succeeded = renders.filter((render) => render.status === 'SUCCEEDED');
  if (succeeded.length === 0) return null;
  return succeeded.reduce((best, item) => (item.version > best.version ? item : best));
}

/**
 * HTTP-mode Video Editor (T047): timeline manifest editing, render settings, media asset rail,
 * FFmpeg render queueing with persisted job progress, preview/download and render history/retry.
 */
export function HttpEditorScreen() {
  const { activeWorkspaceId } = useHttpWorkspace();
  const [params] = useSearchParams();
  const paramVideoId = params.get('video');

  const [videos, setVideos] = useState<VideoProjectDto[]>([]);
  const [media, setMedia] = useState<MediaAssetDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [selectedSceneId, setSelectedSceneId] = useState<string | null>(null);
  const [activeJob, setActiveJob] = useState<JobDto | null>(null);
  const [quality, setQuality] = useState<RenderQualityDto>('STANDARD');
  const [assetTab, setAssetTab] = useState<'IMAGE' | 'VIDEO_CLIP'>('IMAGE');
  const [settingsDraft, setSettingsDraft] = useState<{ key: string; values: SettingsDraft } | null>(
    null,
  );
  const [sceneDraftState, setSceneDraftState] = useState<{
    key: string;
    values: SceneDraft;
  } | null>(null);

  useEffect(() => {
    if (!activeWorkspaceId) return;
    let active = true;
    Promise.all([httpClient.listVideos(), httpClient.listMedia({ page: 0, size: 100 })])
      .then(([videoList, mediaPage]) => {
        if (!active) return;
        setVideos(videoList);
        setMedia(mediaPage.items);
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
  }, [activeWorkspaceId]);

  const project = useMemo(() => {
    const id = paramVideoId ?? videos[0]?.id;
    return videos.find((item) => item.id === id) ?? null;
  }, [videos, paramVideoId]);

  const scenes = useMemo(() => project?.scenes ?? [], [project]);
  const selectedScene = scenes.find((scene) => scene.id === selectedSceneId) ?? scenes[0] ?? null;

  // Drafts are keyed by the persisted snapshot: editing updates the keyed draft, while any saved
  // project/scene change re-derives the draft from the persisted values (no effect-synced state).
  const settingsKey = project ? `${project.id}:${project.updatedAt}` : '';
  const settings: SettingsDraft = project
    ? settingsDraft && settingsDraft.key === settingsKey
      ? settingsDraft.values
      : {
          aspectRatio: project.aspectRatio,
          resolution: project.resolution,
          fps: project.fps as 24 | 30,
          subtitleStyle: project.subtitleStyle,
          brandWatermark: project.brandWatermark,
          musicTrackId: project.musicTrackId ?? '',
          narrationTrackId: project.narrationTrackId ?? '',
        }
    : {
        aspectRatio: '9:16',
        resolution: '1080p',
        fps: 30,
        subtitleStyle: 'CAPTION_BLOCK',
        brandWatermark: false,
        musicTrackId: '',
        narrationTrackId: '',
      };
  const setSettings = (next: SettingsDraft) =>
    setSettingsDraft({ key: settingsKey, values: next });

  const sceneKey = selectedScene
    ? `${selectedScene.id}:${selectedScene.durationSeconds}:${selectedScene.motionEffect}:${selectedScene.transition}:${selectedScene.narration}:${selectedScene.subtitle}`
    : '';
  const sceneDraft: SceneDraft = selectedScene
    ? sceneDraftState && sceneDraftState.key === sceneKey
      ? sceneDraftState.values
      : {
          duration: String(selectedScene.durationSeconds),
          motion: selectedScene.motionEffect,
          transition: selectedScene.transition,
          narration: selectedScene.narration,
          subtitle: selectedScene.subtitle,
        }
    : { duration: '5', motion: 'NONE', transition: 'CUT', narration: '', subtitle: '' };
  const setSceneDraft = (next: SceneDraft) =>
    setSceneDraftState({ key: sceneKey, values: next });

  const totalDuration = scenes.reduce((sum, scene) => sum + scene.durationSeconds, 0);
  const readyRender = project ? latestSuccessful(project.renders) : null;
  const railAssets = media.filter((asset) => asset.kind === assetTab);
  const musicAssets = media.filter((asset) => asset.kind === 'MUSIC' || asset.kind === 'AUDIO');
  const narrationAssets = media.filter((asset) => asset.kind === 'AUDIO');
  const assetLabel = (assetId: string | null | undefined) =>
    assetId ? (media.find((asset) => asset.id === assetId)?.label ?? 'Unknown asset') : 'No asset';

  function replaceProject(updated: VideoProjectDto) {
    setVideos((list) => list.map((item) => (item.id === updated.id ? updated : item)));
  }

  async function refreshProject() {
    if (!project) return;
    const updated = await httpClient.getVideo(project.id);
    replaceProject(updated);
  }

  async function waitForJob(job: JobDto): Promise<JobDto> {
    let current = job;
    for (
      let attempt = 0;
      attempt < 240 && (current.status === 'QUEUED' || current.status === 'RUNNING');
      attempt += 1
    ) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      current = await httpClient.getJob(job.id);
      setActiveJob(current);
    }
    return current;
  }

  async function run(label: string, action: () => Promise<string | void>) {
    setBusy(label);
    setError(null);
    setMessage(null);
    try {
      const result = await action();
      if (result) setMessage(result);
    } catch (err) {
      setError(describeHttpError(err));
    } finally {
      setBusy(null);
    }
  }

  async function saveSettings() {
    if (!project) return;
    await run('settings', async () => {
      const updated = await httpClient.updateVideo(project.id, {
        aspectRatio: settings.aspectRatio,
        resolution: settings.resolution,
        fps: settings.fps,
        subtitleStyle: settings.subtitleStyle,
        brandWatermark: settings.brandWatermark,
        musicTrackId: settings.musicTrackId || undefined,
        clearMusicTrack: !settings.musicTrackId,
        narrationTrackId: settings.narrationTrackId || undefined,
        clearNarrationTrack: !settings.narrationTrackId,
      });
      replaceProject(updated);
      return 'Settings saved.';
    });
  }

  async function saveScene() {
    if (!project || !selectedScene) return;
    await run('scene', async () => {
      const duration = Number.parseFloat(sceneDraft.duration);
      if (!Number.isFinite(duration) || duration < 0.5 || duration > 600) {
        throw new Error('Scene duration must be between 0.5 and 600 seconds.');
      }
      const updated = await httpClient.updateVideoScene(project.id, selectedScene.id, {
        durationSeconds: duration,
        motionEffect: sceneDraft.motion,
        transition: sceneDraft.transition,
        narration: sceneDraft.narration,
        subtitle: sceneDraft.subtitle,
      });
      replaceProject(updated);
      return 'Scene saved.';
    });
  }

  async function assignAsset(asset: MediaAssetDto) {
    if (!project || !selectedScene) return;
    await run('asset', async () => {
      const updated = await httpClient.updateVideoScene(project.id, selectedScene.id, {
        assetId: asset.id,
      });
      replaceProject(updated);
      return `Scene asset set to “${asset.label}”.`;
    });
  }

  async function moveScene(scene: VideoSceneDto, direction: -1 | 1) {
    if (!project) return;
    const index = scenes.findIndex((item) => item.id === scene.id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= scenes.length) return;
    const ids = scenes.map((item) => item.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    await run('reorder', async () => {
      const updated = await httpClient.reorderVideoScenes(project.id, { sceneIds: ids });
      replaceProject(updated);
      return 'Scenes reordered.';
    });
  }

  async function addScene() {
    if (!project) return;
    const asset = railAssets[0];
    if (!asset) {
      setError('Upload or generate media in the Media library first.');
      return;
    }
    await run('add-scene', async () => {
      const updated = await httpClient.addVideoScene(project.id, {
        assetId: asset.id,
        durationSeconds: 5,
        subtitle: asset.label,
      });
      replaceProject(updated);
      const added = updated.scenes[updated.scenes.length - 1];
      if (added) setSelectedSceneId(added.id);
      return 'Scene added.';
    });
  }

  async function removeScene(scene: VideoSceneDto) {
    if (!project) return;
    if (scenes.length <= 1) {
      setError('A timeline must keep at least one scene.');
      return;
    }
    await run('remove-scene', async () => {
      const updated = await httpClient.deleteVideoScene(project.id, scene.id);
      replaceProject(updated);
      if (selectedSceneId === scene.id) {
        setSelectedSceneId(updated.scenes[0]?.id ?? null);
      }
      return 'Scene removed.';
    });
  }

  async function renderVideo() {
    if (!project) return;
    await run('render', async () => {
      const job = await httpClient.renderVideo(project.id, { quality });
      setActiveJob(job);
      const done = await waitForJob(job);
      await refreshProject();
      if (done.status === 'FAILED') {
        throw new Error(`Render failed: ${done.error ?? 'unknown error'}`);
      }
      if (done.status === 'QUEUED' || done.status === 'RUNNING') {
        return 'Render is still running in the background. Reload the editor later to see the result.';
      }
      return 'Render finished.';
    });
  }

  async function retryRender(render: RenderRecordDto) {
    if (!project) return;
    await run('retry', async () => {
      const job = await httpClient.retryVideoRender(project.id, render.id);
      setActiveJob(job);
      const done = await waitForJob(job);
      await refreshProject();
      if (done.status === 'FAILED') {
        throw new Error(`Retry failed: ${done.error ?? 'unknown error'}`);
      }
      if (done.status === 'QUEUED' || done.status === 'RUNNING') {
        return 'Retry is still running in the background. Reload the editor later to see the result.';
      }
      return `Retry v${render.version} finished.`;
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link to="/videos" aria-label="Back to video library" className={buttonClass('ghost', 'icon', 'shrink-0')}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-semibold tracking-tight">Video editor</h1>
          {project ? (
            <>
              <h2 className="mt-0.5 truncate text-sm font-medium">{project.title}</h2>
              <div className="truncate text-[11px] text-muted">
                {project.scenes.length} scenes · {mmss(totalDuration)} · {project.aspectRatio} ·{' '}
                {project.resolution} @ {project.fps}fps · manifest rev {project.manifestRevision}
              </div>
            </>
          ) : null}
        </div>
        {project ? (
          <Badge tone={STATUS_TONE[project.productionStatus] ?? 'neutral'}>
            {project.productionStatus}
          </Badge>
        ) : null}
        {project && params.get('journey') === '1' ? <Link className="text-sm text-primary underline" to={`/journey?video=${encodeURIComponent(project.id)}&visuals=${params.get('visuals') === 'VIDEO_CLIP' ? 'VIDEO_CLIP' : 'IMAGE'}`}>Return to journey</Link> : null}
      </div>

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

      {activeJob ? (
        <Panel className="p-4">
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="font-semibold">Job {activeJob.jobType}</span>
            <Badge
              tone={
                activeJob.status === 'SUCCEEDED'
                  ? 'success'
                  : activeJob.status === 'FAILED'
                    ? 'danger'
                    : 'primary'
              }
            >
              {activeJob.status}
            </Badge>
          </div>
          <Progress value={activeJob.progress} className="mt-2" />
          <div className="mt-1 flex justify-between text-[11px] text-muted">
            <span>{activeJob.message ?? 'Waiting for the render worker'}</span>
            <span>{activeJob.progress}%</span>
          </div>
        </Panel>
      ) : null}

      {loading ? (
        <Panel className="px-4 py-10 text-center text-xs text-muted">Loading editor…</Panel>
      ) : !project ? (
        <Panel className="px-6 py-12 text-center text-sm text-muted">
          No video project found — create one from an approved script in the{' '}
          <Link to="/videos" className="text-primary underline">
            video library
          </Link>
          .
        </Panel>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[230px_minmax(0,1fr)_300px]">
          <Panel className="flex max-h-[760px] flex-col overflow-hidden">
            <PanelHeader
              title="Timeline"
              subtitle={`${scenes.length} scenes · ${mmss(totalDuration)}`}
            />
            <div className="flex-1 space-y-1.5 overflow-y-auto p-2.5">
              {scenes.map((scene, index) => (
                <div
                  key={scene.id}
                  className={cn(
                    'rounded-lg border px-2.5 py-2 text-xs transition',
                    selectedScene?.id === scene.id
                      ? 'border-primary/60 bg-primary/10'
                      : 'border-line bg-panel2',
                  )}
                >
                  <button
                    aria-label={`Select scene ${scene.sceneNumber}`}
                    className="block w-full text-left"
                    onClick={() => setSelectedSceneId(scene.id)}
                  >
                    <div className="font-semibold">Scene {scene.sceneNumber}</div>
                    <div className="mt-0.5 text-[11px] text-muted">
                      {scene.durationSeconds}s · {scene.visualType} · {assetLabel(scene.assetId)}
                    </div>
                  </button>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Move scene ${scene.sceneNumber} up`}
                      disabled={busy !== null || index === 0}
                      onClick={() => void moveScene(scene, -1)}
                    >
                      ↑
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Move scene ${scene.sceneNumber} down`}
                      disabled={busy !== null || index === scenes.length - 1}
                      onClick={() => void moveScene(scene, 1)}
                    >
                      ↓
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Remove scene ${scene.sceneNumber}`}
                      disabled={busy !== null || scenes.length <= 1}
                      onClick={() => void removeScene(scene)}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-line p-2.5">
              <Button
                size="sm"
                variant="secondary"
                className="w-full justify-center"
                disabled={busy !== null}
                onClick={() => void addScene()}
              >
                Add scene from library
              </Button>
            </div>
          </Panel>

          <div className="space-y-4">
            <Panel>
              <PanelHeader
                title="Render & preview"
                subtitle="FFmpeg renders the manifest with the selected quality preset"
                action={
                  <div className="flex items-center gap-2">
                    <Select
                      aria-label="Render quality"
                      value={quality}
                      onChange={(event) => setQuality(event.target.value as RenderQualityDto)}
                      className="h-8 w-28 text-xs"
                    >
                      <option value="DRAFT">Draft</option>
                      <option value="STANDARD">Standard</option>
                      <option value="HIGH">High</option>
                    </Select>
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={busy !== null || project.scenes.length === 0}
                      onClick={() => void renderVideo()}
                    >
                      Render video
                    </Button>
                  </div>
                }
              />
              <div className="p-4">
                {readyRender ? (
                  <div className="space-y-2.5">
                    <video
                      key={`${readyRender.id}-${project.updatedAt}`}
                      aria-label="Video preview"
                      controls
                      src={httpClient.videoPreviewUrl(project.id)}
                      poster={
                        readyRender.thumbnailAvailable
                          ? httpClient.videoThumbnailUrl(project.id)
                          : undefined
                      }
                      className="max-h-80 w-full rounded-lg border border-line bg-black"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
                      <span>
                        Render v{readyRender.version} · {readyRender.resolution} ·{' '}
                        {readyRender.quality} ·{' '}
                        {readyRender.durationSeconds != null
                          ? `${readyRender.durationSeconds.toFixed(1)}s`
                          : '—'}{' '}
                        · {readyRender.sizeMb != null ? `${readyRender.sizeMb} MB` : '—'}
                      </span>
                      <a
                        href={httpClient.videoDownloadUrl(project.id)}
                        aria-label="Download MP4"
                        className="rounded-lg border border-line px-2 py-1 font-medium text-muted transition hover:text-fg"
                      >
                        Download MP4
                      </a>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted">
                    No successful render yet — assign an asset to every scene and click Render video.
                  </p>
                )}
              </div>
            </Panel>

            <Panel>
              <PanelHeader
                title={selectedScene ? `Scene ${selectedScene.sceneNumber}` : 'Scene'}
                subtitle="Duration, motion, transition, subtitle and narration are saved to the manifest"
              />
              {selectedScene ? (
                <form
                  className="space-y-2.5 p-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void saveScene();
                  }}
                >
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    <Field label="Duration (s)">
                      <Input
                        aria-label="Scene duration"
                        type="number"
                        min={0.5}
                        max={600}
                        step={0.5}
                        value={sceneDraft.duration}
                        onChange={(event) =>
                          setSceneDraft({ ...sceneDraft, duration: event.target.value })
                        }
                      />
                    </Field>
                    <Field label="Motion effect">
                      <Select
                        aria-label="Motion effect"
                        value={sceneDraft.motion}
                        onChange={(event) =>
                          setSceneDraft({
                            ...sceneDraft,
                            motion: event.target.value as MotionEffectDto,
                          })
                        }
                      >
                        {MOTION_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Transition to next" hint="Between this scene and the next">
                      <Select
                        aria-label="Transition"
                        value={sceneDraft.transition}
                        onChange={(event) =>
                          setSceneDraft({
                            ...sceneDraft,
                            transition: event.target.value as TransitionKindDto,
                          })
                        }
                      >
                        {TRANSITION_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  </div>
                  <Field label="Narration">
                    <Textarea
                      aria-label="Scene narration"
                      rows={2}
                      value={sceneDraft.narration}
                      onChange={(event) =>
                        setSceneDraft({ ...sceneDraft, narration: event.target.value })
                      }
                    />
                  </Field>
                  <Field label="Subtitle (burned into the render)">
                    <Textarea
                      aria-label="Scene subtitle"
                      rows={2}
                      value={sceneDraft.subtitle}
                      onChange={(event) =>
                        setSceneDraft({ ...sceneDraft, subtitle: event.target.value })
                      }
                    />
                  </Field>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="submit" variant="primary" disabled={busy !== null}>
                      Save scene
                    </Button>
                    <span className="text-[11px] text-muted">
                      Asset: {assetLabel(selectedScene.assetId)} ({selectedScene.visualType})
                    </span>
                  </div>
                </form>
              ) : (
                <p className="p-4 text-xs text-muted">Select a scene in the timeline.</p>
              )}
            </Panel>
            <Panel>
              <PanelHeader
                title="Project settings"
                subtitle="Aspect ratio, resolution, fps, subtitle style, watermark and audio tracks"
              />
              <form
                className="space-y-2.5 p-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  void saveSettings();
                }}
              >
                <div className="grid gap-2.5 sm:grid-cols-4">
                  <Field label="Aspect ratio">
                    <Select
                      aria-label="Aspect ratio"
                      value={settings.aspectRatio}
                      onChange={(event) =>
                        setSettings({
                          ...settings,
                          aspectRatio: event.target.value as SettingsDraft['aspectRatio'],
                        })
                      }
                    >
                      <option value="9:16">9:16 portrait</option>
                      <option value="16:9">16:9 landscape</option>
                      <option value="1:1">1:1 square</option>
                    </Select>
                  </Field>
                  <Field label="Resolution">
                    <Select
                      aria-label="Resolution"
                      value={settings.resolution}
                      onChange={(event) =>
                        setSettings({
                          ...settings,
                          resolution: event.target.value as SettingsDraft['resolution'],
                        })
                      }
                    >
                      <option value="720p">720p</option>
                      <option value="1080p">1080p</option>
                    </Select>
                  </Field>
                  <Field label="FPS">
                    <Select
                      aria-label="FPS"
                      value={String(settings.fps)}
                      onChange={(event) =>
                        setSettings({ ...settings, fps: Number(event.target.value) as 24 | 30 })
                      }
                    >
                      <option value="24">24</option>
                      <option value="30">30</option>
                    </Select>
                  </Field>
                  <Field label="Subtitle style">
                    <Select
                      aria-label="Subtitle style"
                      value={settings.subtitleStyle}
                      onChange={(event) =>
                        setSettings({
                          ...settings,
                          subtitleStyle: event.target.value as SubtitleStyleDto,
                        })
                      }
                    >
                      <option value="CAPTION_BLOCK">Caption block</option>
                      <option value="WORD_BY_WORD">Word by word</option>
                    </Select>
                  </Field>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <Field label="Background music">
                    <Select
                      aria-label="Music track"
                      value={settings.musicTrackId}
                      onChange={(event) =>
                        setSettings({ ...settings, musicTrackId: event.target.value })
                      }
                    >
                      <option value="">No music</option>
                      {musicAssets.map((asset) => (
                        <option key={asset.id} value={asset.id}>
                          {asset.label} ({asset.kind})
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Voiceover narration">
                    <Select
                      aria-label="Narration track"
                      value={settings.narrationTrackId}
                      onChange={(event) =>
                        setSettings({ ...settings, narrationTrackId: event.target.value })
                      }
                    >
                      <option value="">No narration</option>
                      {narrationAssets.map((asset) => (
                        <option key={asset.id} value={asset.id}>
                          {asset.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-2 text-xs text-muted">
                    <input
                      type="checkbox"
                      aria-label="Brand watermark"
                      checked={settings.brandWatermark}
                      onChange={(event) =>
                        setSettings({ ...settings, brandWatermark: event.target.checked })
                      }
                    />
                    Brand watermark
                  </label>
                  <Button type="submit" variant="primary" disabled={busy !== null}>
                    Save settings
                  </Button>
                </div>
              </form>
            </Panel>

            <Panel>
              <PanelHeader
                title="Render history"
                subtitle="Immutable attempts; failed renders can be retried safely"
              />
              {project.renders.length === 0 ? (
                <p className="p-4 text-xs text-muted">No renders yet.</p>
              ) : (
                <div className="divide-y divide-line">
                  {project.renders.map((render) => (
                    <div
                      key={render.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">v{render.version}</span>
                          <Badge tone={RENDER_TONE[render.status] ?? 'neutral'}>
                            {render.status}
                          </Badge>
                          <span className="text-muted">
                            {render.quality} · {render.resolution} · {render.fps}fps
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-muted">
                          rev {render.manifestRevision}
                          {render.durationSeconds != null
                            ? ` · ${render.durationSeconds.toFixed(1)}s`
                            : ''}
                          {render.sizeMb != null ? ` · ${render.sizeMb} MB` : ''}
                          {render.retriedFromRenderId ? ' · retry' : ''}
                          {render.failedReason ? ` · ${render.failedReason}` : ''}
                        </div>
                      </div>
                      {render.status === 'FAILED' ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={busy !== null}
                          aria-label={`Retry render v${render.version}`}
                          onClick={() => void retryRender(render)}
                        >
                          Retry
                        </Button>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>

          <Panel className="flex max-h-[760px] flex-col overflow-hidden">
            <PanelHeader
              title="Media assets"
              subtitle="Click an asset to assign it to the selected scene"
              action={
                <Link to="/media" className="text-[11px] text-primary underline">
                  Media library
                </Link>
              }
            />
            <div className="flex gap-1 border-b border-line p-2">
              {(['IMAGE', 'VIDEO_CLIP'] as const).map((kind) => (
                <Button
                  key={kind}
                  size="sm"
                  variant={assetTab === kind ? 'primary' : 'ghost'}
                  className="flex-1 justify-center"
                  onClick={() => setAssetTab(kind)}
                >
                  {kind === 'IMAGE' ? 'Images' : 'Clips'}
                </Button>
              ))}
            </div>
            <div className="flex-1 overflow-y-auto p-2.5">
              {railAssets.length === 0 ? (
                <p className="px-1 py-6 text-center text-[11px] text-muted">
                  No {assetTab === 'IMAGE' ? 'images' : 'clips'} in this workspace — upload or
                  generate them in the Media library.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {railAssets.map((asset) => (
                    <button
                      key={asset.id}
                      aria-label={`Use asset ${asset.label}`}
                      title={asset.label}
                      className="overflow-hidden rounded-lg border border-line bg-panel2 text-left transition hover:border-primary/60"
                      onClick={() => void assignAsset(asset)}
                    >
                      <div className="flex h-16 items-center justify-center text-[10px] uppercase tracking-wide text-muted">
                        {asset.kind === 'IMAGE' ? (
                          <img
                            src={httpClient.mediaDownloadUrl(asset.id)}
                            alt={asset.label}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          'Video clip'
                        )}
                      </div>
                      <div className="truncate px-1.5 py-1 text-[10px] text-muted">{asset.label}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </Panel>

        </div>
      )}
    </div>
  );
}

