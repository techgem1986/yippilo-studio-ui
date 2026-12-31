import type { CSSProperties } from 'react';
import { Check } from 'lucide-react';
import { ChoiceCard, StepHeading } from '@/components/journey/journey-chrome';
import { captionStyleSample } from '@/data/journey-catalog';
import type { JourneyCaptionSample, JourneyCaptionStyle } from '@/data/journey-catalog';
import { cn } from '@/lib/utils';

/** Inline CSS of a caption style's preview word. */
function sampleStyle(sample: JourneyCaptionSample): CSSProperties {
  return {
    fontFamily: sample.fontFamily,
    fontWeight: sample.fontWeight,
    fontStyle: sample.fontStyle,
    textTransform: sample.textTransform,
    letterSpacing: sample.letterSpacing,
    fontSize: sample.fontSize,
    lineHeight: 1.1,
    color: sample.color,
    WebkitTextStroke: sample.webkitTextStroke,
    paintOrder: sample.paintOrder,
    textShadow: sample.textShadow,
    filter: sample.filter,
    background: sample.background,
    padding: sample.padding,
    borderRadius: sample.borderRadius,
  };
}

/**
 * Step 5 — how burned-in captions look in the finished video. Each card shows a thumbnail of the
 * style's word on a dark frame (the look the renderer burns into the video), with the style name
 * underneath.
 */
export function CaptionStyleStep({
  styles,
  value,
  onChange,
}: {
  styles: JourneyCaptionStyle[];
  value: string;
  onChange: (styleId: string) => void;
}) {
  const selected = styles.find((style) => style.id === value);
  return (
    <div className="space-y-5">
      <StepHeading step={5} title="Caption Style" hint="Choose how captions will appear in your video." />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Caption style">
        {styles.map((style) => {
          const sample = captionStyleSample(style.id);
          const isSelected = value === style.id;
          return (
            <ChoiceCard
              key={style.id}
              name="journey-caption-style"
              value={style.id}
              checked={isSelected}
              onSelect={() => onChange(style.id)}
              className={cn(
                'group flex-col items-stretch gap-0 overflow-hidden rounded-2xl p-0 transition duration-200 hover:-translate-y-0.5 hover:shadow-lg',
                isSelected && 'ring-2 ring-primary/70',
              )}
            >
              <span
                aria-hidden
                className="relative grid aspect-video w-full place-items-center overflow-hidden rounded-t-[calc(1rem-1px)] bg-gradient-to-b from-neutral-600 to-neutral-800 px-2 text-center"
              >
                <span style={sampleStyle(sample)}>{sample.text}</span>
                {isSelected ? (
                  <span className="pointer-events-none absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-primary text-white shadow-md shadow-black/30">
                    <Check className="h-4 w-4" strokeWidth={3} aria-hidden />
                  </span>
                ) : null}
              </span>
              <span
                className={cn(
                  'block truncate px-2.5 py-2.5 text-sm font-medium',
                  isSelected && 'text-primary',
                )}
              >
                {style.name}
              </span>
            </ChoiceCard>
          );
        })}
      </div>
      <p className="text-[11px] text-muted">
        {selected
          ? selected.wordByWord
            ? `${selected.name} reveals captions word by word as the narration plays.`
            : `${selected.name} shows captions as a short block per scene.`
          : 'Pick how captions should appear.'}
      </p>
    </div>
  );
}
