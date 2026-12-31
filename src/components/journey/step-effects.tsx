import { StepHeading } from '@/components/journey/journey-chrome';
import { Badge, Switch } from '@/components/ui';
import type { JourneyEffect } from '@/data/journey-catalog';

/** Step 6 — optional visual effects applied while the video is generated. */
export function EffectsStep({
  effects,
  glitchEffect,
  animatedHook,
  onToggleGlitch,
  onToggleAnimatedHook,
}: {
  effects: JourneyEffect[];
  glitchEffect: boolean;
  animatedHook: boolean;
  onToggleGlitch: (enabled: boolean) => void;
  onToggleAnimatedHook: (enabled: boolean) => void;
}) {
  const values: Record<string, boolean> = { GLITCH: glitchEffect, ANIMATED_HOOK: animatedHook };
  const toggles: Record<string, (enabled: boolean) => void> = {
    GLITCH: onToggleGlitch,
    ANIMATED_HOOK: onToggleAnimatedHook,
  };
  const active = effects.filter((effect) => values[effect.id]);

  return (
    <div className="space-y-5">
      <StepHeading
        step={6}
        title="Effects"
        optional
        hint="Add visual effects to make your videos more engaging and eye-catching."
      />
      <div className="space-y-3">
        {effects.map((effect) => (
          <div
            key={effect.id}
            className="flex items-start justify-between gap-4 rounded-xl border border-line bg-panel2/40 p-4"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold">{effect.name}</span>
                <Badge tone={effect.badge === 'PREMIUM' ? 'warning' : 'violet'} className="normal-case tracking-normal">
                  {effect.badge}
                </Badge>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted">{effect.description}</p>
            </div>
            <Switch
              checked={values[effect.id]}
              onChange={toggles[effect.id]}
              label={`${effect.name}`}
            />
          </div>
        ))}
      </div>
      <p className="text-[11px] text-muted">
        {active.length === 0
          ? 'No effects selected — you can skip this step.'
          : `${active.map((effect) => effect.name).join(' + ')} will be applied when your visuals are generated.`}
      </p>
    </div>
  );
}
