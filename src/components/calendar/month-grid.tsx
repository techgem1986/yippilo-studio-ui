import { Badge } from '@/components/ui';
import { PUBLISHING_TONE } from '@/data/labels';
import type { Platform, PublishingJob } from '@/data/types';
import { isSameDay, timeShort } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useApp } from '@/store/app-context';

const PLATFORM_BORDER: Record<Platform, string> = {
  YOUTUBE: 'border-l-[#ff4d4d]',
  FACEBOOK: 'border-l-[#3b82f6]',
  INSTAGRAM: 'border-l-[#e1306c]',
};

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

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-panel">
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
              className={cn('min-h-[116px] border-b border-r border-line/70 p-1.5 transition', inMonth ? 'bg-panel' : 'bg-panel/40', dragId && 'hover:bg-primary/5')}
            >
              <div className={cn('mb-1 flex items-center justify-between px-1 text-[11px]', inMonth ? 'text-fg' : 'text-muted/50')}>
                <span className={cn(today && 'grid h-5 w-5 place-items-center rounded-full bg-primary text-[10px] font-bold text-white')}>{day.getDate()}</span>
                {dayJobs.length > 0 ? <span className="text-[10px] text-muted">{dayJobs.length}</span> : null}
              </div>
              <div className="space-y-1">
                {dayJobs.slice(0, 3).map((job) => (
                  <button
                    key={job.id}
                    draggable
                    onDragStart={() => setDragId(job.id)}
                    onDragEnd={() => setDragId(null)}
                    onClick={() => onSelect(job)}
                    className={cn(
                      'w-full cursor-grab rounded-md border border-line border-l-2 bg-panel2 px-1.5 py-1 text-left transition hover:border-primary/50 active:cursor-grabbing',
                      PLATFORM_BORDER[job.platform],
                    )}
                    title={`${job.caption} · ${job.platform}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[9px] text-muted">{timeShort(job.scheduledAt)}</span>
                      <span className="truncate text-[9px] uppercase tracking-wide text-muted">{job.platform.slice(0, 2)}</span>
                    </div>
                    <div className="mt-0.5 truncate text-[10px] leading-tight">
                      {db.videos.find((v) => v.id === job.videoProjectId)?.title ?? job.caption}
                    </div>
                    <div className="mt-1">
                      <Badge tone={PUBLISHING_TONE[job.status]}>{job.status.replace('_', ' ')}</Badge>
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
  );
}
