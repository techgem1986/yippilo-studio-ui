import { ArrowLeft, ArrowRight, Plus, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { AutomationRunDto, SocialAccountDto, SocialPlatformDto, SocialPlatformReadinessDto } from '@/api/contracts';
import { toErrorBanner } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import { JourneyProgress } from '@/components/journey/journey-chrome';
import { journeyOptionsFromDto } from '@/components/journey/journey-options';
import { AccountsStep } from '@/components/journey/step-accounts';
import type { JourneyAccount } from '@/components/journey/step-accounts';
import { ArtStyleStep } from '@/components/journey/step-art-style';
import { BrandingStep } from '@/components/journey/step-branding';
import { CaptionStyleStep } from '@/components/journey/step-captions';
import { EffectsStep } from '@/components/journey/step-effects';
import { MusicStep } from '@/components/journey/step-music';
import { NicheStep } from '@/components/journey/step-niche';
import { SeriesDetailsStep } from '@/components/journey/step-series-details';
import { VoiceStep } from '@/components/journey/step-voice';
import { Button, ErrorBanner, Modal, Panel, buttonClass } from '@/components/ui';
import type { BannerError } from '@/components/ui';
import { LOCAL_JOURNEY_OPTIONS } from '@/data/journey-catalog';
import type { JourneyOptions } from '@/data/journey-catalog';
import { PLATFORM_META, PLATFORM_ORDER } from '@/data/platforms';
import type { Platform } from '@/data/types';
import { EMPTY_JOURNEY_STATE, clearJourneyDraft, readJourneyDraft, writeJourneyDraft } from '@/lib/journey-draft';
import type { JourneyState, JourneyStep } from '@/lib/journey-draft';
import { useSession } from '@/screens/session-context';
import { useApp } from '@/store/app-context';

const OPTIONAL_STEPS: JourneyStep[] = [3, 6];

interface JourneyResult {
  seriesId: string;
  seriesName: string;
  mode: 'SERIES' | 'ONCE';
  destinations: string[];
  run: AutomationRunDto | null;
}

/** True when the creator has not made any choice yet — "Start over" then needs no confirmation. */
function journeyUntouched(step: JourneyStep, state: JourneyState): boolean {
  return (
    step === 1 &&
    state.nicheId === '' &&
    state.musicTrackIds.length === 0 &&
    state.customMusicNames.length === 0 &&
    state.accountIds.length === 0 &&
    state.seriesName === '' &&
    !state.glitchEffect &&
    !state.animatedHook &&
    state.mode === 'SERIES'
  );
}

/**
 * Create Video (persona 1): the 9-step journey. Step 8 is optional Branding; step 9 chooses
 * "Publish now" (generate + publish immediately; no series name or schedule) or "Schedule" (save a
 * series on a schedule).
 *
 * The wizard only mounts once the signed-in account is known and is keyed by its id, so a page
 * reload restores the saved draft instead of overwriting it with an empty one (FLOW-001).
 */
export function VideoJourney() {
  const { user, loading } = useSession();
  if (loading) {
    return <div className="mx-auto max-w-3xl text-xs text-muted">Loading…</div>;
  }
  if (!user) return null;
  return <JourneyWizard key={user.id} userId={user.id} />;
}

function JourneyWizard({ userId }: { userId: string }) {
  const { toast } = useApp();
  const draftKey = userId;
  const [draft] = useState(() => readJourneyDraft(draftKey));
  const [step, setStep] = useState<JourneyStep>(draft?.step ?? 1);
  const [state, setState] = useState<JourneyState>(draft?.state ?? EMPTY_JOURNEY_STATE);
  const [options, setOptions] = useState<JourneyOptions>(LOCAL_JOURNEY_OPTIONS);
  const [accounts, setAccounts] = useState<SocialAccountDto[]>([]);
  const [readiness, setReadiness] = useState<SocialPlatformReadinessDto[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | BannerError | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [result, setResult] = useState<JourneyResult | null>(null);
  const [confirmStartOver, setConfirmStartOver] = useState(false);

  useEffect(() => {
    if (!result) writeJourneyDraft(draftKey, { step, state });
  }, [draftKey, step, state, result]);

  useEffect(() => {
    let active = true;
    Promise.all([httpClient.journeyOptions(), httpClient.listSocialAccounts(), httpClient.listSocialPlatforms()])
      .then(([dto, accountList, platformList]) => {
        if (!active) return;
        setOptions(journeyOptionsFromDto(dto));
        setAccounts(accountList);
        setReadiness(platformList);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const niche = options.niches.find((item) => item.id === state.nicheId);
  const voice = options.voices.find((item) => item.id === state.voiceId);
  const language = options.languages.find((item) => item.code === state.languageCode);
  const artStyle = options.artStyles.find((item) => item.id === state.artStyleId);
  const captionStyle = options.captionStyles.find((item) => item.id === state.captionStyleId);
  const journeyAccounts: JourneyAccount[] = useMemo(
    () => accounts.map((account) => ({
      id: account.id,
      platform: account.platform as Platform,
      accountName: account.accountName,
      connected: account.authorizationStatus === 'CONNECTED',
    })),
    [accounts],
  );
  const selectedAccounts = journeyAccounts.filter((account) => account.connected && state.accountIds.includes(account.id));

  function patch(next: Partial<JourneyState>) {
    setState((current) => ({ ...current, ...next }));
  }

  function goTo(target: JourneyStep) {
    if (target > 1 && !niche) return setError('Choose a niche to continue.');
    if (target > 2 && (!state.languageCode || !state.voiceId)) return setError('Choose a language and a voice to continue.');
    if (target > 4 && !state.artStyleId) return setError('Choose an art style to continue.');
    if (target > 5 && !state.captionStyleId) return setError('Choose a caption style to continue.');
    if (target > 8 && state.mode === 'ONCE' && selectedAccounts.length === 0) {
      return setError('Select at least one social account to publish to, or switch to Schedule.');
    }
    setError(null);
    setStep(target);
  }

  async function submit() {
    if (!niche || !voice || !language || !artStyle || !captionStyle) {
      setError('Complete niche, voice, art style and caption style first.');
      return;
    }
    const scheduling = state.mode === 'SERIES';
    if (scheduling) {
      if (!state.seriesName.trim()) return setError('Enter a name for your series.');
      if (state.seriesName.trim().length > 160) return setError('Series name must be 160 characters or fewer.');
      if (!/^\d{2}:\d{2}$/.test(state.publishTime)) return setError('Choose a publish time.');
      if (state.frequency === 'WEEKLY' && state.daysOfWeek.length === 0) return setError('Pick at least one publishing day.');
    } else if (selectedAccounts.length === 0) {
      return setError('Select at least one social account to publish to.');
    }
    if (state.brandingEnabled && !state.brandName.trim()) {
      return setError('Enter a brand name for your branding, or turn branding off.');
    }
    const duration = options.durations.find((d) => d.id === state.durationId) ?? options.durations[0];
    const effects: string[] = [];
    if (state.glitchEffect) effects.push('GLITCH');
    if (state.animatedHook) effects.push('ANIMATED_HOOK');
    setBusy(true);
    setError(null);
    try {
      setProgress('Saving your choices…');
      const series = await httpClient.createSeries({
        name: scheduling ? state.seriesName.trim() : undefined,
        mode: scheduling ? 'SERIES' : 'ONE_TIME',
        nicheName: niche.name,
        language: language.label,
        tone: niche.tone,
        audience: niche.audience,
        targetDurationSeconds: duration?.targetSeconds ?? 30,
        aspectRatio: '9:16',
        visualStyle: artStyle.promptHint || artStyle.name,
        narrationVoice: state.voiceId,
        backgroundMusic: state.musicTrackIds,
        captionStyle: state.captionStyleId,
        visualEffects: effects,
        approvalMode: 'FULLY_AUTOMATED',
        schedule: {
          frequency: state.frequency,
          daysOfWeek: state.frequency === 'WEEKLY' ? state.daysOfWeek : [],
          timeOfDay: state.publishTime,
        },
        brandingEnabled: state.brandingEnabled,
        brandName: state.brandingEnabled ? state.brandName.trim() : undefined,
        brandLogoAssetId:
          state.brandingEnabled && state.brandLogoAssetId ? state.brandLogoAssetId : undefined,
      });
      const destinations = Array.from(
        new Set(selectedAccounts.map((account) => account.platform as SocialPlatformDto)),
      );
      const config = await httpClient.createAutomationConfig({
        seriesId: series.id,
        enabled: true,
        frequency: state.frequency,
        timeOfDay: state.publishTime,
        daysOfWeek: state.frequency === 'WEEKLY' ? state.daysOfWeek : [],
        timezone: browserTimeZone(),
        destinations,
        socialAccountIds: selectedAccounts.map((account) => account.id),
        autoPublish: true,
        // The journey saves the series as FULLY_AUTOMATED and promises generation + publishing with
        // no manual gate. Omitting the approval gates makes the API default them to MANUAL, so the
        // run parks at SCRIPT_APPROVAL and no video is ever created.
        scriptApproval: 'AUTOMATIC',
        videoApproval: 'AUTOMATIC',
        publishingApproval: 'AUTOMATIC',
      });
      let run: AutomationRunDto | null = null;
      if (!scheduling) {
        setProgress('Generating and publishing your video…');
        run = await httpClient.runAutomationNow(config.id);
        await httpClient.pauseAutomation(config.id, 'One-time video');
      }
      clearJourneyDraft(draftKey);
      setProgress(null);
      setResult({ seriesId: series.id, seriesName: series.name, mode: state.mode, destinations, run });
    } catch (err) {
      setError(toErrorBanner(err));
      setProgress(null);
    } finally {
      setBusy(false);
    }
  }

  async function connectAccount(platform: SocialPlatformDto) {
    setError(null);
    try {
      const start = await httpClient.startSocialConnect(platform);
      window.location.assign(start.authorizationUrl);
    } catch (err) {
      setError(toErrorBanner(err));
    }
  }

  function startOver() {
    clearJourneyDraft(draftKey);
    setResult(null);
    setState(EMPTY_JOURNEY_STATE);
    setStep(1);
    setError(null);
    setProgress(null);
  }

  /** FLOW-002: the in-wizard "Start over" asks first when there is anything to lose. */
  function requestStartOver() {
    if (journeyUntouched(step, state)) {
      startOver();
      return;
    }
    setConfirmStartOver(true);
  }

  function confirmStartOverNow() {
    setConfirmStartOver(false);
    startOver();
    toast('Your choices were cleared. You are back on step 1.', 'SUCCESS');
  }

  function browserTimeZone(): string {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  }

  const summaryRows: { label: string; value: string }[] = [];
  if (niche) summaryRows.push({ label: 'Niche', value: niche.name });
  if (voice && language) summaryRows.push({ label: 'Voice', value: `${voice.name} · ${language.label}` });
  if (artStyle) summaryRows.push({ label: 'Art style', value: artStyle.name });
  if (captionStyle) summaryRows.push({ label: 'Captions', value: captionStyle.name });
  summaryRows.push({
    label: 'Publishing to',
    value: selectedAccounts.length
      ? selectedAccounts.map((a) => `${PLATFORM_META[a.platform]?.label ?? a.platform} · ${a.accountName}`).join(', ')
      : 'No accounts selected',
  });
  summaryRows.push({
    label: 'Branding',
    value: state.brandingEnabled
      ? `${state.brandName.trim() || 'Brand name needed'}${state.brandLogoAssetId ? ' · logo' : ''}`
      : 'Off',
  });

  if (result) {
    const scheduling = result.mode === 'SERIES';
    // A one-time run that fails or ends on an approval gate produced no video, so the success copy
    // must not claim the video is on its way.
    const run = result.run;
    const runStopped =
      run != null &&
      (run.outcome === 'FAILED' || run.stage === 'SCRIPT_APPROVAL' || run.stage === 'VIDEO_APPROVAL');
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Panel className="p-6">
          <div className="text-lg font-semibold">
            {scheduling ? 'Series saved' : runStopped ? 'Your video was not generated' : 'Your video is on its way'}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">
            {scheduling
              ? 'Yippilo will generate a new video at every scheduled time and publish it to your selected accounts.'
              : runStopped
                ? 'The run stopped before rendering, so nothing was published. The reason the run reported is below.'
                : 'Yippilo is generating the video and publishing it to your selected accounts with a generated caption, title and hashtags.'}
          </p>
          {runStopped && run?.note ? <ErrorBanner className="mt-3" error={run.note} /> : null}
          <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-muted">Name</dt>
              <dd className="mt-0.5 font-semibold">{result.seriesName}</dd>
            </div>
            <div>
              <dt className="text-muted">Mode</dt>
              <dd className="mt-0.5 font-semibold">{scheduling ? 'Scheduled series' : 'One-time publish'}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-muted">Accounts</dt>
              <dd className="mt-0.5 font-semibold">
                {result.destinations.length ? result.destinations.join(', ') : 'None'}
              </dd>
            </div>
            {result.run ? (
              <div className="sm:col-span-2">
                <dt className="text-muted">Run status</dt>
                <dd className="mt-0.5 font-semibold">
                  {result.run.stage.toLowerCase().replace(/_/g, ' ')} · {result.run.outcome.toLowerCase()}
                </dd>
              </div>
            ) : null}
          </dl>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link to="/videos" className={buttonClass('primary', 'sm')}>
              Open Video Library
            </Link>
            {scheduling ? (
              <Link to="/series" className={buttonClass('secondary', 'sm')}>
                View series
              </Link>
            ) : null}
            <Button variant="ghost" size="sm" onClick={startOver}>
              <RotateCcw className="h-3.5 w-3.5" /> Create another
            </Button>
          </div>
        </Panel>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Create Video</h1>
          <p className="mt-1 text-xs text-muted">Nine quick steps — your choices are saved as you go.</p>
        </div>
        <Button variant="ghost" size="sm" onClick={requestStartOver} disabled={busy}>
          <RotateCcw className="h-3.5 w-3.5" /> Start over
        </Button>
      </div>

      <JourneyProgress step={step} onSelect={(target) => goTo(target)} />

      {error ? <ErrorBanner error={error} /> : null}
      {progress ? (
        <div role="status" className="rounded-lg border border-primary/30 bg-primary/10 px-4 py-3 text-xs text-primary">
          {progress} Keep this page open — finished steps are saved.
        </div>
      ) : null}

      <Panel className="p-4">
        {step === 1 ? (
          <NicheStep niches={options.niches} value={state.nicheId} onChange={(nicheId) => patch({ nicheId })} />
        ) : null}
        {step === 2 ? (
          <VoiceStep
            languages={options.languages}
            voices={options.voices}
            languageCode={state.languageCode}
            voiceId={state.voiceId}
            onLanguageChange={(languageCode) => patch({ languageCode })}
            onVoiceChange={(voiceId) => patch({ voiceId })}
          />
        ) : null}
        {step === 3 ? (
          <MusicStep
            tracks={options.musicTracks}
            selectedTrackIds={state.musicTrackIds}
            customMusicNames={state.customMusicNames}
            onToggleTrack={(trackId, selected) =>
              patch({
                musicTrackIds: selected
                  ? [...state.musicTrackIds, trackId]
                  : state.musicTrackIds.filter((id) => id !== trackId),
              })
            }
            onAddCustomMusic={(names) => patch({ customMusicNames: [...state.customMusicNames, ...names] })}
            onRemoveCustomMusic={(name) =>
              patch({ customMusicNames: state.customMusicNames.filter((item) => item !== name) })
            }
          />
        ) : null}
        {step === 4 ? (
          <ArtStyleStep styles={options.artStyles} value={state.artStyleId} onChange={(artStyleId) => patch({ artStyleId })} />
        ) : null}
        {step === 5 ? (
          <CaptionStyleStep
            styles={options.captionStyles}
            value={state.captionStyleId}
            onChange={(captionStyleId) => patch({ captionStyleId })}
          />
        ) : null}
        {step === 6 ? (
          <EffectsStep
            effects={options.effects}
            glitchEffect={state.glitchEffect}
            animatedHook={state.animatedHook}
            onToggleGlitch={(glitchEffect) => patch({ glitchEffect })}
            onToggleAnimatedHook={(animatedHook) => patch({ animatedHook })}
          />
        ) : null}
        {step === 7 ? (
          <div className="space-y-4">
            <AccountsStep
              accounts={journeyAccounts}
              selectedIds={state.accountIds}
              onToggle={(accountId, selected) =>
                patch({
                  accountIds: selected
                    ? [...state.accountIds, accountId]
                    : state.accountIds.filter((id) => id !== accountId),
                })
              }
            />
            <div className="rounded-xl border border-dashed border-line bg-panel2/40 p-4">
              <div className="text-sm font-semibold">Connect a social account</div>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                You will be sent to the provider to approve access and brought back to this step.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {PLATFORM_ORDER.map((platform) => {
                  const ready = readiness.find((item) => item.platform === platform);
                  return (
                    <Button
                      key={platform}
                      variant="secondary"
                      size="sm"
                      disabled={busy}
                      onClick={() => void connectAccount(platform as SocialPlatformDto)}
                    >
                      <Plus className="h-3.5 w-3.5" /> Connect {PLATFORM_META[platform].label}
                      {ready && !ready.configured ? ' (OAuth not set up)' : ''}
                    </Button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}
        {step === 8 ? (
          <BrandingStep
            enabled={state.brandingEnabled}
            brandName={state.brandName}
            logoAssetId={state.brandLogoAssetId}
            logoName={state.brandLogoName}
            busy={busy}
            onToggle={(brandingEnabled) => patch({ brandingEnabled })}
            onNameChange={(brandName) => patch({ brandName })}
            onLogoChange={(brandLogoAssetId, brandLogoName) => patch({ brandLogoAssetId, brandLogoName })}
            onLogoRemove={() => patch({ brandLogoAssetId: '', brandLogoName: '' })}
          />
        ) : null}
        {step === 9 ? (
          <SeriesDetailsStep durations={options.durations} state={state} onPatch={patch} summary={summaryRows} />
        ) : null}
      </Panel>

      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" onClick={() => goTo(Math.max(1, step - 1) as JourneyStep)} disabled={step === 1 || busy}>
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>
        <div className="flex items-center gap-2">
          {OPTIONAL_STEPS.includes(step) ? (
            <Button variant="ghost" onClick={() => goTo((step + 1) as JourneyStep)} disabled={busy}>
              Skip (optional)
            </Button>
          ) : null}
          {step < 9 ? (
            <Button
              variant="primary"
              onClick={() => goTo((step + 1) as JourneyStep)}
              disabled={busy || (step === 1 && !state.nicheId)}
            >
              Next <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button variant="primary" onClick={() => void submit()} disabled={busy}>
              {busy ? 'Working…' : state.mode === 'SERIES' ? 'Save series' : 'Generate & publish'}
            </Button>
          )}
        </div>
      </div>

      <Modal
        open={confirmStartOver}
        onClose={() => setConfirmStartOver(false)}
        title="Start over?"
        subtitle="This clears the choices you have made on all 9 steps."
        width="max-w-md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmStartOver(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={confirmStartOverNow}>
              Yes, start over
            </Button>
          </>
        }
      >
        <p className="text-xs leading-relaxed text-muted">
          Your niche, voice, music, art style, caption style, effects, accounts, schedule and
          branding go back to the beginning. You will return to step 1.
        </p>
      </Modal>
    </div>
  );
}

