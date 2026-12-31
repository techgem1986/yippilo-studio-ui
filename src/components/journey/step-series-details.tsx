import { ChoiceCard, StepHeading } from '@/components/journey/journey-chrome';
import { Field, Input, Select } from '@/components/ui';
import type { JourneyDuration } from '@/data/journey-catalog';
import type { JourneyMode, JourneyState } from '@/lib/journey-draft';

const DAYS: [string, number][] = [
  ['Mon', 1],
  ['Tue', 2],
  ['Wed', 3],
  ['Thu', 4],
  ['Fri', 5],
  ['Sat', 6],
  ['Sun', 7],
];

/**
 * Step 8 — Publish: choose "Publish now" (generate and post immediately; series name and schedule
 * are hidden) or "Schedule" (name the series and pick when it should generate and publish).
 */
export function SeriesDetailsStep({
  durations,
  state,
  onPatch,
  summary,
}: {
  durations: JourneyDuration[];
  state: JourneyState;
  onPatch: (patch: Partial<JourneyState>) => void;
  summary: { label: string; value: string }[];
}) {
  const toggleDay = (day: number) =>
    onPatch({
      daysOfWeek: state.daysOfWeek.includes(day)
        ? state.daysOfWeek.filter((value) => value !== day)
        : [...state.daysOfWeek, day].sort((a, b) => a - b),
    });
  const scheduling = state.mode === 'SERIES';

  return (
    <div className="space-y-5">
      <StepHeading step={9} title="Publish" hint="Choose whether to publish this video now or on a schedule." />

      <Field label="Video duration" hint="Each generated script is written to fit this length.">
        <Select value={state.durationId} onChange={(event) => onPatch({ durationId: event.target.value })}>
          {durations.map((duration) => (
            <option key={duration.id} value={duration.id}>
              {duration.label}
            </option>
          ))}
        </Select>
      </Field>

      <div className="space-y-2.5" role="radiogroup" aria-label="When should this video be published">
        <ChoiceCard
          name="journey-mode"
          value="ONCE"
          checked={state.mode === 'ONCE'}
          onSelect={() => onPatch({ mode: 'ONCE' as JourneyMode })}
        >
          <span className="min-w-0">
            <span className="block text-sm font-semibold">Publish now</span>
            <span className="mt-0.5 block text-xs text-muted">
              Generate the video and publish it to your selected accounts right away. A caption, title
              and hashtags are written for each account.
            </span>
          </span>
        </ChoiceCard>
        <ChoiceCard
          name="journey-mode"
          value="SERIES"
          checked={scheduling}
          onSelect={() => onPatch({ mode: 'SERIES' as JourneyMode })}
        >
          <span className="min-w-0">
            <span className="block text-sm font-semibold">Schedule</span>
            <span className="mt-0.5 block text-xs text-muted">
              Save a series: Yippilo generates a new video at every scheduled time and publishes it
              automatically. You can pause or edit the series any time.
            </span>
          </span>
        </ChoiceCard>
      </div>

      {scheduling ? (
        <>
          <Field label="Series name" hint="Up to 160 characters.">
            <Input
              value={state.seriesName}
              onChange={(event) => onPatch({ seriesName: event.target.value })}
              placeholder="Enter a name for your series"
              maxLength={160}
            />
          </Field>

          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold">Schedule</legend>
            <p className="text-xs text-muted">Set when you want your videos to be generated and published.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Publish time" hint="Your local time">
                <Input
                  type="time"
                  value={state.publishTime}
                  onChange={(event) => onPatch({ publishTime: event.target.value })}
                />
              </Field>
              <Field label="How often" hint="Weekly lets you pick the days below.">
                <Select
                  value={state.frequency}
                  onChange={(event) => onPatch({ frequency: event.target.value === 'WEEKLY' ? 'WEEKLY' : 'DAILY' })}
                >
                  <option value="DAILY">Every day</option>
                  <option value="WEEKLY">Specific days of the week</option>
                </Select>
              </Field>
            </div>
            {state.frequency === 'WEEKLY' ? (
              <div>
                <div className="label-caps mb-2">Publishing days</div>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Publishing days">
                  {DAYS.map(([label, day]) => (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={state.daysOfWeek.includes(day)}
                      onClick={() => toggleDay(day)}
                      className={`h-8 w-11 rounded-lg border text-xs font-medium transition focus:outline-none focus-ring ${
                        state.daysOfWeek.includes(day)
                          ? 'border-primary/60 bg-primary/15 text-primary'
                          : 'border-line bg-panel2 text-muted hover:text-fg'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </fieldset>
        </>
      ) : null}

      <div className="rounded-lg border border-line bg-panel2 px-3 py-2.5 text-[11px] leading-relaxed text-muted">
        <strong className="text-fg">Note:</strong>{' '}
        {scheduling
          ? 'A series generates a new video at every scheduled slot and publishes it automatically to the accounts you selected.'
          : 'A one-time video is generated immediately and published to the accounts you selected. It stays in Video Library so you can see the result and retry any failed post.'}
      </div>

      {summary.length ? (
        <div>
          <div className="label-caps mb-2">Your choices</div>
          <dl className="grid gap-x-6 gap-y-2 rounded-lg border border-line bg-panel2/60 p-3.5 text-xs sm:grid-cols-2">
            {summary.map((row) => (
              <div key={row.label} className="min-w-0">
                <dt className="text-muted">{row.label}</dt>
                <dd className="truncate font-medium" title={row.value}>
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}
    </div>
  );
}
