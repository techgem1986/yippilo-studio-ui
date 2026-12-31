import { useState } from 'react';
import { Check } from 'lucide-react';
import { ChoiceCard, StepHeading } from '@/components/journey/journey-chrome';
import type { JourneyArtStyle } from '@/data/journey-catalog';
import { cn } from '@/lib/utils';

/**
 * Step 4 — the visual style every image (and video clip) in the video is generated in. Each card
 * shows the bundled preview thumbnail rendered in that style; if the thumbnail cannot load (demo
 * mode has no backend) the card falls back to the style's gradient swatch.
 */
export function ArtStyleStep({
  styles,
  value,
  onChange,
}: {
  styles: JourneyArtStyle[];
  value: string;
  onChange: (styleId: string) => void;
}) {
  const [failedPreviews, setFailedPreviews] = useState<Record<string, boolean>>({});
  const selected = styles.find((style) => style.id === value);
  return (
    <div className="space-y-5">
      <StepHeading
        step={4}
        title="Art Style"
        hint="Choose the visual style for your video — every generated image and video clip uses it."
      />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" role="radiogroup" aria-label="Art style">
        {styles.map((style) => {
          const isSelected = value === style.id;
          return (
            <ChoiceCard
              key={style.id}
              name="journey-art-style"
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
                className="relative block aspect-[3/4] w-full overflow-hidden rounded-t-[calc(1rem-1px)]"
                style={{ background: style.gradient }}
              >
                {style.previewUrl && !failedPreviews[style.id] ? (
                  <img
                    src={style.previewUrl}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    onError={() =>
                      setFailedPreviews((current) => ({ ...current, [style.id]: true }))
                    }
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.06]"
                  />
                ) : null}
                <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/10" />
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
          ? `${selected.name} is used for every generated image and video clip in this series.`
          : 'Pick the look that fits your niche.'}
      </p>
    </div>
  );
}

