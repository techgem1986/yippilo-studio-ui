import { useState } from 'react';
import type { CapabilityDto, ProviderModelDto } from '@/api/contracts';
import { Button, Input } from '@/components/ui';

const PRICE_FIELDS: Record<CapabilityDto, { key: string; label: string }[]> = {
  TEXT: [
    { key: 'inputPer1k', label: '1k input tokens' },
    { key: 'outputPer1k', label: '1k output tokens' },
  ],
  IMAGE: [{ key: 'perImage', label: 'image' }],
  VISION: [{ key: 'perImage', label: 'image' }],
  VIDEO: [{ key: 'perSecond', label: 'second of video' }],
  SPEECH: [{ key: 'per1kChars', label: '1k characters' }],
  TRANSCRIBE: [{ key: 'perMinute', label: 'minute' }],
  MUSIC: [{ key: 'perMinute', label: 'minute' }],
};

/** The USD prices used to estimate this model's cost. */
export function ModelPriceEditor({
  model,
  busy,
  onSave,
}: {
  model: ProviderModelDto;
  busy: boolean;
  onSave: (prices: Record<string, number>) => void;
}) {
  const [draft, setDraft] = useState<Record<string, string> | null>(null);
  const fields = [
    ...new Map(model.capabilities.flatMap((capability) => PRICE_FIELDS[capability] ?? []).map((field) => [field.key, field])).values(),
  ];
  const current = (key: string) => {
    const value = model.pricing[key];
    return value == null ? '' : String(value);
  };
  const priced = fields.filter((field) => current(field.key) !== '');

  if (draft === null) {
    return (
      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted">
        <span>
          {priced.length === 0
            ? 'No price set'
            : priced.map((field) => `$${current(field.key)} per ${field.label}`).join(' · ')}
          {model.pricing.source === 'manual' ? ' (set by you)' : ''}
        </span>
        <Button
          size="sm"
          variant="ghost"
          aria-label={`Edit price for ${model.displayName}`}
          onClick={() => setDraft(Object.fromEntries(fields.map((field) => [field.key, current(field.key)])))}
        >
          Edit price
        </Button>
      </div>
    );
  }

  return (
    <form
      className="mt-2 flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(
          Object.fromEntries(
            Object.entries(draft)
              .filter(([, value]) => value.trim() !== '')
              .map(([key, value]) => [key, Number(value)]),
          ),
        );
        setDraft(null);
      }}
    >
      {fields.map((field) => (
        <label key={field.key} className="text-[11px] text-muted">
          USD per {field.label}
          <Input
            type="number"
            min={0}
            max={1000}
            step="any"
            className="mt-1 h-8 w-32 text-xs"
            value={draft[field.key] ?? ''}
            onChange={(event) => setDraft({ ...draft, [field.key]: event.target.value })}
          />
        </label>
      ))}
      <Button size="sm" variant="primary" type="submit" disabled={busy}>
        Save price
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>
        Cancel
      </Button>
      {model.pricing.source === 'manual' ? (
        <Button
          size="sm"
          variant="ghost"
          disabled={busy}
          onClick={() => {
            onSave({});
            setDraft(null);
          }}
        >
          Use provider price
        </Button>
      ) : null}
    </form>
  );
}
