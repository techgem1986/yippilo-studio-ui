import { useState } from 'react';
import api from '@/api/client';
import { Badge, Button, Field, Input, Modal, Select, Slider } from '@/components/ui';
import { APPROVAL_MODE_LABELS, LANGUAGES, TONES, VISUAL_STYLES } from '@/data/types';
import type { ApprovalMode, Series } from '@/data/types';
import { cn } from '@/lib/utils';
import { useApp } from '@/store/app-context';

const STYLE_TONES = [
  'linear-gradient(135deg,#2b1055,#7f5af0)',
  'linear-gradient(135deg,#3b1721,#f97316)',
  'linear-gradient(135deg,#0b2a4a,#22d3ee)',
  'linear-gradient(135deg,#0f2f24,#34d399)',
  'linear-gradient(135deg,#3a2a12,#f5c451)',
  'linear-gradient(135deg,#111a26,#475569)',
  'linear-gradient(135deg,#3a1030,#f472b6)',
  'linear-gradient(135deg,#12233a,#93c5fd)',
];

const VOICES = ['Serena · English (warm)', 'Marcus · English (deep)', 'Ava · English (bright)', 'Diego · Spanish (energetic)'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function SeriesWizard({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { act, toast } = useApp();
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [nicheName, setNicheName] = useState('');
  const [language, setLanguage] = useState<string>('English');
  const [tone, setTone] = useState<string>('Conversational');
  const [audience, setAudience] = useState('');
  const [duration, setDuration] = useState(60);
  const [aspectRatio, setAspectRatio] = useState<Series['aspectRatio']>('9:16');
  const [visualStyle, setVisualStyle] = useState<string>('Cinematic');
  const [voice, setVoice] = useState(VOICES[0]);
  const [frequency, setFrequency] = useState<Series['schedule']['frequency']>('WEEKLY');
  const [days, setDays] = useState<number[]>([1, 3, 5]);
  const [timeOfDay, setTimeOfDay] = useState('09:00');
  const [dailyLimit, setDailyLimit] = useState(5);
  const [monthlyLimit, setMonthlyLimit] = useState(100);
  const [approvalMode, setApprovalMode] = useState<ApprovalMode>('REVIEW_BEFORE_PUBLISH');

  const toggleDay = (i: number) => setDays((prev) => (prev.includes(i) ? prev.filter((d) => d !== i) : [...prev, i]));

  async function finish() {
    const created = await act('create-series', () =>
      api.series.create({
        name: name.trim() || 'Untitled series',
        nicheName: nicheName.trim() || 'General',
        language,
        tone,
        audience: audience.trim() || 'General audience',
        targetDurationSeconds: duration,
        aspectRatio,
        visualStyle,
        narrationVoice: voice,
        approvalMode,
        schedule: { frequency, daysOfWeek: frequency === 'WEEKLY' ? days : [], timeOfDay },
        budget: { dailyLimit, monthlyLimit, currency: 'USD' },
      }),
    );
    if (created.ok) {
      toast(`Series “${created.value.name}” created`, 'SUCCESS');
      setStep(1);
      setName('');
      setNicheName('');
      onClose();
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      width="max-w-3xl"
      title="New content series"
      subtitle="FR-CONT-001…005 · niche, language, tone, duration and visual identity"
      footer={
        <>
          {step > 1 ? (
            <Button variant="ghost" onClick={() => setStep((s) => s - 1)}>
              Back
            </Button>
          ) : null}
          {step < 4 ? (
            <Button variant="primary" onClick={() => setStep((s) => s + 1)}>
              Continue
            </Button>
          ) : (
            <Button variant="primary" onClick={finish}>
              Create series
            </Button>
          )}
        </>
      }
    >
      <div className="mb-4 flex items-center justify-between text-xs text-muted">
        <div className="flex items-center gap-2">
          {['Basics', 'Format', 'Narration', 'Budget'].map((label, i) => (
            <span key={label} className="flex items-center gap-2">
              <span className={cn('grid h-5 w-5 place-items-center rounded-full border text-[10px] font-semibold', step > i ? 'border-primary/60 bg-primary/15 text-primary' : 'border-line')}>{i + 1}</span>
              {label}
              {i < 3 ? <span className="text-line">→</span> : null}
            </span>
          ))}
        </div>
        <Badge tone="primary">Step {step} of 4</Badge>
      </div>

      {step === 1 ? (
        <div className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Series name">
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tech in 60 Seconds" />
            </Field>
            <Field label="Niche">
              <Input value={nicheName} onChange={(e) => setNicheName(e.target.value)} placeholder="AI & Consumer Tech" />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Language">
              <Select value={language} onChange={(e) => setLanguage(e.target.value)}>
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Tone">
              <Select value={tone} onChange={(e) => setTone(e.target.value)}>
                {TONES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Target audience" hint="Used inside prompt templates for topic and script generation.">
            <Input value={audience} onChange={(e) => setAudience(e.target.value)} placeholder="Tech-curious professionals" />
          </Field>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Field label={`Target duration · ${duration}s`}>
                <Slider value={duration} min={15} max={180} step={5} onChange={setDuration} />
              </Field>
            </div>
            <Field label="Aspect ratio">
              <Select value={aspectRatio} onChange={(e) => setAspectRatio(e.target.value as Series['aspectRatio'])}>
                <option value="9:16">9:16 · vertical</option>
                <option value="1:1">1:1 · square</option>
                <option value="16:9">16:9 · landscape</option>
              </Select>
            </Field>
          </div>

          <div>
            <div className="label-caps mb-2">Visual style ({VISUAL_STYLES.length} presets)</div>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
              {VISUAL_STYLES.map((style, i) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => setVisualStyle(style)}
                  className={cn('overflow-hidden rounded-lg border text-left transition', visualStyle === style ? 'border-primary' : 'border-line hover:border-primary/40')}
                >
                  <span className="block h-12 w-full" style={{ background: STYLE_TONES[i % STYLE_TONES.length] }} />
                  <span className="block truncate px-1.5 py-1 text-[10px] text-muted">{style}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {step === 3 ? (
        <div className="space-y-4">
          <Field label="Narration voice">
            <Select value={voice} onChange={(e) => setVoice(e.target.value)}>
              {VOICES.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Publishing frequency">
              <Select value={frequency} onChange={(e) => setFrequency(e.target.value as Series['schedule']['frequency'])}>
                <option value="DAILY">Daily</option>
                <option value="WEEKLY">Weekly</option>
              </Select>
            </Field>
            <Field label="Time of day">
              <Input type="time" value={timeOfDay} onChange={(e) => setTimeOfDay(e.target.value)} />
            </Field>
          </div>
          {frequency === 'WEEKLY' ? (
            <div>
              <div className="label-caps mb-2">Publishing days</div>
              <div className="flex flex-wrap gap-1.5">
                {DAYS.map((d, i) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDay(i)}
                    className={cn(
                      'h-8 w-10 rounded-lg border text-xs font-medium transition',
                      days.includes(i) ? 'border-primary/60 bg-primary/15 text-primary' : 'border-line bg-panel2 text-muted',
                    )}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {step === 4 ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Daily AI budget (USD)">
              <Input type="number" min={0} value={dailyLimit} onChange={(e) => setDailyLimit(Number(e.target.value))} />
            </Field>
            <Field label="Monthly AI budget (USD)">
              <Input type="number" min={0} value={monthlyLimit} onChange={(e) => setMonthlyLimit(Number(e.target.value))} />
            </Field>
          </div>
          <Field label="Approval mode" hint="Configurable at script, video and publishing level (§11.3).">
            <Select value={approvalMode} onChange={(e) => setApprovalMode(e.target.value as ApprovalMode)}>
              {(Object.keys(APPROVAL_MODE_LABELS) as ApprovalMode[]).map((mode) => (
                <option key={mode} value={mode}>
                  {APPROVAL_MODE_LABELS[mode]}
                </option>
              ))}
            </Select>
          </Field>
          <div className="rounded-lg border border-line bg-panel2 px-3 py-2.5 text-[11px] leading-relaxed text-muted">
            Budgets are enforced before every paid generation (FR-AUTO-009). Fully automated mode still respects spending limits, safety checks
            and platform rules.
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
