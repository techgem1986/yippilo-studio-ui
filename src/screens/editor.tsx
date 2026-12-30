import { ArrowLeft, Play, Plus, Square } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '@/api/client';
import { Inspector } from '@/components/editor/inspector';
import { RenderCard } from '@/components/editor/render-card';
import { Timeline } from '@/components/editor/timeline';
import { Badge, Button, Panel, buttonClass } from '@/components/ui';
import { PRODUCTION_STATUS_LABELS, PRODUCTION_TONE } from '@/data/labels';
import type { AssetKind } from '@/data/types';
import { mmss } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useApp } from '@/store/app-context';

export function EditorScreen() {
  const { db, act } = useApp();
  const [params] = useSearchParams();
  const videoId = params.get('video') ?? db.videos[0]?.id ?? '';
  const video = db.videos.find((v) => v.id === videoId) ?? db.videos[0];

  const [playing, setPlaying] = useState(false);
  const [playhead, setPlayhead] = useState(0);
  const [assetTab, setAssetTab] = useState<AssetKind>('IMAGE');
  const [selectedId, setSelectedId] = useState(video?.activeSceneId ?? '');

  const total = useMemo(() => video?.scenes.reduce((s, sc) => s + sc.durationSeconds, 0) ?? 0, [video]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setPlayhead((p) => (p + 0.25 >= total ? 0 : p + 0.25)), 250);
    return () => window.clearInterval(timer);
  }, [playing, total]);

  if (!video) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-semibold tracking-tight">Video editor</h1>
        <Panel className="px-6 py-16 text-center text-sm text-muted">No video projects yet — create one from an approved script.</Panel>
      </div>
    );
  }

  const sceneAt = (t: number) => {
    let acc = 0;
    for (const sc of video.scenes) {
      if (t < acc + sc.durationSeconds) return sc;
      acc += sc.durationSeconds;
    }
    return video.scenes[video.scenes.length - 1];
  };

  const selectedScene = video.scenes.find((s) => s.id === selectedId) ?? video.scenes[0];
  const previewScene = playing ? sceneAt(playhead) : selectedScene;
  const previewAsset = db.assets.find((a) => a.id === previewScene?.assetId);
  const assets = db.assets.filter((a) => a.kind === assetTab);

  const selectScene = (sceneId: string) => {
    const index = video.scenes.findIndex((s) => s.id === sceneId);
    setPlayhead(video.scenes.slice(0, Math.max(0, index)).reduce((s, sc) => s + sc.durationSeconds, 0));
    setPlaying(false);
    setSelectedId(sceneId);
  };

  const latestRender = video.renders[video.renders.length - 1];
  const renderJob = db.jobs.find((j) => j.jobType === 'VIDEO_RENDER' && j.entityId === latestRender?.id);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link to="/videos" aria-label="Back to video library" className={buttonClass('ghost', 'icon', 'shrink-0')}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-semibold tracking-tight">Video editor</h1>
          <div className="truncate text-sm font-medium">{video.title}</div>
          <div className="truncate text-[11px] text-muted">
            {video.scenes.length} scenes · {mmss(total)} · {video.aspectRatio} · {video.resolution} @ {video.fps}fps
          </div>
        </div>
        <Badge tone={PRODUCTION_TONE[video.productionStatus]}>{PRODUCTION_STATUS_LABELS[video.productionStatus]}</Badge>
        {params.get('journey') === '1' ? <Link className="text-sm text-primary underline" to={`/journey?video=${encodeURIComponent(video.id)}&visuals=${params.get('visuals') === 'VIDEO_CLIP' ? 'VIDEO_CLIP' : 'IMAGE'}`}>Return to journey</Link> : null}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[248px_minmax(0,1fr)_320px]">
        <Panel className="flex min-w-0 max-h-[720px] flex-col overflow-hidden">
          <div className="flex items-center gap-1 border-b border-line p-2">
            {(['IMAGE', 'VIDEO_CLIP', 'AUDIO', 'MUSIC'] as AssetKind[]).map((kind) => (
              <button
                key={kind}
                onClick={() => setAssetTab(kind)}
                className={cn(
                  'flex-1 rounded-md px-1.5 py-1.5 text-[10px] font-semibold uppercase tracking-wide transition',
                  assetTab === kind ? 'bg-panel2 text-fg' : 'text-muted hover:text-fg',
                )}
              >
                {kind === 'VIDEO_CLIP' ? 'Clips' : kind === 'AUDIO' ? 'Voice' : kind === 'MUSIC' ? 'Music' : 'Images'}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2 overflow-y-auto p-2.5">
            {assets.map((asset) => (
              <button
                key={asset.id}
                onClick={() =>
                  act('add-scene', async () => {
                    if (asset.kind === 'MUSIC') await api.videos.updateSettings(video.id, { musicTrackId: asset.id });
                    else await api.videos.addScene(video.id, asset.id);
                  })
                }
                className="group overflow-hidden rounded-lg border border-line text-left transition hover:border-primary/50"
                title={`${asset.label} — click to add to the timeline`}
              >
                <span className="block h-14 w-full" style={{ background: asset.gradient }} />
                <span className="flex items-center justify-between gap-1 px-1.5 py-1">
                  <span className="truncate text-[10px] text-muted">{asset.label}</span>
                  <Plus className="h-3 w-3 shrink-0 text-primary opacity-0 transition group-hover:opacity-100" />
                </span>
              </button>
            ))}
            {assets.length === 0 ? <div className="col-span-2 py-6 text-center text-[11px] text-muted">No {assetTab.toLowerCase()} assets yet.</div> : null}
          </div>
        </Panel>

        <div className="min-w-0 space-y-4">
          <Panel className="stage-backdrop flex flex-col items-center gap-3 px-4 py-5">
            <div
              className={cn(
                'relative w-full overflow-hidden rounded-2xl border border-line shadow-pop',
                video.aspectRatio === '9:16' ? 'aspect-[9/16] max-w-[220px]' : video.aspectRatio === '1:1' ? 'aspect-square max-w-[320px]' : 'aspect-video max-w-[520px]',
              )}
            >
              <div className="absolute inset-0" style={{ background: previewAsset?.gradient ?? video.accent }} />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20" />
              {video.brandWatermark ? (
                <div className="absolute right-3 top-3 rounded-md bg-black/50 px-1.5 py-0.5 text-[9px] font-semibold tracking-widest text-white/80">YIPPILO</div>
              ) : null}
              <div className="absolute bottom-8 left-3 right-3">
                <span className="inline-block rounded-md bg-black/70 px-2 py-1 text-[11px] font-medium leading-snug text-white">{previewScene?.subtitle}</span>
              </div>
              <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between font-mono text-[10px] text-white/70">
                <span>{mmss(playhead)}</span>
                <span>{mmss(total)}</span>
              </div>
            </div>

            <div className="flex w-full max-w-[460px] items-center gap-3">
              <Button variant="ghost" size="icon" onClick={() => setPlaying((p) => !p)} title={playing ? 'Pause' : 'Play'} aria-label={playing ? 'Pause preview' : 'Play preview'}>
                {playing ? <Square className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </Button>
              <input
                type="range"
                aria-label="Playhead"
                className="rf-range min-w-0 flex-1"
                min={0}
                max={Math.max(1, total)}
                step={0.25}
                value={playhead}
                onChange={(e) => {
                  setPlaying(false);
                  setPlayhead(Number(e.target.value));
                }}
              />
              <span className="w-20 text-right font-mono text-[11px] text-muted">
                {mmss(playhead)} / {mmss(total)}
              </span>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-muted">
              {[video.aspectRatio, video.resolution, `${video.fps} fps`, `scene ${previewScene?.sceneNumber}`].map((chip) => (
                <span key={chip} className="rounded-md border border-line bg-panel2 px-2 py-1">
                  {chip}
                </span>
              ))}
            </div>
          </Panel>

          <Timeline video={video} playhead={playhead} onSelect={selectScene} />
        </div>


        <div className="min-w-0 space-y-4">
          <Inspector video={video} scene={selectedScene} />
          <RenderCard video={video} renderJob={renderJob} latestRender={latestRender} />
        </div>
      </div>
    </div>
  );
}
