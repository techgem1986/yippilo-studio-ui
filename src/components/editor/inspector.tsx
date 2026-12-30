import { ArrowLeft, ArrowRight, Trash2 } from 'lucide-react';
import { useState } from 'react';
import api from '@/api/client';
import { Button, Field, Panel, PanelHeader, Select, Slider, Switch, Tabs, Textarea } from '@/components/ui';
import type { MotionEffect, TransitionKind, VideoProject, VideoScene } from '@/data/types';
import { mmss, usd } from '@/lib/format';
import { useApp } from '@/store/app-context';

type Tab = 'scene' | 'audio' | 'text';

const MOTION_LABELS: Record<MotionEffect, string> = {
  NONE: 'Still',
  SLOW_ZOOM_IN: 'Slow zoom in',
  SLOW_ZOOM_OUT: 'Slow zoom out',
  PAN_LEFT: 'Pan left',
  PAN_RIGHT: 'Pan right',
};
const TRANSITION_LABELS: Record<TransitionKind, string> = { CUT: 'Cut', FADE: 'Fade', WIPE: 'Wipe' };

export function Inspector({ video, scene }: { video: VideoProject; scene: VideoScene }) {
  const { db, act } = useApp();
  const [tab, setTab] = useState<Tab>('scene');
  if (!scene) return null;

  const visualAssets = db.assets.filter((a) => a.kind === 'IMAGE' || a.kind === 'VIDEO_CLIP');
  const musicAssets = db.assets.filter((a) => a.kind === 'MUSIC');
  const patch = (data: Partial<VideoScene>) => act('patch-scene', () => api.videos.updateScene(video.id, scene.id, data));

  return (
    <Panel>
      <PanelHeader title="Inspector" subtitle={`Scene ${scene.sceneNumber} of ${video.scenes.length}`} />
      <div className="px-3 py-3">
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          items={[
            { value: 'scene', label: 'Scene' },
            { value: 'audio', label: 'Audio' },
            { value: 'text', label: 'Text' },
          ]}
        />

        {tab === 'scene' ? (
          <div className="mt-4 space-y-3.5">
            <Field label="Visual asset">
              <Select
                className="h-9 text-xs"
                value={scene.assetId}
                onChange={(e) => {
                  const asset = db.assets.find((a) => a.id === e.target.value);
                  patch({ assetId: e.target.value, visualType: asset?.kind === 'VIDEO_CLIP' ? 'VIDEO' : 'IMAGE' });
                }}
              >
                {visualAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label} · {a.kind === 'VIDEO_CLIP' ? 'clip' : 'image'}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label={`Duration · ${scene.durationSeconds}s`}>
              <Slider value={scene.durationSeconds} min={2} max={20} step={1} onChange={(v) => patch({ durationSeconds: v })} />
            </Field>

            <div className="grid grid-cols-2 gap-2">
              <Field label="Motion">
                <Select className="h-9 text-xs" value={scene.motionEffect} onChange={(e) => patch({ motionEffect: e.target.value as MotionEffect })}>
                  {(Object.keys(MOTION_LABELS) as MotionEffect[]).map((m) => (
                    <option key={m} value={m}>
                      {MOTION_LABELS[m]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Transition">
                <Select className="h-9 text-xs" value={scene.transition} onChange={(e) => patch({ transition: e.target.value as TransitionKind })}>
                  {(Object.keys(TRANSITION_LABELS) as TransitionKind[]).map((t) => (
                    <option key={t} value={t}>
                      {TRANSITION_LABELS[t]}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <Field label="Subtitle">
              <Textarea rows={2} className="text-xs" value={scene.subtitle} onChange={(e) => patch({ subtitle: e.target.value })} />
            </Field>

            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" className="flex-1 justify-center" onClick={() => act('move', () => api.videos.moveScene(video.id, scene.id, -1))}>
                <ArrowLeft className="h-3.5 w-3.5" /> Earlier
              </Button>
              <Button variant="secondary" size="sm" className="flex-1 justify-center" onClick={() => act('move', () => api.videos.moveScene(video.id, scene.id, 1))}>
                Later <ArrowRight className="h-3.5 w-3.5" />
              </Button>
              <Button variant="danger" size="sm" onClick={() => act('remove-scene', () => api.videos.removeScene(video.id, scene.id))} title="Remove scene" aria-label="Remove scene">
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ) : null}

        {tab === 'audio' ? (
          <div className="mt-4 space-y-3.5">
            <Field label="Music bed">
              <Select
                className="h-9 text-xs"
                value={video.musicTrackId ?? ''}
                onChange={(e) => act('music', () => api.videos.updateSettings(video.id, { musicTrackId: e.target.value || null }))}
              >
                <option value="">No music</option>
                {musicAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label} · {mmss(a.durationSeconds ?? 0)}
                  </option>
                ))}
              </Select>
            </Field>

            <div className="rounded-lg border border-line bg-panel2 p-3 text-[11px] leading-relaxed text-muted">
              <div className="mb-1 font-semibold text-fg">Narration</div>
              <p className="text-fg">{scene.narration || '—'}</p>
            </div>

            <div className="rounded-lg border border-line bg-panel2 p-3 text-[11px] leading-relaxed text-muted">
              Narration plays at full level, the music ducks under speech, and the final mix is levelled during render.
            </div>
          </div>
        ) : null}

        {tab === 'text' ? (
          <div className="mt-4 space-y-3.5">
            <Field label="Subtitle style">
              <Select
                className="h-9 text-xs"
                value={video.subtitleStyle}
                onChange={(e) => act('substyle', () => api.videos.updateSettings(video.id, { subtitleStyle: e.target.value as VideoProject['subtitleStyle'] }))}
              >
                <option value="CAPTION_BLOCK">Caption block (timed cues, 3 lines max)</option>
                <option value="WORD_BY_WORD">Word by word (karaoke)</option>
              </Select>
            </Field>

            <div className="flex items-center justify-between rounded-lg border border-line bg-panel2 px-3 py-2.5">
              <div>
                <div className="text-xs font-medium">Brand watermark</div>
                <div className="text-[11px] text-muted">Top-right corner on every scene</div>
              </div>
              <Switch
                checked={video.brandWatermark}
                onChange={(next) => act('watermark', () => api.videos.updateSettings(video.id, { brandWatermark: next }))}
                label="Brand watermark"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <Field label="Aspect">
                <Select
                  className="h-9 text-xs"
                  value={video.aspectRatio}
                  onChange={(e) => act('aspect', () => api.videos.updateSettings(video.id, { aspectRatio: e.target.value as VideoProject['aspectRatio'] }))}
                >
                  <option value="9:16">9:16</option>
                  <option value="1:1">1:1</option>
                  <option value="16:9">16:9</option>
                </Select>
              </Field>
              <Field label="Resolution">
                <Select
                  className="h-9 text-xs"
                  value={video.resolution}
                  onChange={(e) => act('res', () => api.videos.updateSettings(video.id, { resolution: e.target.value as VideoProject['resolution'] }))}
                >
                  <option value="720p">720p</option>
                  <option value="1080p">1080p</option>
                </Select>
              </Field>
              <Field label="Frame rate">
                <Select
                  className="h-9 text-xs"
                  value={video.fps}
                  onChange={(e) => act('fps', () => api.videos.updateSettings(video.id, { fps: Number(e.target.value) as VideoProject['fps'] }))}
                >
                  <option value={24}>24</option>
                  <option value={30}>30</option>
                </Select>
              </Field>
            </div>

            <div className="text-[11px] text-muted">Rendering costs about {usd(1.5)} per render — adjusted to the actual render time.</div>
          </div>
        ) : null}

      </div>
    </Panel>
  );
}
