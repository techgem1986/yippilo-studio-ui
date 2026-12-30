import { Film, Music, Type } from 'lucide-react';
import type { ReactNode } from 'react';
import { Panel, PanelHeader } from '@/components/ui';
import type { VideoProject } from '@/data/types';
import { mmss } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useApp } from '@/store/app-context';

/** Deterministic pseudo-waveform so the audio track looks alive without a real audio file. */
const waveform = (seed: number, bars = 80) =>
  Array.from({ length: bars }, (_, i) => 22 + ((Math.sin((i + seed) * 1.7) + Math.sin((i + seed) * 0.6)) * 0.5 + 0.5) * 70);

export function Timeline({ video, playhead, onSelect }: { video: VideoProject; playhead: number; onSelect: (sceneId: string) => void }) {
  const { db } = useApp();
  const total = Math.max(1, video.scenes.reduce((s, sc) => s + sc.durationSeconds, 0));
  const pct = (seconds: number) => `${(seconds / total) * 100}%`;

  return (
    <Panel className="min-w-0 overflow-hidden">
      <PanelHeader title="Timeline" subtitle="Click a scene to edit it" action={<span className="font-mono text-[11px] text-muted">{mmss(total)}</span>} />

      <div className="overflow-x-auto">
      <div className="relative px-3 py-3">
        <div className="mb-2 flex items-center justify-between pl-[72px] font-mono text-[10px] text-muted">
          {[0, 0.25, 0.5, 0.75, 1].map((t) => (
            <span key={t}>{mmss(total * t)}</span>
          ))}
        </div>

        <div className="space-y-2">
          <Track label="Video" icon={<Film className="h-3 w-3" />}>
            <div className="flex h-14 gap-1">
              {video.scenes.map((scene, i) => {
                const asset = db.assets.find((a) => a.id === scene.assetId);
                const active = scene.id === video.activeSceneId;
                return (
                  <button
                    key={scene.id}
                    onClick={() => onSelect(scene.id)}
                    style={{ width: pct(scene.durationSeconds), background: asset?.gradient ?? video.accent }}
                    className={cn('relative flex h-full flex-col justify-between overflow-hidden rounded-md border px-1.5 py-1 text-left transition', active ? 'border-primary ring-1 ring-primary/60' : 'border-line hover:border-primary/50')}
                    title={`Scene ${scene.sceneNumber} · ${scene.durationSeconds}s · ${scene.motionEffect}`}
                  >
                    <span className="flex items-center justify-between text-[9px] font-semibold uppercase tracking-wide text-white/90">
                      <span>S{scene.sceneNumber}</span>
                      <span>{scene.visualType === 'VIDEO' ? 'CLIP' : 'IMG'}</span>
                    </span>
                    <span className="truncate text-[9px] text-white/70">{asset?.label ?? 'asset'}</span>
                    {i < video.scenes.length - 1 ? (
                      <span className="absolute -right-1.5 top-1/2 z-10 grid h-4 w-4 -translate-y-1/2 place-items-center rounded-full border border-line bg-panel text-[7px] font-bold text-muted">
                        {scene.transition === 'CUT' ? '|' : scene.transition === 'FADE' ? '≈' : '»'}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </Track>

          <Track label="Overlay" icon={<Type className="h-3 w-3" />}>
            <div className="relative h-8 rounded-md border border-line bg-panel2">
              {video.brandWatermark ? (
                <div className="absolute left-2 top-1/2 -translate-y-1/2 rounded bg-violet/25 px-2 py-0.5 text-[9px] text-violet">brand watermark</div>
              ) : null}
              <div className="absolute left-1/3 top-1/2 -translate-y-1/2 rounded bg-primary/25 px-2 py-0.5 text-[9px] text-primary">title card</div>
            </div>
          </Track>

          <Track label="Audio" icon={<Music className="h-3 w-3" />}>
            <div className="flex h-10 items-center gap-[2px] rounded-md border border-line bg-panel2 px-2">
              {waveform(3).map((h, i) => (
                <span key={i} className="flex-1 rounded-sm bg-success/60" style={{ height: `${h}%` }} />
              ))}
            </div>
            <div className="mt-1 flex items-center justify-between text-[10px] text-muted">
              <span>{db.assets.find((a) => a.id === video.musicTrackId)?.label ?? 'no music bed'}</span>
              <span>narration + music mixed by the renderer</span>
            </div>
          </Track>

          <Track label="Captions" icon={<Type className="h-3 w-3" />}>
            <div className="flex h-8 gap-1">
              {video.scenes.map((scene) => (
                <div key={scene.id} style={{ width: pct(scene.durationSeconds) }} className="overflow-hidden rounded-md border border-line bg-panel2 px-1.5 py-1 text-[9px] text-muted" title={scene.subtitle}>
                  <span className="block truncate">{scene.subtitle}</span>
                </div>
              ))}
            </div>
          </Track>
        </div>

        <div className="pointer-events-none absolute inset-y-0 left-[72px] right-3">
          <div className="absolute top-0 h-full w-px bg-primary/80" style={{ left: pct(playhead) }}>
            <span className="absolute -left-1.5 -top-1 h-3 w-3 rounded-full bg-primary" />
          </div>
        </div>
      </div>
      </div>
    </Panel>
  );
}

function Track({ label, icon, children }: { label: string; icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <div className="flex w-[64px] shrink-0 items-center gap-1.5 pt-2 text-[10px] font-semibold uppercase tracking-wide text-muted">
        {icon}
        {label}
      </div>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
