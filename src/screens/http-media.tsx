import { useCallback, useEffect, useState } from 'react';
import type {
  AudioKindDto,
  JobDto,
  MediaAssetDto,
  MediaKindDto,
  MediaVersionDto,
} from '@/api/contracts';
import { describeHttpError } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import {
  Badge,
  Button,
  Chip,
  Field,
  Input,
  Panel,
  PanelHeader,
  Progress,
  Select,
  Textarea,
} from '@/components/ui';

const KIND_FILTERS: Array<{ value: '' | MediaKindDto; label: string }> = [
  { value: '', label: 'All' },
  { value: 'IMAGE', label: 'Images' },
  { value: 'VIDEO_CLIP', label: 'Clips' },
  { value: 'AUDIO', label: 'Voice' },
  { value: 'MUSIC', label: 'Music' },
  { value: 'SUBTITLE', label: 'Subtitles' },
];

const KIND_LABELS: Record<MediaKindDto, string> = {
  IMAGE: 'Image',
  VIDEO_CLIP: 'Video clip',
  AUDIO: 'Narration',
  MUSIC: 'Music',
  SUBTITLE: 'Subtitles',
};

function formatBytes(value: number): string {
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function formatUsd(value: number): string {
  return `$${value.toFixed(Math.abs(value) < 0.01 ? 4 : 2)}`;
}

function newKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `key-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * HTTP-mode Media library (T039): validated uploads to object storage with provenance/licensing,
 * routed image and audio generation with persisted job progress, immutable version history,
 * regeneration, signed downloads and ADMIN-only deletion. Every datum comes from `/api/v1`.
 */
export function HttpMediaScreen({
  workspaceId,
  isAdmin,
}: {
  workspaceId: string | null;
  isAdmin: boolean;
}) {
  const [assets, setAssets] = useState<MediaAssetDto[]>([]);
  const [filter, setFilter] = useState<'' | MediaKindDto>('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [activeJob, setActiveJob] = useState<JobDto | null>(null);

  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadKey, setUploadKey] = useState(0);
  const [uploadLabel, setUploadLabel] = useState('');
  const [uploadLicense, setUploadLicense] = useState('');
  const [uploadAttribution, setUploadAttribution] = useState('');

  const [imagePrompt, setImagePrompt] = useState('');
  const [imageStyle, setImageStyle] = useState('');

  const [audioKind, setAudioKind] = useState<AudioKindDto>('AUDIO');
  const [audioText, setAudioText] = useState('');
  const [audioPrompt, setAudioPrompt] = useState('');
  const [audioVoice, setAudioVoice] = useState('');
  const [audioLanguage, setAudioLanguage] = useState('');
  const [audioDuration, setAudioDuration] = useState('10');

  const [versionsAssetId, setVersionsAssetId] = useState<string | null>(null);
  const [versions, setVersions] = useState<MediaVersionDto[]>([]);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const loadMedia = useCallback(async () => {
    if (!workspaceId) {
      return;
    }
    const page = await httpClient.listMedia({
      kind: filter || undefined,
      page: 0,
      size: 100,
    });
    setAssets(page.items);
  }, [workspaceId, filter]);

  useEffect(() => {
    if (!workspaceId) {
      return;
    }
    let active = true;
    httpClient
      .listMedia({ kind: filter || undefined, page: 0, size: 100 })
      .then((page) => {
        if (!active) return;
        setAssets(page.items);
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
  }, [workspaceId, filter]);

  async function waitForJob(job: JobDto): Promise<JobDto> {
    let current = job;
    for (
      let attempt = 0;
      attempt < 80 && (current.status === 'QUEUED' || current.status === 'RUNNING');
      attempt += 1
    ) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      current = await httpClient.getJob(job.id);
      setActiveJob(current);
    }
    if (current.status === 'QUEUED' || current.status === 'RUNNING') {
      throw new Error(`Job ${job.jobType} did not finish within 20 seconds. Check job status and retry.`);
    }
    if (current.status === 'CANCELLED') {
      throw new Error(`Job ${job.jobType} was cancelled.`);
    }
    return current;
  }

  async function run(label: string, action: () => Promise<string | void>) {
    setBusy(label);
    setError(null);
    setMessage(null);
    try {
      const result = await action();
      await loadMedia();
      if (result) setMessage(result);
    } catch (err) {
      setError(describeHttpError(err));
    } finally {
      setBusy(null);
    }
  }

  async function upload() {
    if (!uploadFile) {
      setError('Choose a file to upload first.');
      return;
    }
    await run('upload', async () => {
      const asset = await httpClient.uploadMedia({
        file: uploadFile,
        label: uploadLabel.trim() || undefined,
        license: uploadLicense.trim() || undefined,
        attribution: uploadAttribution.trim() || undefined,
      });
      setUploadFile(null);
      setUploadKey((key) => key + 1);
      setUploadLabel('');
      setUploadLicense('');
      setUploadAttribution('');
      return `Uploaded “${asset.label}”.`;
    });
  }

  async function generateImage() {
    if (!imagePrompt.trim()) {
      setError('An image prompt is required.');
      return;
    }
    await run('image', async () => {
      const job = await httpClient.generateImage({
        prompt: imagePrompt.trim(),
        style: imageStyle.trim() || undefined,
        idempotencyKey: newKey(),
      });
      setActiveJob(job);
      const done = await waitForJob(job);
      if (done.status !== 'SUCCEEDED') {
        if (done.status === 'CANCELLED') {
          throw new Error(`Image generation was cancelled.`);
        }
        throw new Error(`Image generation failed: ${done.error ?? 'unknown error'}`);
      }
      return 'Image generated.';
    });
  }

  async function generateAudio() {
    if (audioKind === 'MUSIC' && !audioPrompt.trim()) {
      setError('A music prompt is required.');
      return;
    }
    if (audioKind !== 'MUSIC' && !audioText.trim()) {
      setError('Narration or subtitle text is required.');
      return;
    }
    await run('audio', async () => {
      const duration = Number.parseInt(audioDuration, 10);
      const job = await httpClient.generateAudio({
        kind: audioKind,
        text: audioKind === 'MUSIC' ? undefined : audioText.trim(),
        prompt: audioKind === 'MUSIC' ? audioPrompt.trim() : undefined,
        voice: audioKind === 'AUDIO' ? audioVoice.trim() || undefined : undefined,
        language: audioKind === 'SUBTITLE' ? audioLanguage.trim() || undefined : undefined,
        durationSeconds:
          audioKind === 'MUSIC' && Number.isFinite(duration) && duration > 0 ? duration : undefined,
        idempotencyKey: newKey(),
      });
      setActiveJob(job);
      const done = await waitForJob(job);
      if (done.status !== 'SUCCEEDED') {
        if (done.status === 'CANCELLED') {
          throw new Error(`Audio generation was cancelled.`);
        }
        throw new Error(`Audio generation failed: ${done.error ?? 'unknown error'}`);
      }
      if (audioKind === 'AUDIO') return 'Narration generated.';
      if (audioKind === 'MUSIC') return 'Background music generated.';
      return 'Subtitles generated.';
    });
  }

  async function regenerate(asset: MediaAssetDto) {
    await run('regenerate', async () => {
      const job = await httpClient.regenerateMedia(asset.id, { idempotencyKey: newKey() });
      setActiveJob(job);
      const done = await waitForJob(job);
      if (done.status !== 'SUCCEEDED') {
        if (done.status === 'CANCELLED') {
          throw new Error(`Regeneration was cancelled.`);
        }
        throw new Error(`Regeneration failed: ${done.error ?? 'unknown error'}`);
      }
      return `Regenerated “${asset.label}”.`;
    });
  }

  async function openVersions(asset: MediaAssetDto) {
    setError(null);
    try {
      const list = await httpClient.listMediaVersions(asset.id);
      setVersions(list);
      setVersionsAssetId(asset.id);
    } catch (err) {
      setError(describeHttpError(err));
    }
  }

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Media library</h1>
        <p className="mt-1 text-xs text-muted">
          {assets.length} assets · validated uploads, routed generation, provenance and immutable
          versions
        </p>
      </div>
    </div>
  );

  if (!workspaceId) {
    return (
      <div className="space-y-5">
        {header}
        <Panel className="p-6 text-xs text-muted">
          Select a workspace to manage media assets.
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

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <PanelHeader
            title="Upload media"
            subtitle="PNG/JPEG/GIF/WebP, MP4/MOV/WebM, MP3/WAV/OGG/FLAC/M4A or SRT/VTT"
          />
          <form
            className="space-y-2.5 p-4"
            onSubmit={(event) => {
              event.preventDefault();
              void upload();
            }}
          >
            <Field label="Media file">
              <input
                key={uploadKey}
                type="file"
                aria-label="Media file"
                onChange={(event) => setUploadFile(event.target.files?.[0] ?? null)}
                className="block w-full text-xs text-muted file:mr-3 file:rounded-lg file:border file:border-line file:bg-panel2 file:px-2.5 file:py-1.5 file:text-xs file:text-fg"
              />
            </Field>
            <div className="grid gap-2.5 sm:grid-cols-3">
              <Field label="Label">
                <Input
                  aria-label="Media label"
                  value={uploadLabel}
                  onChange={(event) => setUploadLabel(event.target.value)}
                  placeholder="Optional label"
                />
              </Field>
              <Field label="License">
                <Input
                  aria-label="License"
                  value={uploadLicense}
                  onChange={(event) => setUploadLicense(event.target.value)}
                  placeholder="e.g. CC0-1.0"
                />
              </Field>
              <Field label="Attribution">
                <Input
                  aria-label="Attribution"
                  value={uploadAttribution}
                  onChange={(event) => setUploadAttribution(event.target.value)}
                  placeholder="Optional credit"
                />
              </Field>
            </div>
            <Button type="submit" variant="primary" disabled={busy !== null || !uploadFile}>
              Upload media
            </Button>
          </form>
        </Panel>

        <div className="space-y-4">
          <Panel>
            <PanelHeader
              title="Generate image"
              subtitle="Uses the image model you selected, with a cost check before it runs."
            />
            <form
              className="space-y-2.5 p-4"
              onSubmit={(event) => {
                event.preventDefault();
                void generateImage();
              }}
            >
              <Field label="Image prompt">
                <Textarea
                  aria-label="Image prompt"
                  rows={2}
                  value={imagePrompt}
                  onChange={(event) => setImagePrompt(event.target.value)}
                  placeholder="Describe the scene…"
                />
              </Field>
              <Field label="Style (optional)">
                <Input
                  aria-label="Image style"
                  value={imageStyle}
                  onChange={(event) => setImageStyle(event.target.value)}
                  placeholder="e.g. Cinematic"
                />
              </Field>
              <Button type="submit" variant="primary" disabled={busy !== null}>
                Generate image
              </Button>
            </form>
          </Panel>

          <Panel>
            <PanelHeader title="Generate audio" subtitle="Narration, background music or subtitles" />
            <form
              className="space-y-2.5 p-4"
              onSubmit={(event) => {
                event.preventDefault();
                void generateAudio();
              }}
            >
              <Field label="Audio type">
                <Select
                  aria-label="Audio type"
                  value={audioKind}
                  onChange={(event) => setAudioKind(event.target.value as AudioKindDto)}
                >
                  <option value="AUDIO">Narration</option>
                  <option value="MUSIC">Background music</option>
                  <option value="SUBTITLE">Subtitles</option>
                </Select>
              </Field>
              {audioKind === 'MUSIC' ? (
                <div className="grid gap-2.5 sm:grid-cols-[1fr_140px]">
                  <Field label="Music prompt">
                    <Textarea
                      aria-label="Music prompt"
                      rows={2}
                      value={audioPrompt}
                      onChange={(event) => setAudioPrompt(event.target.value)}
                      placeholder="e.g. Upbeat synth"
                    />
                  </Field>
                  <Field label="Duration (s)">
                    <Input
                      aria-label="Music duration"
                      type="number"
                      min={1}
                      max={300}
                      value={audioDuration}
                      onChange={(event) => setAudioDuration(event.target.value)}
                    />
                  </Field>
                </div>
              ) : (
                <Field label={audioKind === 'AUDIO' ? 'Narration text' : 'Subtitle text'}>
                  <Textarea
                    aria-label="Audio text"
                    rows={2}
                    value={audioText}
                    onChange={(event) => setAudioText(event.target.value)}
                    placeholder={
                      audioKind === 'AUDIO'
                        ? 'Script narration…'
                        : 'Text to time as subtitles…'
                    }
                  />
                </Field>
              )}
              {audioKind === 'AUDIO' ? (
                <Field label="Voice (optional)">
                  <Input
                    aria-label="Voice"
                    value={audioVoice}
                    onChange={(event) => setAudioVoice(event.target.value)}
                    placeholder="e.g. aria"
                  />
                </Field>
              ) : null}
              {audioKind === 'SUBTITLE' ? (
                <Field label="Language (optional)">
                  <Input
                    aria-label="Subtitle language"
                    value={audioLanguage}
                    onChange={(event) => setAudioLanguage(event.target.value)}
                    placeholder="e.g. en"
                  />
                </Field>
              ) : null}
              <Button type="submit" variant="primary" disabled={busy !== null}>
                Generate audio
              </Button>
            </form>
          </Panel>
        </div>
      </div>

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
            <span>{activeJob.message ?? 'Waiting for the provider'}</span>
            <span>{activeJob.progress}%</span>
          </div>
        </Panel>
      ) : null}

      <div className="flex flex-wrap items-center gap-1.5">
        {KIND_FILTERS.map((item) => (
          <Chip
            key={item.value || 'all'}
            active={filter === item.value}
            onClick={() => setFilter(item.value)}
          >
            {item.label}
          </Chip>
        ))}
      </div>

      {versionsAssetId ? (
        <Panel>
          <PanelHeader
            title="Version history"
            subtitle={`Immutable snapshots for ${
              assets.find((item) => item.id === versionsAssetId)?.label ?? 'asset'
            }`}
            action={
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setVersionsAssetId(null);
                  setVersions([]);
                }}
              >
                Close
              </Button>
            }
          />
          <div className="divide-y divide-line">
            {versions.map((version) => (
              <div key={version.id} className="space-y-1 px-4 py-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">v{version.version}</span>
                  <span className="text-muted">
                    {version.contentType} · {formatBytes(version.sizeBytes)} ·{' '}
                    {version.checksumSha256.slice(0, 12)}…
                  </span>
                </div>
                <p className="truncate text-[11px] text-muted">{version.provenance}</p>
              </div>
            ))}
          </div>
        </Panel>
      ) : null}

      {loading ? (
        <Panel className="px-4 py-10 text-center text-xs text-muted">
          Loading media assets…
        </Panel>
      ) : assets.length === 0 ? (
        <Panel className="px-4 py-10 text-center text-xs text-muted">
          No media assets yet — upload a file or generate an image.
        </Panel>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {assets.map((asset) => (
            <Panel key={asset.id} className="overflow-hidden">
              <div className="flex h-36 items-center justify-center bg-panel2">
                {asset.kind === 'IMAGE' ? (
                  <img
                    src={httpClient.mediaDownloadUrl(asset.id)}
                    alt={asset.label}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-[11px] uppercase tracking-wide text-muted">
                    {KIND_LABELS[asset.kind]}
                  </span>
                )}
              </div>
              <div className="space-y-2 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-semibold">{asset.label}</h2>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                      <Badge tone="primary">{KIND_LABELS[asset.kind]}</Badge>
                      <Badge tone={asset.source === 'AI' ? 'violet' : 'neutral'}>
                        {asset.source}
                      </Badge>
                      <Badge tone="neutral">v{asset.currentVersion}</Badge>
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted">
                    {formatUsd(asset.costUsd)} {asset.costType.toLowerCase()}
                  </span>
                </div>
                <p className="line-clamp-2 text-[11px] text-muted">{asset.provenance}</p>
                <div className="flex items-center justify-between text-[11px] text-muted">
                  <span>
                    {formatBytes(asset.sizeBytes)} · {asset.contentType}
                  </span>
                  {asset.durationSeconds != null ? (
                    <span>{asset.durationSeconds}s</span>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 border-t border-line pt-2.5">
                  <a
                    href={httpClient.mediaDownloadUrl(asset.id)}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Download ${asset.label}`}
                    className="rounded-lg border border-line px-2 py-1 text-[11px] font-medium text-muted transition hover:text-fg"
                  >
                    Download
                  </a>
                  <Button
                    size="sm"
                    variant="secondary"
                    aria-label={`Versions for ${asset.label}`}
                    onClick={() => void openVersions(asset)}
                  >
                    Versions
                  </Button>
                  {asset.source === 'AI' ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busy !== null}
                      aria-label={`Regenerate ${asset.label}`}
                      onClick={() => void regenerate(asset)}
                    >
                      Regenerate
                    </Button>
                  ) : null}
                  {isAdmin ? (
                    deleteConfirmId === asset.id ? (
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={busy !== null}
                        aria-label={`Confirm delete ${asset.label}`}
                        onClick={() =>
                          void run('delete', async () => {
                            await httpClient.deleteMedia(asset.id);
                            setDeleteConfirmId(null);
                            if (versionsAssetId === asset.id) {
                              setVersionsAssetId(null);
                              setVersions([]);
                            }
                            return `Deleted “${asset.label}”.`;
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
                        aria-label={`Delete ${asset.label}`}
                        onClick={() => setDeleteConfirmId(asset.id)}
                      >
                        Delete
                      </Button>
                    )
                  ) : null}
                </div>
              </div>
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}
