import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '@/api/client';
import { FailedList, HistoryTable } from '@/components/calendar/job-lists';
import { JobDrawer } from '@/components/calendar/job-drawer';
import { MonthGrid } from '@/components/calendar/month-grid';
import { Badge, Button, Chip, Panel, PanelHeader, Tabs, buttonClass } from '@/components/ui';
import { APPROVAL_STATUS_LABELS, PLATFORM_LABELS } from '@/data/labels';
import type { Platform, PublishingJob } from '@/data/types';
import { dtShort, isSameDay, monthGrid, monthLabel } from '@/lib/format';
import { useApp } from '@/store/app-context';

type Tab = 'calendar' | 'approvals' | 'history' | 'failed';

export function CalendarScreen() {
  const { db, act, toast } = useApp();
  const [cursor, setCursor] = useState(() => new Date());
  const [tab, setTab] = useState<Tab>('calendar');
  const [platform, setPlatform] = useState<Platform | 'ALL'>('ALL');
  const [dragId, setDragId] = useState<string | null>(null);
  const [selected, setSelected] = useState<PublishingJob | null>(null);

  const days = useMemo(() => monthGrid(cursor.getFullYear(), cursor.getMonth()), [cursor]);
  const jobs = db.publishingJobs.filter((j) => j.status !== 'CANCELLED' && (platform === 'ALL' || j.platform === platform));

  const jobsOn = (day: Date) => jobs.filter((j) => isSameDay(new Date(j.scheduledAt), day)).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));

  const pending = jobs.filter((j) => j.approvalStatus === 'PENDING');
  const published = jobs.filter((j) => j.status === 'PUBLISHED');
  const failed = jobs.filter((j) => j.status === 'FAILED');

  async function dropOn(day: Date) {
    const job = dragId ? db.publishingJobs.find((j) => j.id === dragId) : null;
    setDragId(null);
    if (!job) return;
    const previous = new Date(job.scheduledAt);
    const next = new Date(day.getFullYear(), day.getMonth(), day.getDate(), previous.getHours(), previous.getMinutes());
    if (isSameDay(previous, next)) return;
    const result = await act('reschedule', () => api.publishing.reschedule(job.id, next.toISOString()));
    if (result.ok) toast(`${db.videos.find((v) => v.id === job.videoProjectId)?.title ?? 'Post'} moved to ${dtShort(next.toISOString())}`, 'SUCCESS');
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight">Publishing calendar</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))} title="Previous month" aria-label="Previous month">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-[140px] text-center text-sm font-semibold">{monthLabel(cursor)}</span>
          <Button variant="ghost" size="icon" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))} title="Next month" aria-label="Next month">
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setCursor(new Date())}>
            Today
          </Button>
          <Link to="/platforms" className={buttonClass('ghost', 'sm')}>
            Manage accounts
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          items={[
            { value: 'calendar', label: 'Calendar' },
            { value: 'approvals', label: 'Approval queue', count: pending.length },
            { value: 'history', label: 'History', count: published.length },
            { value: 'failed', label: 'Failed', count: failed.length },
          ]}
        />
        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', 'YOUTUBE', 'FACEBOOK', 'INSTAGRAM'] as const).map((p) => (
            <Chip key={p} active={platform === p} onClick={() => setPlatform(p)}>
              {p === 'ALL' ? 'All platforms' : PLATFORM_LABELS[p]}
            </Chip>
          ))}
        </div>
      </div>

      {tab === 'calendar' ? (
        <MonthGrid days={days} month={cursor.getMonth()} jobsOn={jobsOn} dragId={dragId} setDragId={setDragId} onDrop={dropOn} onSelect={setSelected} />
      ) : null}

      {tab === 'approvals' ? (
        <Panel>
          <PanelHeader title="Approval queue" subtitle="Nothing publishes until you approve it." />
          <div className="divide-y divide-line/70">
            {pending.map((job) => (
              <div key={job.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{db.videos.find((v) => v.id === job.videoProjectId)?.title ?? job.caption}</div>
                  <div className="mt-0.5 text-[11px] text-muted">
                    {PLATFORM_LABELS[job.platform]} · {dtShort(job.scheduledAt)} · {db.socialAccounts.find((a) => a.id === job.socialAccountId)?.accountName}
                  </div>
                </div>
                <Badge tone="warning">{APPROVAL_STATUS_LABELS.PENDING}</Badge>
                <Button variant="ghost" size="sm" onClick={() => setSelected(job)}>
                  Review
                </Button>
                <Button
                  variant="success"
                  size="sm"
                  onClick={async () => {
                    const result = await act('approve-job', () => api.publishing.approve(job.id));
                    if (result.ok) {
                      toast(`${db.videos.find((v) => v.id === job.videoProjectId)?.title ?? 'Post'} scheduled for ${PLATFORM_LABELS[job.platform]}`, 'SUCCESS');
                    }
                  }}
                >
                  Approve
                </Button>
              </div>
            ))}
            {pending.length === 0 ? <div className="px-4 py-10 text-center text-xs text-muted">Nothing waiting for approval.</div> : null}
          </div>
        </Panel>
      ) : null}

      {tab === 'history' ? <HistoryTable jobs={published} onSelect={setSelected} /> : null}
      {tab === 'failed' ? <FailedList jobs={failed} /> : null}

      <JobDrawer job={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
