import { Film, Plus } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge, Button, Panel, PanelHeader, type Tone } from '@/components/ui';
import type { ProductionStatus } from '@/data/types';
import { mmss, relative } from '@/lib/format';
import { useApp } from '@/store/app-context';

const PROD_TONE: Record<ProductionStatus, Tone> = {
  DRAFT: 'neutral',
  GENERATING: 'primary',
  RENDER_QUEUED: 'primary',
  RENDERING: 'primary',
  READY: 'success',
  FAILED: 'danger',
};

export function VideosScreen() {
  const { db } = useApp();
  const navigate = useNavigate();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Video library</h1>
          <p className="mt-1 text-xs text-muted">{db.videos.length} projects · every project stores its scene manifest as JSONB (§6.2)</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/scripts"><Button><Plus className="h-4 w-4" /> New video from script</Button></Link>
          <Link to="/journey"><Button variant="primary">Start guided journey</Button></Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {db.videos.map((video) => {
          const total = video.scenes.reduce((s, sc) => s + sc.durationSeconds, 0);
          const latest = video.renders[video.renders.length - 1];
          const jobs = db.publishingJobs.filter((j) => j.videoProjectId === video.id && j.status !== 'CANCELLED');
          return (
            <Panel key={video.id} className="overflow-hidden">
              <button onClick={() => navigate(`/editor?video=${video.id}`)} className="block w-full text-left">
                <div className="relative h-36 w-full" style={{ background: video.accent }}>
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
                  <span className="absolute left-3 top-3 rounded-md bg-black/50 px-1.5 py-0.5 text-[10px] font-semibold text-white">{video.aspectRatio}</span>
                  <span className="absolute right-3 top-3">
                    <Badge tone={PROD_TONE[video.productionStatus]}>{video.productionStatus}</Badge>
                  </span>
                  <span className="absolute bottom-3 left-3 right-3 truncate text-xs font-semibold text-white">{video.title}</span>
                </div>
              </button>

              <div className="space-y-2 p-3.5">
                <div className="flex items-center justify-between text-[11px] text-muted">
                  <span>{db.series.find((s) => s.id === video.seriesId)?.name ?? 'Standalone'}</span>
                  <span>{video.scenes.length} scenes · {mmss(total)}</span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {jobs.slice(0, 4).map((j) => (
                    <Badge key={j.id} tone={j.status === 'PUBLISHED' ? 'success' : j.status === 'FAILED' ? 'danger' : j.status === 'APPROVAL_REQUIRED' ? 'warning' : 'primary'}>
                      {j.platform}
                    </Badge>
                  ))}
                  {jobs.length === 0 ? <span className="text-[11px] text-muted">not scheduled</span> : null}
                </div>

                <div className="flex items-center justify-between border-t border-line pt-2.5 text-[11px] text-muted">
                  <span>
                    {latest ? `render v${latest.version} · ${latest.status.toLowerCase()}` : 'no renders yet'}
                  </span>
                  <span>{relative(video.updatedAt)}</span>
                </div>

                <Button variant="secondary" size="sm" className="w-full justify-center" onClick={() => navigate(`/editor?video=${video.id}`)}>
                  <Film className="h-3.5 w-3.5" /> Open in editor
                </Button>
              </div>
            </Panel>
          );
        })}
      </div>

      <Panel>
        <PanelHeader title="Render workers" subtitle="video-rendering queue · concurrency is configurable per queue (§11.4)" />
        <div className="flex flex-wrap gap-2 px-4 py-3 text-[11px] text-muted">
          {db.queues
            .filter((q) => q.name.includes('render') || q.name.includes('generation'))
            .map((q) => (
              <span key={q.name} className="rounded-md border border-line bg-panel2 px-2 py-1">
                {q.name} · pending {q.pending} · consumers {q.consumers}/{q.concurrency}
              </span>
            ))}
        </div>
      </Panel>
    </div>
  );
}
