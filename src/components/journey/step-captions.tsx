import type { CSSProperties } from 'react';
import { ChoiceCard, StepHeading } from '@/components/journey/journey-chrome';
import type { JourneyCaptionStyle } from '@/data/journey-catalog';

/** Decorative sample of how each caption style renders the word it is currently speaking. */
function CaptionSample({ id }: { id: string }) {
  const word = 'FOUND';
  const base: CSSProperties = { fontWeight: 800, letterSpacing: '0.02em' };
  switch (id) {
    case 'bold-stroke':
      return (
        <span style={{ ...base, color: '#fff', WebkitTextStroke: '3px #000', paintOrder: 'stroke fill' }}>{word}</span>
      );
    case 'red-highlight':
      return (
        <span className="flex flex-col items-center gap-1">
          <span className="h-4 w-1.5 rounded-sm bg-red-500" aria-hidden />
          <span style={{ ...base, color: '#fff', textShadow: '0 2px 0 #000' }}>{word}</span>
        </span>
      );
    case 'sleek':
      return (
        <span className="flex flex-col items-center gap-1">
          <span className="h-4 w-1.5 rounded-sm bg-white/80" aria-hidden />
          <span style={{ ...base, color: '#fff', textShadow: '0 0 12px rgba(255,255,255,0.95)' }}>{word}</span>
        </span>
      );
    case 'karaoke':
      return (
        <span className="flex flex-col items-center gap-1">
          <span className="rounded-md bg-violet-600 px-1 py-0.5 text-sm leading-none text-white">I</span>
          <span style={{ ...base, color: '#fff', textShadow: '0 2px 0 #000' }}>{word}</span>
        </span>
      );
    case 'majestic':
      return (
        <span className="flex flex-col items-center gap-1">
          <span className="h-4 w-1 -skew-x-12 rounded-sm bg-white/85" aria-hidden />
          <span style={{ ...base, fontStyle: 'italic', color: '#fff', textShadow: '0 3px 6px rgba(0,0,0,0.9)' }}>{word}</span>
        </span>
      );
    case 'beast':
      return <span style={{ ...base, fontStyle: 'italic', fontSize: '1.4rem', color: '#fff', textShadow: '0 3px 4px rgba(0,0,0,0.95)' }}>I</span>;
    case 'classic':
      return <span style={{ fontFamily: 'Georgia, serif', fontSize: '1.4rem', color: '#fff' }}>I</span>;
    case 'minimal':
      return <span style={{ color: '#fff', fontSize: '1.25rem', letterSpacing: '0.08em' }}>i</span>;
    default:
      return <span style={{ ...base, color: '#fff', textShadow: '2px 2px 0 #000' }}>{word}</span>;
  }
}

/** Step 5 — how burned-in captions look in the finished video. */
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
        {styles.map((style) => (
          <ChoiceCard
            key={style.id}
            name="journey-caption-style"
            value={style.id}
            checked={value === style.id}
            onSelect={() => onChange(style.id)}
            className="flex-col gap-2.5 p-2.5"
          >
            <span
              aria-hidden
              className="grid h-20 w-full place-items-center rounded-lg bg-neutral-700 text-neutral-50"
            >
              <CaptionSample id={style.id} />
            </span>
            <span className="block px-0.5 text-sm font-medium">{style.name}</span>
          </ChoiceCard>
        ))}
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
