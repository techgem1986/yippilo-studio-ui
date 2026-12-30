import { CalendarPlus, Download, RotateCcw, Upload } from 'lucide-react';
import { useState } from 'react';
import api from '@/api/client';
import { PublishModal } from '@/components/editor/publish-modal';
import { Badge, Button, Panel, PanelHeader, Progress, Select, type Tone } from '@/components/ui';
import { JOB_STATUS_LABELS } from '@/data/labels';
import type { Job, RenderRecord, VideoProject } from '@/data/types';
import { mmss, relative, usd } from '@/lib/format';
import { useApp } from '@/store/app-context';

const STATUS_TONE: Record<string, Tone> = { QUEUED: 'neutral', RUNNING: 'primary', SUCCEEDED: 'success', FAILED: 'danger' };

export function RenderCard({ video, renderJob, latestRender }: { video: VideoProject; renderJob?: Job; latestRender?: RenderRecord }) {
  const { act, toast, isBusy } = useApp();
  const [quality, setQuality] = useState<'DRAFT' | 'STANDARD' | 'HIGH'>('STANDARD');
  const [publishOpen, setPublishOpen] = useState(false);
  const rendering = latestRender?.status === 'RUNNING' || latestRender?.status === 'QUEUED';

  async function startRender() {
    const result = await act('render', () => api.videos.render(video.id, quality));
    if (result.ok) toast(`Render queued for “${video.title}”`, 'SUCCESS');
  }

  return (
    <Panel className="min-w-0">
      <PanelHeader title="Render & export" subtitle="Puts your scenes, narration and music together into one video." />

      <div className="space-y-3 px-3 py-3">
        <div className="grid grid-cols-2 gap-2">
          <Select
            aria-label="Render resolution"
            className="h-9 text-xs"
            value={video.resolution}
            onChange={(e) => act('res', () => api.videos.updateSettings(video.id, { resolution: e.target.value as VideoProject['resolution'] }))}
          >
            <option value="720p">720p</option>
            <option value="1080p">1080p</option>
          </Select>
          <Select aria-label="Render quality" className="h-9 text-xs" value={quality} onChange={(e) => setQuality(e.target.value as 'DRAFT' | 'STANDARD' | 'HIGH')}>
            <option value="DRAFT">Quality · draft</option>
            <option value="STANDARD">Quality · standard</option>
            <option value="HIGH">Quality · high</option>
          </Select>
          <Select aria-label="Render format" className="col-span-2 h-9 text-xs" value="MP4 · H.264 · AAC" onChange={() => undefined}>
            <option>MP4 · H.264 · AAC</option>
          </Select>
        </div>

        <div className="flex items-center justify-between text-[11px] text-muted">
          <span>{video.fps} fps · {video.aspectRatio} · {mmss(video.scenes.reduce((s, sc) => s + sc.durationSeconds, 0))}</span>
          <span>estimated {usd(1.5)}</span>
        </div>

        <Button variant="primary" className="w-full justify-center" onClick={startRender} disabled={rendering || isBusy('render')}>
          <Upload className="h-4 w-4" />
          {rendering ? `Rendering · ${renderJob?.progress ?? 0}%` : 'Render video'}
        </Button>

        {latestRender ? (
          <div className="rounded-lg border border-line bg-panel2 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold">v{latestRender.version} · {latestRender.resolution} · {latestRender.quality.toLowerCase()}</span>
              <Badge tone={STATUS_TONE[latestRender.status]}>{JOB_STATUS_LABELS[latestRender.status]}</Badge>
            </div>
            {rendering ? <Progress value={renderJob?.progress ?? 100} className="mt-2" /> : null}
            {renderJob && rendering ? <div className="mt-1.5 text-[10px] text-muted">{renderJob.message}</div> : null}
            {latestRender.status === 'FAILED' ? (
              <div className="mt-2 space-y-2">
                <div className="text-[11px] leading-relaxed text-danger">{latestRender.failedReason}</div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={async () => {
                    const result = await act('retry-render', () => api.videos.render(video.id, quality));
                    if (result.ok) toast('Render retried — your scenes are unchanged', 'SUCCESS');
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Retry render
                </Button>
              </div>
            ) : null}
            {latestRender.status === 'SUCCEEDED' ? (
              <Button
                variant="success"
                size="sm"
                className="mt-2 w-full justify-center"
                onClick={() => toast(`Download started · ${latestRender.id}.mp4 (${latestRender.sizeMb.toFixed(1)} MB)`, 'SUCCESS')}
              >
                <Download className="h-3.5 w-3.5" /> Download MP4
              </Button>
            ) : null}
          </div>
        ) : null}

        {video.renders.length > 1 ? (
          <div>
            <div className="label-caps mb-1.5">Render history</div>
            <div className="space-y-1">
              {[...video.renders].reverse().slice(1).map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-lg border border-line bg-panel2 px-2.5 py-1.5 text-[11px]">
                  <span>v{r.version} · {r.resolution}</span>
                  <span className="flex items-center gap-2 text-muted">
                    {r.sizeMb ? `${r.sizeMb.toFixed(1)} MB · ` : ''}
                    {relative(r.createdAt)}
                    <Badge tone={STATUS_TONE[r.status]}>{JOB_STATUS_LABELS[r.status]}</Badge>
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <Button variant="secondary" className="w-full justify-center" onClick={() => setPublishOpen(true)} disabled={video.productionStatus !== 'READY'}>
          <CalendarPlus className="h-4 w-4" /> Schedule post
        </Button>
        {video.productionStatus !== 'READY' ? <div className="text-center text-[10px] text-muted">Render the video first — publishing needs a finished MP4</div> : null}
      </div>

      <PublishModal video={video} open={publishOpen} onClose={() => setPublishOpen(false)} />
    </Panel>
  );
}
