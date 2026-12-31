import type { ReactNode } from 'react';
import { Badge } from '@/components/ui';
import type { JourneyStep } from '@/lib/journey-draft';
import { cn } from '@/lib/utils';

const JOURNEY_STEP_COUNT = 9;

const JOURNEY_STEP_LABELS = [
  'Niche',
  'Language & Voice',
  'Background Music',
  'Art Style',
  'Caption Style',
  'Effects',
  'Social Accounts',
  'Branding',
  'Publish',
];

/**
 * Step rail above every step (FLOW-006): one bar per step plus the step's name as visible text,
 * so the creator can see where she is and what is left without pressing Next. Completed steps are
 * buttons, so she can jump back to one by mouse or keyboard.
 */
export function JourneyProgress({ step, onSelect }: { step: number; onSelect?: (target: JourneyStep) => void }) {
  return (
    <ol
      aria-label="Journey progress"
      className="grid grid-cols-2 gap-x-3 gap-y-1.5 sm:flex sm:items-start sm:gap-1.5"
    >
      {JOURNEY_STEP_LABELS.map((label, index) => {
        const position = index + 1;
        const current = position === step;
        const done = position < step;
        const inner = (
          <>
            <span
              aria-hidden
              className={cn(
                'h-2 w-full rounded-full transition-colors',
                position <= step ? 'bg-primary' : 'bg-line',
              )}
            />
            <span
              className={cn(
                'block break-words text-[10px] leading-tight',
                current ? 'font-semibold text-fg' : 'text-muted',
              )}
            >
              {label}
            </span>
          </>
        );
        return (
          <li
            key={label}
            aria-current={current ? 'step' : undefined}
            aria-label={`Step ${position} of ${JOURNEY_STEP_COUNT}: ${label}`}
            title={label}
            className="min-w-0 flex-1"
          >
            {done && onSelect ? (
              <button
                type="button"
                onClick={() => onSelect(position as JourneyStep)}
                className="flex w-full min-w-0 flex-col gap-1 rounded-md text-left focus:outline-none focus-ring"
              >
                {inner}
              </button>
            ) : (
              <span className="flex min-w-0 flex-col gap-1">{inner}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** Step title row: h2 + "Step N of 8" badge (+ Optional badge) + one-line explanation. */
export function StepHeading({
  step,
  title,
  hint,
  optional,
}: {
  step: number;
  title: string;
  hint: string;
  optional?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        <Badge tone="primary" className="normal-case tracking-normal">
          Step {step} of {JOURNEY_STEP_COUNT}
        </Badge>
        {optional ? (
          <Badge tone="primary" className="normal-case tracking-normal">
            Optional
          </Badge>
        ) : null}
      </div>
      <p className="text-sm text-muted">{hint}</p>
    </div>
  );
}

/**
 * Selectable card used by the single- and multi-choice steps. A native radio/checkbox covers the
 * card so a click anywhere on it selects the option (and Playwright/assistive tech hit the real
 * control), while keyboard navigation, arrow keys and announcements stay native.
 */
export function ChoiceCard({
  name,
  value,
  type = 'radio',
  checked,
  onSelect,
  className,
  children,
}: {
  name: string;
  value: string;
  type?: 'radio' | 'checkbox';
  checked: boolean;
  onSelect: (checked: boolean) => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label
      className={cn(
        'relative flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-left transition focus-ring-within',
        checked ? 'border-primary bg-primary/10' : 'border-line bg-panel2/40 hover:border-primary/40',
        className,
      )}
    >
      <input
        type={type}
        name={name}
        value={value}
        checked={checked}
        onChange={(event) => onSelect(event.target.checked)}
        className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
      />
      {children}
    </label>
  );
}
