import { Badge, Panel } from '@/components/ui';
import { PLATFORM_LABELS, PUBLISHING_STATUS_LABELS, PUBLISHING_TONE } from '@/data/labels';
import type { Platform, PublishingJob } from '@/data/types';
import { isSameDay, timeShort } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useApp } from '@/store/app-context';

const PLATFORM_BORDER: Record<Platform, string> = {
  YOUTUBE: 'border-l-[#ff4d4d]',
  FACEBOOK: 'border-l-[#3b82f6]',
  INSTAGRAM: 'border-l-[#e1306c]',
};

const dayHeading = (day: Date) => day.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

/** Phones get a readable day list instead of a 7-column grid (LAYOUT-003, A11Y-013). */
function DayList({
  days,
  jobsOn,
  onSelect,
  videoTitle,
  jobName,
}: {
  days: Date[];
  jobsOn: (day: Date) => PublishingJob[];
  onSelect: (job: PublishingJob) => void;
  videoTitle: (job: PublishingJob) => string;
  jobName: (job: PublishingJob) => string;
}) {
  const daysWithJobs = days.filter((day) => jobsOn(day).length > 0);

  return (
    <Panel className="overflow-hidden">
      {daysWithJobs.length === 0 ? (
        <div className="px-4 py-10 text-center text-xs text-muted">Nothing scheduled this month.</div>
      ) : (
        <div className="divide-y divide-line/70">
          {daysWithJobs.map((day) => {
            const dayJobs = jobsOn(day);
            return (
              <div key={day.toISOString()} className="px-4 py-3">
                <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-muted">
                  <span>{dayHeading(day)}</span>
                  <span>
                    {dayJobs.length} {dayJobs.length === 1 ? 'post' : 'posts'}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {dayJobs.map((job) => (
                    <button
                      key={job.id}
                      type="button"
                      onClick={() => onSelect(job)}
                      aria-label={jobName(job)}
                      className="flex w-full items-start gap-2 rounded-lg border border-line bg-panel2 px-3 py-2 text-left transition hover:border-primary/50"
                    >
                      <span className="w-10 shrink-0 font-mono text-[11px] text-muted">{timeShort(job.scheduledAt)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-medium">{videoTitle(job)}</span>
                        <span className="mt-0.5 block text-[11px] text-muted">{PLATFORM_LABELS[job.platform]}</span>
                      </span>
                      <Badge tone={PUBLISHING_TONE[job.status]}>{PUBLISHING_STATUS_LABELS[job.status]}</Badge>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Panel>
  );
}

export function MonthGrid({
  days,
  month,
  jobsOn,
  dragId,
  setDragId,
  onDrop,
  onSelect,
}: {
  days: Date[];
  month: number;
  jobsOn: (day: Date) => PublishingJob[];
  dragId: string | null;
  setDragId: (id: string | null) => void;
  onDrop: (day: Date) => void;
  onSelect: (job: PublishingJob) => void;
}) {
  const { db } = useApp();
  const videoTitle = (job: PublishingJob) => db.videos.find((v) => v.id === job.videoProjectId)?.title ?? job.caption;
  const jobName = (job: PublishingJob) =>
    `${timeShort(job.scheduledAt)} ${PLATFORM_LABELS[job.platform]} — ${videoTitle(job)} — ${PUBLISHING_STATUS_LABELS[job.status]}`;

  return (
    <>
      <div className="md:hidden">
        <DayList days={days} jobsOn={jobsOn} onSelect={onSelect} videoTitle={videoTitle} jobName={jobName} />
      </div>

      <div className="hidden overflow-hidden rounded-xl border border-line bg-panel md:block">
        <div className="grid grid-cols-7 border-b border-line bg-panel2/60">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
            <div key={d} className="label-caps px-3 py-2">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((day) => {
            const inMonth = day.getMonth() === month;
            const today = isSameDay(day, new Date());
            const dayJobs = jobsOn(day);
            return (
              <div
                key={day.toISOString()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => onDrop(day)}
                className={cn('min-h-[116px] min-w-0 border-b border-r border-line/70 p-1.5 transition', inMonth ? 'bg-panel' : 'bg-panel/40', dragId && 'hover:bg-primary/5')}
              >
                <div className={cn('mb-1 flex items-center justify-between px-1 text-[11px]', inMonth ? 'text-fg' : 'text-muted/50')}>
                  <span className={cn(today && 'grid h-5 w-5 place-items-center rounded-full bg-primary-strong text-[10px] font-bold text-white')}>{day.getDate()}</span>
                  {dayJobs.length > 0 ? <span className="text-[10px] text-muted">{dayJobs.length}</span> : null}
                </div>
                <div className="min-w-0 space-y-1">
                  {dayJobs.slice(0, 3).map((job) => (
                    <button
                      key={job.id}
                      draggable
                      onDragStart={() => setDragId(job.id)}
                      onDragEnd={() => setDragId(null)}
                      onClick={() => onSelect(job)}
                      aria-label={jobName(job)}
                      className={cn(
                        'w-full min-w-0 cursor-grab rounded-md border border-line border-l-2 bg-panel2 px-1.5 py-1 text-left transition hover:border-primary/50 active:cursor-grabbing',
                        PLATFORM_BORDER[job.platform],
                      )}
                      title={`${job.caption} · ${PLATFORM_LABELS[job.platform]}`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-[9px] text-muted">{timeShort(job.scheduledAt)}</span>
                        <span className="truncate text-[9px] uppercase tracking-wide text-muted">{PLATFORM_LABELS[job.platform]}</span>
                      </div>
                      <div className="mt-0.5 truncate text-[10px] leading-tight">{videoTitle(job)}</div>
                      <div className="mt-1">
                        <Badge tone={PUBLISHING_TONE[job.status]}>{PUBLISHING_STATUS_LABELS[job.status]}</Badge>
                      </div>
                    </button>
                  ))}
                  {dayJobs.length > 3 ? <div className="px-1 text-[9px] text-muted">+{dayJobs.length - 3} more</div> : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
