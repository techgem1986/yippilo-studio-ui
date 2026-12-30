import api from '@/api/client';
import { Badge, Button, Drawer } from '@/components/ui';
import { APPROVAL_STATUS_LABELS, PLATFORM_LABELS, PUBLISHING_STATUS_LABELS, PUBLISHING_TONE } from '@/data/labels';
import type { PublishingJob } from '@/data/types';
import { dtShort, relative } from '@/lib/format';
import { useApp } from '@/store/app-context';

export function JobDrawer({ job, onClose }: { job: PublishingJob | null; onClose: () => void }) {
  const { db, act, toast } = useApp();
  if (!job) return null;

  const video = db.videos.find((v) => v.id === job.videoProjectId);
  const account = db.socialAccounts.find((a) => a.id === job.socialAccountId);

  return (
    <Drawer
      open={!!job}
      onClose={onClose}
      width="w-[440px]"
      title={video?.title ?? job.caption}
      subtitle={`${PLATFORM_LABELS[job.platform]} · ${dtShort(job.scheduledAt)}`}
      footer={
        <>
          {job.approvalStatus === 'PENDING' ? (
            <>
              <Button
                variant="danger"
                size="sm"
                onClick={async () => {
                  const result = await act('reject-job', () => api.publishing.reject(job.id));
                  if (!result.ok) return;
                  toast('Post removed from the queue', 'WARNING');
                  onClose();
                }}
              >
                Reject
              </Button>
              <Button
                variant="success"
                size="sm"
                onClick={async () => {
                  const result = await act('approve-job', () => api.publishing.approve(job.id));
                  if (!result.ok) return;
                  toast(`${video?.title ?? 'Your post'} scheduled for ${PLATFORM_LABELS[job.platform]}`, 'SUCCESS');
                  onClose();
                }}
              >
                Approve
              </Button>
            </>
          ) : null}
          {job.status === 'FAILED' ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={async () => {
                const result = await act('retry-job', () => api.publishing.retry(job.id));
                if (!result.ok) return;
                toast('Retry requested — we checked the platform first', 'INFO');
              }}
            >
              Try again
            </Button>
          ) : null}
          {job.status === 'SCHEDULED' || job.status === 'APPROVAL_REQUIRED' ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                const result = await act('cancel-job', () => api.publishing.cancel(job.id));
                if (!result.ok) return;
                toast('Post cancelled', 'INFO');
                onClose();
              }}
            >
              Cancel post
            </Button>
          ) : null}
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={PUBLISHING_TONE[job.status]}>{PUBLISHING_STATUS_LABELS[job.status]}</Badge>
          <Badge tone={job.approvalStatus === 'APPROVED' ? 'success' : job.approvalStatus === 'PENDING' ? 'warning' : 'neutral'}>
            {APPROVAL_STATUS_LABELS[job.approvalStatus]}
          </Badge>
          <Badge tone="neutral">{PLATFORM_LABELS[job.platform]}</Badge>
        </div>

        <div>
          <div className="label-caps mb-1">Caption</div>
          <p className="rounded-lg border border-line bg-panel2 px-3 py-2 text-xs leading-relaxed">{job.caption}</p>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <Info label="Scheduled" value={dtShort(job.scheduledAt)} />
          <Info label="Account" value={account?.accountName ?? '—'} />
          <Info label="External post" value={job.externalPostId ?? '—'} />
          <Info label="Retries" value={String(job.retryCount)} />
        </div>

        {job.lastError ? <div className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-[11px] leading-relaxed text-danger">{job.lastError}</div> : null}

        <div className="text-[11px] text-muted">created {relative(job.createdAt)}</div>
      </div>
    </Drawer>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line bg-panel2 px-2.5 py-2">
      <div className="text-[10px] uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-0.5 truncate text-xs">{value}</div>
    </div>
  );
}
