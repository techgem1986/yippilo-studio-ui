import { ArrowLeft, ArrowRight, Plus, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { AutomationRunDto, SeriesDto, SocialAccountDto, SocialPlatformDto, SocialPlatformReadinessDto } from '@/api/contracts';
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
import { EMPTY_JOURNEY_STATE, clearJourneyDraft, clearJourneyRun, readJourneyDraft, readJourneyRun, writeJourneyDraft, writeJourneyRun } from '@/lib/journey-draft';
import type { JourneyState, JourneyStep, SavedJourneyRun } from '@/lib/journey-draft';
import { followRun, runSummary } from '@/lib/follow-run';
import { dtShort } from '@/lib/format';
import { qualityHoldMessage } from '@/lib/quality-report';
import { useSession } from '@/screens/session-context';
import { useApp } from '@/store/app-context';

const OPTIONAL_STEPS: JourneyStep[] = [3, 6];

interface JourneyResult {
  seriesId: string;
  configId: string;
  seriesName: string;
  mode: 'SERIES' | 'ONCE';
  destinations: string[] | null;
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
  const [restored] = useState((): { run: SavedJourneyRun | null; error: string | null } => {
    try {
      return { run: readJourneyRun(draftKey), error: null };
    } catch {
      return { run: null, error: 'Could not read saved run information. Check run history before starting another video.' };
    }
  });
  const [storageError, setStorageError] = useState(restored.error);
  const [step, setStep] = useState<JourneyStep>(draft?.step ?? 1);
  const [state, setState] = useState<JourneyState>(draft?.state ?? EMPTY_JOURNEY_STATE);
  const [options, setOptions] = useState<JourneyOptions>(LOCAL_JOURNEY_OPTIONS);
  const [accounts, setAccounts] = useState<SocialAccountDto[]>([]);
  const [readiness, setReadiness] = useState<SocialPlatformReadinessDto[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | BannerError | null>(restored.error);
  const [progress, setProgress] = useState<string | null>(null);
  const [result, setResult] = useState<JourneyResult | null>(
    restored.run ? { ...restored.run, mode: 'ONCE', run: null } : null,
  );
  const [confirmStartOver, setConfirmStartOver] = useState(false);
  const [recentRuns, setRecentRuns] = useState<{ run: AutomationRunDto; series: SeriesDto }[]>([]);
  const [historyError, setHistoryError] = useState(false);

  useEffect(() => {
    if (!result) writeJourneyDraft(draftKey, { step, state });
  }, [draftKey, step, state, result]);

  useEffect(() => {
    if (!restored.run) return;
    let active = true;
    httpClient.listAutomationRuns(restored.run.seriesId)
      .then((runs) => {
        if (!active) return;
        const run = runs.find((candidate) => candidate.configId === restored.run?.configId && candidate.trigger === 'MANUAL');
        if (run) {
          setResult((current) => current?.configId === run.configId ? { ...current, run } : current);
        }
      })
      .catch(() => {
        if (active) setError('Could not check the saved run. Check its status before creating another video.');
      });
    return () => { active = false; };
  }, [restored]);

  useEffect(() => {
    if (result) return;
    let active = true;
    Promise.all([httpClient.listAutomationRuns(), httpClient.listSeries('ONE_TIME')])
      .then(([runs, series]) => {
        if (!active) return;
        setHistoryError(false);
        const byId = new Map(series.map((item) => [item.id, item]));
        setRecentRuns(runs.flatMap((run) => {
          const item = byId.get(run.seriesId);
          return item && run.trigger === 'MANUAL' ? [{ run, series: item }] : [];
        }).slice(0, 5));
      })
      .catch(() => { if (active) setHistoryError(true); });
    return () => { active = false; };
  }, [result]);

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
    if (!scheduling && storageError) {
      return setError(storageError);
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
        brandIntroEnabled: state.brandingEnabled ? state.brandIntroEnabled : undefined,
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
        const savedRun = { seriesId: series.id, configId: config.id, seriesName: series.name, destinations };
        try {
          writeJourneyRun(draftKey, savedRun);
        } catch {
          throw new Error('Could not save run recovery information in this tab. The video was not started; enable browser session storage and try again.');
        }
        setResult({ ...savedRun, mode: 'ONCE', run: null });
        setProgress('Generating and publishing your video…');
        run = await httpClient.runAutomationNow(config.id);
        setResult({ ...savedRun, mode: 'ONCE', run });
        // The run executes in the background: the trigger answers as soon as the run is recorded,
        // and the wizard follows it by polling its status. Holding one request open for the whole
        // run is what made a proxy answer 504 while the run was still going.
        await httpClient.pauseAutomation(config.id, 'One-time video');
        run = await followRun(run, (runId) => httpClient.getAutomationRun(runId), setProgress);
      }
      clearJourneyDraft(draftKey);
      setProgress(null);
      setResult({ seriesId: series.id, configId: config.id, seriesName: series.name, mode: state.mode, destinations, run });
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
    try {
      clearJourneyRun(draftKey);
    } catch {
      setError('Could not clear the saved run. Check browser storage before creating another video.');
      return false;
    }
    setStorageError(null);
    clearJourneyDraft(draftKey);
    setResult(null);
    setState(EMPTY_JOURNEY_STATE);
    setStep(1);
    setError(null);
    setProgress(null);
    return true;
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
    if (startOver()) toast('Your choices were cleared. You are back on step 1.', 'SUCCESS');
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
      ? `${state.brandName.trim() || 'Brand name needed'}${state.brandLogoAssetId ? ' · logo' : ''}${state.brandIntroEnabled ? ' · welcome frame' : ' · starts on the story'}`
      : 'Off',
  });

  if (result) {
    const scheduling = result.mode === 'SERIES';
    const run = result.run;
    const runStopped =
      run != null &&
      (run.outcome === 'FAILED' || run.stage === 'SCRIPT_APPROVAL' || run.stage === 'VIDEO_APPROVAL');
    const summary = run ? runSummary(run) : null;
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Panel className="p-6">
          <div className="text-lg font-semibold">
            {scheduling ? 'Series saved' : summary?.title ?? 'Run not yet confirmed'}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">
            {scheduling
              ? 'Yippilo will prepare videos on your schedule. Check the Video Library for publishing status.'
              : summary?.detail ?? 'The request may still be in progress. Check the run status before creating another video.'}
          </p>
          {progress && busy ? <p role="status" className="mt-3 text-xs text-muted">{progress}</p> : null}
          {error ? <ErrorBanner className="mt-3" error={error} /> : null}
          {runStopped && run?.note ? (
            <ErrorBanner
              className="mt-3"
              error={qualityHoldMessage(run.stage, run.note) ?? run.note}
            />
          ) : null}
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
                {result.destinations === null ? 'See Video Library' : result.destinations.length ? result.destinations.join(', ') : 'None'}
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
            {!scheduling ? (
              <Button variant="secondary" size="sm" disabled={busy} onClick={async () => {
                setError(null);
                try {
                  const current = result.run
                    ? await httpClient.getAutomationRun(result.run.id)
                    : (await httpClient.listAutomationRuns(result.seriesId))
                      .find((candidate) => candidate.configId === result.configId && candidate.trigger === 'MANUAL');
                  if (current) {
                    setResult((previous) => previous?.configId === current.configId ? { ...previous, run: current } : previous);
                  }
                  else setError('No run has been confirmed yet. Check again before creating another video.');
                } catch (err) {
                  setError(toErrorBanner(err));
                }
              }}>
                Refresh run status
              </Button>
            ) : null}
            <Button variant="ghost" size="sm" onClick={() => run || scheduling ? startOver() : setConfirmStartOver(true)} disabled={busy}>
              <RotateCcw className="h-3.5 w-3.5" /> Create another
            </Button>
          </div>
        </Panel>
        <Modal
          open={confirmStartOver}
          onClose={() => setConfirmStartOver(false)}
          title="Start another video?"
          subtitle="The previous run could still be processing."
          width="max-w-md"
          footer={
            <>
              <Button variant="ghost" onClick={() => setConfirmStartOver(false)}>Cancel</Button>
              <Button variant="danger" onClick={confirmStartOverNow}>Start another anyway</Button>
            </>
          }
        >
          <p className="text-xs leading-relaxed text-muted">
            Starting again may create a duplicate video and additional charges. Check run status first.
          </p>
        </Modal>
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

      {step === 1 && (recentRuns.length > 0 || historyError) ? (
        <Panel className="p-4">
          <div className="text-sm font-semibold">Recent one-time runs</div>
          {historyError ? (
            <p className="mt-1 text-xs text-danger">Run history is unavailable. Check it before starting a duplicate video.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {recentRuns.map(({ run, series }) => (
                <li key={run.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span>{series.name} · {dtShort(run.startedAt)} · {run.stage.toLowerCase().replace(/_/g, ' ')} · {run.outcome.toLowerCase()}</span>
                  <Button size="sm" variant="secondary" onClick={() => {
                    setError(null);
                    setResult({ seriesId: series.id, configId: run.configId, seriesName: series.name, mode: 'ONCE', destinations: null, run });
                  }}>View status</Button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      ) : null}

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
            introEnabled={state.brandIntroEnabled}
            busy={busy}
            onToggle={(brandingEnabled) => patch({ brandingEnabled })}
            onNameChange={(brandName) => patch({ brandName })}
            onLogoChange={(brandLogoAssetId, brandLogoName) => patch({ brandLogoAssetId, brandLogoName })}
            onLogoRemove={() => patch({ brandLogoAssetId: '', brandLogoName: '' })}
            onIntroChange={(brandIntroEnabled) => patch({ brandIntroEnabled })}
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

