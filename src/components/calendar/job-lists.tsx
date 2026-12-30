import api from '@/api/client';
import { PLATFORM_LABELS, PUBLISHING_STATUS_LABELS, PUBLISHING_TONE } from '@/data/labels';
import { Badge, Button, Panel, PanelHeader } from '@/components/ui';
import type { PublishingJob } from '@/data/types';
import { dtShort } from '@/lib/format';
import { useApp } from '@/store/app-context';

export function HistoryTable({ jobs, onSelect }: { jobs: PublishingJob[]; onSelect: (job: PublishingJob) => void }) {
  const { db } = useApp();
  return (
    <Panel className="overflow-hidden">
      <PanelHeader title="Publishing history" subtitle="Every post you sent, with its result." />
      <div className="overflow-x-auto">
        <table className="table-base">
          <thead>
            <tr>
              <th>Video</th>
              <th>Platform</th>
              <th>Published</th>
              <th>External post</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {jobs.map((job) => (
              <tr key={job.id} className="cursor-pointer hover:bg-panel2/50" onClick={() => onSelect(job)}>
                <td className="max-w-[320px] truncate font-medium">{db.videos.find((v) => v.id === job.videoProjectId)?.title ?? job.caption}</td>
                <td>{PLATFORM_LABELS[job.platform]}</td>
                <td className="text-[11px] text-muted">{dtShort(job.scheduledAt)}</td>
                <td className="font-mono text-[11px] text-muted">{job.externalPostId ?? '—'}</td>
                <td>
                  <Badge tone={PUBLISHING_TONE[job.status]}>{PUBLISHING_STATUS_LABELS[job.status]}</Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export function FailedList({ jobs }: { jobs: PublishingJob[] }) {
  const { db, act, toast } = useApp();
  return (
    <Panel>
      <PanelHeader title="Failed posts" subtitle="We check the platform first, so trying again never posts twice." />
      <div className="divide-y divide-line/70">
        {jobs.map((job) => (
          <div key={job.id} className="px-4 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{db.videos.find((v) => v.id === job.videoProjectId)?.title ?? job.caption}</div>
                <div className="mt-0.5 text-[11px] text-muted">
                  {PLATFORM_LABELS[job.platform]} · {dtShort(job.scheduledAt)} · {job.retryCount} {job.retryCount === 1 ? 'retry' : 'retries'}
                </div>
              </div>
              <Badge tone="danger">{PUBLISHING_STATUS_LABELS.FAILED}</Badge>
              <Button
                variant="secondary"
                size="sm"
                onClick={async () => {
                  const result = await act('retry-job', () => api.publishing.retry(job.id));
                  if (result.ok) toast('Retry requested — we checked the platform first', 'INFO');
                }}
              >
                Try again
              </Button>
            </div>
            {job.lastError ? <div className="mt-2 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-[11px] leading-relaxed text-danger">{job.lastError}</div> : null}
          </div>
        ))}
        {jobs.length === 0 ? <div className="px-4 py-10 text-center text-xs text-muted">No failed posts.</div> : null}
      </div>
    </Panel>
  );
}
