import { ChoiceCard, StepHeading } from '@/components/journey/journey-chrome';
import type { JourneyNiche } from '@/data/journey-catalog';

/** Step 1 — pick the niche the videos are about. Predefined list, single choice. */
export function NicheStep({
  niches,
  value,
  onChange,
}: {
  niches: JourneyNiche[];
  value: string;
  onChange: (nicheId: string) => void;
}) {
  return (
    <div className="space-y-5">
      <StepHeading
        step={1}
        title="Choose your niche"
        hint="Pick the topic lane for your videos. Your scripts, topics and visuals are written for it."
      />
      <div className="space-y-2.5" role="radiogroup" aria-label="Niche">
        {niches.map((niche) => (
          <ChoiceCard
            key={niche.id}
            name="journey-niche"
            value={niche.id}
            checked={value === niche.id}
            onSelect={() => onChange(niche.id)}
          >
            <span className="min-w-0">
              <span className="block text-sm font-semibold">{niche.name}</span>
              <span className="mt-0.5 block text-xs text-muted">{niche.description}</span>
            </span>
          </ChoiceCard>
        ))}
      </div>
    </div>
  );
}
