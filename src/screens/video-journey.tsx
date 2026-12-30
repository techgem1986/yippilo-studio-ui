import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '@/api/client';
import type { JobDto, PublishingPrivacyDto, ScriptDto, SocialAccountDto, VideoProjectDto } from '@/api/contracts';
import { describeHttpError } from '@/api/http-client';
import { apiMode, httpClient } from '@/api/transport';
import { Button, Field, Input, Panel, Select, Textarea } from '@/components/ui';
import { PLATFORM_META } from '@/data/platforms';
import type { Script, VideoProject } from '@/data/types';
import { toLocalInput } from '@/lib/format';
import { useApp } from '@/store/app-context';

type Step = 1 | 2 | 3 | 4;
type VisualKind = 'IMAGE' | 'VIDEO_CLIP';

/**
 * Requested image dimensions per project aspect ratio. Providers that honour width/height (for
 * example FLUX via Pollinations or Hugging Face) then return a frame that already matches the
 * video; providers that always answer square still work because the renderer fits the picture
 * inside the frame over a blurred backdrop instead of cropping it.
 */
const IMAGE_SIZE_BY_ASPECT: Record<string, { width: number; height: number }> = {
  '9:16': { width: 768, height: 1344 },
  '16:9': { width: 1344, height: 768 },
  '1:1': { width: 1024, height: 1024 },
};

export function imageSizeForAspect(aspectRatio: string | undefined) {
  return IMAGE_SIZE_BY_ASPECT[aspectRatio ?? '9:16'] ?? IMAGE_SIZE_BY_ASPECT['9:16'];
}

function newKey() {
  return `ui-journey-${typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
}

export function VideoJourney({ workspaceId }: { workspaceId: string | null }) {
  const { db, refresh } = useApp();
  const [params, setParams] = useSearchParams();
  const videoId = params.get('video') ?? '';
  const [step, setStep] = useState<Step>(videoId ? 2 : 1);
  const [scripts, setScripts] = useState<ScriptDto[]>([]);
  const [videos, setVideos] = useState<VideoProjectDto[]>([]);
  const [accounts, setAccounts] = useState<SocialAccountDto[]>([]);
  const [loading, setLoading] = useState(apiMode === 'http');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scriptId, setScriptId] = useState('');
  const [visualKind, setVisualKind] = useState<VisualKind>(() => params.get('visuals') === 'VIDEO_CLIP' ? 'VIDEO_CLIP' : 'IMAGE');
  const [visualProgress, setVisualProgress] = useState<string | null>(null);
  const [audioProgress, setAudioProgress] = useState<string | null>(null);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const [accountId, setAccountId] = useState('');
  const [scheduledAt, setScheduledAt] = useState(() => toLocalInput(new Date(Date.now() + 3_600_000).toISOString()));
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [privacy, setPrivacy] = useState<PublishingPrivacyDto>('PRIVATE');
  const [requireApproval, setRequireApproval] = useState(true);
  const request = useRef<{ signature: string; key: string } | null>(null);
  const active = useRef(true);
  const [completed, setCompleted] = useState<string | null>(null);
  const currentStep = videoId ? (step === 1 ? 2 : step) : 1;

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  const load = useCallback(async () => {
    const [nextScripts, nextVideos, nextAccounts] = await Promise.all([
      httpClient.listScripts(), httpClient.listVideos(), httpClient.listSocialAccounts(),
    ]);
    setScripts(nextScripts);
    setVideos(nextVideos);
    setAccounts(nextAccounts);
  }, []);

  useEffect(() => {
    if (apiMode !== 'http' || !workspaceId) return;
    let active = true;
    Promise.all([httpClient.listScripts(), httpClient.listVideos(), httpClient.listSocialAccounts()])
      .then(([nextScripts, nextVideos, nextAccounts]) => {
        if (!active) return;
        setScripts(nextScripts);
        setVideos(nextVideos);
        setAccounts(nextAccounts);
      })
      .catch((err: unknown) => { if (active) setError(describeHttpError(err)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [workspaceId]);

  const scriptList = apiMode === 'http' ? scripts : db.scripts;
  const videoList = apiMode === 'http' ? videos : db.videos.filter((video) => video.workspaceId === workspaceId);
  const accountList = apiMode === 'http' ? accounts : db.socialAccounts.filter((account) => account.workspaceId === workspaceId);
  const approvedScripts = scriptList.filter((script) => script.status === 'APPROVED');
  const connectedAccounts = accountList.filter((account) => account.authorizationStatus === 'CONNECTED');
  const selectedScript = scriptId || approvedScripts[0]?.id || '';
  const selectedAccount = accountId || connectedAccounts[0]?.id || '';
  const account = connectedAccounts.find((item) => item.id === selectedAccount);
  const project = videoList.find((video) => video.id === videoId);
  const missingVisuals = project?.scenes.filter((scene) => !scene.assetId).length ?? 0;
  const ready = project && (apiMode === 'http'
    ? videos.find((video) => video.id === project.id)?.renders.some((render) => render.status === 'SUCCEEDED' && render.outputAvailable)
    : project.productionStatus === 'READY');

  async function waitForVisual(job: JobDto): Promise<JobDto> {
    let current = job;
    for (let attempt = 0; active.current && attempt < 240 && (current.status === 'QUEUED' || current.status === 'RUNNING'); attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      if (!active.current) return current;
      current = await httpClient.getJob(job.id);
    }
    return current;
  }

  async function generateVisuals(target: VideoProjectDto | VideoProject, script: ScriptDto | Script | undefined, kind: VisualKind) {
    const missing = target.scenes.filter((scene) => !scene.assetId);
    if (!missing.length) return;
    for (let index = 0; index < missing.length; index += 1) {
      if (!active.current) return;
      const scene = missing[index];
      setVisualProgress(`Generating ${kind === 'IMAGE' ? 'image' : 'video clip'} ${index + 1} of ${missing.length} (scene ${scene.sceneNumber})…`);
      const sourceScene = script?.scenes.find((item) => item.index === scene.sceneNumber && item.narration === scene.narration);
      const prompt = sourceScene?.visualPrompt?.trim() || scene.narration.trim();
      if (!prompt) throw new Error(`Scene ${scene.sceneNumber} needs a visual description or narration before generation.`);
      try {
        if (apiMode === 'http') {
          const context = sourceScene && target.scriptId
            ? { scriptId: target.scriptId, sceneId: sourceScene.id }
            : { seriesId: target.seriesId ?? undefined, prompt };
          const input = {
            ...context,
            ...(kind === 'IMAGE' ? imageSizeForAspect(target.aspectRatio) : {}),
            idempotencyKey: `journey-visual-${target.id}-${scene.id}-${kind}`,
          };
          const started = kind === 'IMAGE'
            ? await httpClient.generateImage(input)
            : await httpClient.generateVideoClip({ ...input, durationSeconds: Math.max(1, Math.min(300, Math.round(scene.durationSeconds))) });
          if (!active.current) return;
          const done = await waitForVisual(started);
          if (!active.current) return;
          if (done.status !== 'SUCCEEDED' || !done.entityId) {
            throw new Error(done.status === 'QUEUED' || done.status === 'RUNNING'
              ? 'Generation is still running. Retry after it completes.'
              : `Generation ${done.status.toLowerCase()}: ${done.error ?? 'no generated asset was returned'}`);
          }
          const updated = await httpClient.updateVideoScene(target.id, scene.id, { assetId: done.entityId });
          if (!active.current) return;
          setVideos((current) => current.map((video) => video.id === updated.id ? updated : video));
        } else {
          const asset = kind === 'IMAGE'
            ? await api.media.generateImage(target.seriesId ?? '', prompt)
            : await api.media.generateVideoClip(target.seriesId ?? '', prompt, scene.durationSeconds);
          if (!active.current) return;
          await api.videos.updateScene(target.id, scene.id, {
            assetId: asset.id, visualType: kind === 'IMAGE' ? 'IMAGE' : 'VIDEO',
          });
          if (!active.current) return;
          refresh();
        }
      } catch (err) {
        throw new Error(`Scene ${scene.sceneNumber}: ${describeHttpError(err)}`, { cause: err });
      }
    }
  }

  /**
   * Generates the video's voiceover and background music tracks (FR-VID-006) and attaches them to
   * the project. Both are best-effort: a missing provider route or a provider failure is reported
   * as a notice, never a blocker — the scenes are already generated and the video stays renderable.
   */
  async function generateAudioTracks(target: VideoProjectDto, script: ScriptDto | Script | undefined) {
    if (apiMode !== 'http' || !active.current) return;
    const notices: string[] = [];
    let current = target;
    const narrationText = (script?.scenes?.length
      ? script.scenes.map((item) => item.narration).join(' ')
      : current.scenes.map((item) => item.narration).join(' '))
      .replace(/\s+/g, ' ')
      .trim();

    if (!current.narrationTrackId && narrationText) {
      setAudioProgress('Generating voiceover narration…');
      try {
        const job = await httpClient.generateAudio({
          kind: 'AUDIO',
          text: narrationText,
          seriesId: current.seriesId ?? undefined,
          scriptId: current.scriptId ?? undefined,
          idempotencyKey: `journey-narration-${current.id}`,
        });
        const done = await waitForVisual(job);
        if (!active.current) return;
        if (done.status !== 'SUCCEEDED' || !done.entityId) {
          throw new Error(done.error ?? `narration generation ${done.status.toLowerCase()}`);
        }
        current = await httpClient.updateVideo(current.id, { narrationTrackId: done.entityId });
        if (!active.current) return;
        setVideos((videos) => videos.map((video) => (video.id === current.id ? current : video)));
      } catch (err) {
        notices.push(`Voiceover skipped: ${describeHttpError(err)}`);
      }
    }

    if (!current.musicTrackId) {
      setAudioProgress('Generating background music…');
      const seconds = Math.round(current.scenes.reduce((sum, scene) => sum + scene.durationSeconds, 0));
      try {
        const job = await httpClient.generateAudio({
          kind: 'MUSIC',
          prompt: `Background music bed for a short-form social video: ${current.title}`,
          durationSeconds: Math.max(3, Math.min(300, seconds)),
          seriesId: current.seriesId ?? undefined,
          scriptId: current.scriptId ?? undefined,
          idempotencyKey: `journey-music-${current.id}`,
        });
        const done = await waitForVisual(job);
        if (!active.current) return;
        if (done.status !== 'SUCCEEDED' || !done.entityId) {
          throw new Error(done.error ?? `music generation ${done.status.toLowerCase()}`);
        }
        current = await httpClient.updateVideo(current.id, { musicTrackId: done.entityId });
        if (!active.current) return;
        setVideos((videos) => videos.map((video) => (video.id === current.id ? current : video)));
      } catch (err) {
        notices.push(`Background music skipped: ${describeHttpError(err)}`);
      }
    }

    if (active.current) {
      setAudioProgress(null);
      setAudioNotice(notices.length ? notices.join(' ') : null);
    }
  }

  async function createProject() {
    if (!selectedScript) return;
    setBusy(true);
    setError(null);
    setVisualProgress(null);
    let createdProject = false;
    try {
      let created: VideoProjectDto | VideoProject;
      if (apiMode === 'http') {
        const video = await httpClient.createVideo({ scriptId: selectedScript });
        if (!active.current) return;
        setVideos((current) => [...current, video]);
        created = video;
      } else {
        created = await api.videos.createFromScript(selectedScript, { assignExistingAssets: false });
        if (active.current) refresh();
      }
      if (!active.current) return;
      createdProject = true;
      setParams({ video: created.id, visuals: visualKind });
      setStep(2);
      await generateVisuals(created, scriptList.find((script) => script.id === selectedScript), visualKind);
      if (apiMode === 'http' && active.current) {
        await generateAudioTracks(created as VideoProjectDto, scriptList.find((script) => script.id === selectedScript));
      }
    } catch (err) {
      if (active.current) setError(`${describeHttpError(err)}${createdProject ? ' Your project is saved; retry missing visuals below.' : ''}`);
    } finally {
      if (active.current) {
        setBusy(false);
        setVisualProgress(null);
        setAudioProgress(null);
      }
    }
  }

  async function retryVisuals() {
    if (!project) return;
    setBusy(true);
    setError(null);
    try {
      await generateVisuals(project, scriptList.find((script) => script.id === project.scriptId), visualKind);
      if (apiMode === 'http' && active.current) {
        await generateAudioTracks(project as VideoProjectDto, scriptList.find((script) => script.id === project.scriptId));
      }
    } catch (err) {
      if (active.current) setError(`${describeHttpError(err)} Your project is saved; retry missing visuals below.`);
    } finally {
      if (active.current) {
        setBusy(false);
        setVisualProgress(null);
        setAudioProgress(null);
      }
    }
  }

  async function refreshProject() {
    setBusy(true);
    setError(null);
    try {
      if (apiMode === 'http') await load();
      else refresh();
    } catch (err) {
      setError(describeHttpError(err));
    } finally {
      setBusy(false);
    }
  }

  function review() {
    if (!selectedAccount || !project || !ready) {
      setError('Choose a rendered video and a connected account before continuing.');
      return;
    }
    if (apiMode === 'http' && account?.platform === 'INSTAGRAM' && privacy === 'UNLISTED') {
      setError('Instagram posts must be public or private.');
      return;
    }
    const date = new Date(scheduledAt);
    if (!scheduledAt || Number.isNaN(date.getTime()) || date.getTime() <= Date.now()) {
      setError('Choose a valid future publishing time.');
      return;
    }
    setError(null);
    setStep(4);
  }

  async function schedule() {
    if (!project || !ready || !selectedAccount || completed) return;
    const date = new Date(scheduledAt);
    if (!scheduledAt || Number.isNaN(date.getTime()) || date.getTime() <= Date.now()) {
      setError('Choose a valid future publishing time.');
      setStep(3);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const common = { videoProjectId: project.id, socialAccountId: selectedAccount, scheduledAt: date.toISOString(), caption: caption.trim(), requireApproval };
      const signature = JSON.stringify({ ...common, title: title.trim(), privacy });
      if (!request.current || request.current.signature !== signature) {
        request.current = { signature, key: newKey() };
      }
      const job = apiMode === 'http'
        ? await httpClient.createPublishingJob({ ...common, title: title.trim() || undefined, privacy, idempotencyKey: request.current.key })
        : await api.publishing.create(common);
      if (apiMode === 'mock') refresh();
      setCompleted(job.status);
    } catch (err) {
      setError(describeHttpError(err));
    } finally {
      setBusy(false);
    }
  }

  const steps = ['Choose a script', 'Create your video', 'Plan your post', 'Schedule post'];
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">Your creative journey</p>
        <h1 className="mt-1 text-xl font-semibold">Create a video</h1>
        <p className="mt-1 text-xs text-muted">
          From script to scheduled video — take it one step at a time. Your existing studio tools are always available.
        </p>
      </div>
      <ol aria-label="Journey progress" className="grid gap-2 sm:grid-cols-4">
        {steps.map((label, index) => (
          <li key={label} aria-current={currentStep === index + 1 ? 'step' : undefined} className={`rounded-lg border px-3 py-2 text-xs ${currentStep === index + 1 ? 'border-primary bg-primary/10 text-primary' : 'border-line text-muted'}`}>
            <span className="font-semibold">{index + 1}.</span> {label}
          </li>
        ))}
      </ol>
      {!workspaceId ? <Panel className="p-5 text-sm text-muted">Select a workspace to begin.</Panel> : loading ? (
        <Panel className="p-5 text-sm text-muted">Loading your journey…</Panel>
      ) : (
        <Panel className="space-y-5 p-5">
          {error ? <div role="alert" className="rounded-lg border border-danger/30 bg-danger/10 p-3 text-xs text-danger">{error}</div> : null}
          {completed ? (
            <div className="space-y-3">
              <h2 className="text-lg font-semibold">{completed === 'APPROVAL_REQUIRED' ? 'Ready for approval' : completed === 'SCHEDULED' ? 'Your video is scheduled' : 'Post already scheduled'}</h2>
              <p className="text-sm text-muted">{completed === 'APPROVAL_REQUIRED' ? 'Your post is waiting for approval before it can publish.' : completed === 'SCHEDULED' ? 'Your post has been added to the publishing calendar.' : `This post is already ${completed.toLowerCase()}. Check the publishing calendar for details.`}</p>
              <div className="flex flex-wrap items-center gap-3">
                <Link className="text-sm text-primary underline" to="/calendar">View publishing calendar</Link>
                <Button onClick={() => {
                  setCompleted(null);
                  setParams({});
                  setStep(1);
                  setScriptId('');
                  setAccountId('');
                  setTitle('');
                  setCaption('');
                  setPrivacy('PRIVATE');
                  setRequireApproval(true);
                  setScheduledAt(toLocalInput(new Date(Date.now() + 3_600_000).toISOString()));
                  request.current = null;
                }}>Start another video</Button>
              </div>
            </div>
          ) : currentStep === 1 ? (
            <div className="space-y-4">
              <div><h2 className="text-lg font-semibold">Start with your story</h2><p className="mt-1 text-sm text-muted">Choose an approved script to create a video, or continue with an existing project.</p></div>
              <Field label="Approved script">
                <Select value={selectedScript} onChange={(event) => setScriptId(event.target.value)} disabled={!approvedScripts.length}>
                  {!approvedScripts.length ? <option value="">No approved scripts yet</option> : null}
                  {approvedScripts.map((script) => <option key={script.id} value={script.id}>{script.title}</option>)}
                </Select>
              </Field>
              <Field label="Visuals for each scene" hint={apiMode === 'http' ? 'One provider request per scene, plus a voiceover and background-music generation. Generation may incur charges.' : 'Demo mode simulates generated visuals; no real media is created.'}>
                <Select aria-label="Visuals for each scene" value={visualKind} onChange={(event) => setVisualKind(event.target.value === 'VIDEO_CLIP' ? 'VIDEO_CLIP' : 'IMAGE')}>
                  <option value="IMAGE">AI images</option>
                  <option value="VIDEO_CLIP">AI video clips</option>
                </Select>
              </Field>
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="primary" disabled={busy || !selectedScript} onClick={() => void createProject()}>{busy ? 'Creating…' : 'Create video and generate visuals'}</Button>
                <Link className="inline-flex min-h-6 items-center text-sm text-primary underline" to="/scripts">Create or approve a script</Link>
              </div>
              {videoList.length ? <Field label="Or continue an existing video">
                <Select value="" onChange={(event) => { if (event.target.value) { setParams({ video: event.target.value, visuals: visualKind }); setStep(2); } }}>
                  <option value="">Select a video</option>
                  {videoList.map((video) => <option key={video.id} value={video.id}>{video.title}</option>)}
                </Select>
              </Field> : null}
            </div>
          ) : currentStep === 2 ? (
            <div className="space-y-4">
              <div><h2 className="text-lg font-semibold">Bring your video to life</h2><p className="mt-1 text-sm text-muted">Generate visuals for your scenes, then edit and render your video in the editor. Return here when it is ready.</p></div>
              {project ? <>
                <div className="rounded-lg bg-panel2 p-4 text-sm"><strong>{project.title}</strong><p className="mt-1 text-xs text-muted">{ready ? 'A successful render is ready to schedule.' : `Status: ${project.productionStatus}. A successful render is required before scheduling.`}</p></div>
                {visualProgress ? <p role="status" className="text-sm text-primary">{visualProgress} Keep this page open; completed scenes are saved.</p> : null}
                {audioProgress ? <p role="status" className="text-sm text-primary">{audioProgress} Keep this page open; the finished track is attached to the project.</p> : null}
                {audioNotice ? <p role="status" className="rounded-lg border border-line bg-panel2 p-3 text-xs text-muted">{audioNotice}</p> : null}
                {!busy && missingVisuals > 0 ? <>
                  <p className="text-sm text-muted">{missingVisuals} {missingVisuals === 1 ? 'scene needs' : 'scenes need'} visuals. Existing scene assets will be kept.</p>
                  <Field label="Visuals for missing scenes" hint={apiMode === 'http' ? 'Generation may incur provider charges.' : 'Demo visuals are simulated.'}>
                    <Select value={visualKind} onChange={(event) => {
                      const kind = event.target.value === 'VIDEO_CLIP' ? 'VIDEO_CLIP' : 'IMAGE';
                      setVisualKind(kind);
                      setParams({ video: project.id, visuals: kind }, { replace: true });
                    }}><option value="IMAGE">AI images</option><option value="VIDEO_CLIP">AI video clips</option></Select>
                  </Field>
                  <Button onClick={() => void retryVisuals()}>Generate missing visuals</Button>
                </> : null}
                <div className="flex flex-wrap gap-2">
                  {busy ? <Button disabled>Open editor</Button> : <Link to={`/editor?video=${encodeURIComponent(project.id)}&journey=1&visuals=${visualKind}`} className="inline-flex h-9 items-center rounded-lg bg-primary px-3.5 text-sm font-medium text-white">Open editor</Link>}
                  <Button disabled={busy} onClick={() => void refreshProject()}>Refresh status</Button>
                  <Button disabled={!ready || busy} onClick={() => setStep(3)}>Continue to scheduling</Button>
                </div>
              </> : <p className="text-sm text-muted">This project is unavailable in the current workspace. Choose another video.</p>}
              <Button variant="ghost" disabled={busy} onClick={() => { setParams({}); setStep(1); }}>Back to scripts</Button>
            </div>
          ) : currentStep === 3 ? (
            <div className="space-y-4">
              <div><h2 className="text-lg font-semibold">Plan your post</h2><p className="mt-1 text-sm text-muted">Choose where and when to share {project?.title}. Times use your browser’s local timezone.</p></div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Social account"><Select value={selectedAccount} onChange={(event) => setAccountId(event.target.value)}>
                  {!connectedAccounts.length ? <option value="">No connected accounts</option> : null}
                  {connectedAccounts.map((account) => <option key={account.id} value={account.id}>{PLATFORM_META[account.platform].label} · {account.accountName}</option>)}
                </Select></Field>
                <Field label="Publish date and time"><Input type="datetime-local" value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} /></Field>
                {apiMode === 'http' ? <>
                  <Field label="Post title"><Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Defaults to video title" /></Field>
                  <Field label="Privacy"><Select value={privacy} onChange={(event) => setPrivacy(event.target.value as PublishingPrivacyDto)}><option value="PRIVATE">Private</option><option value="UNLISTED" disabled={account?.platform === 'INSTAGRAM'}>Unlisted</option><option value="PUBLIC">Public</option></Select></Field>
                </> : (
                  <p className="text-[11px] leading-relaxed text-muted sm:col-span-2">
                    Post title and privacy are set when you schedule through the local backend.
                  </p>
                )}
                <Field label="Publishing approval"><Select value={requireApproval ? 'yes' : 'no'} onChange={(event) => setRequireApproval(event.target.value === 'yes')}><option value="yes">Require approval</option><option value="no">Publish automatically</option></Select></Field>
                <div className="sm:col-span-2"><Field label="Caption / description"><Textarea rows={3} value={caption} onChange={(event) => setCaption(event.target.value)} /></Field></div>
              </div>
              {!connectedAccounts.length ? <p className="text-sm text-muted"><Link className="text-primary underline" to="/platforms">Connect a social account</Link>, then return via Create a video and choose this project.</p> : null}
              <div className="flex gap-2"><Button variant="ghost" onClick={() => setStep(2)}>Back</Button><Button variant="primary" onClick={review}>Review post</Button></div>
            </div>
          ) : (
            <div className="space-y-4">
              <div><h2 className="text-lg font-semibold">Review your post</h2><p className="mt-1 text-sm text-muted">Make sure everything looks right before scheduling.</p></div>
              <dl className="space-y-2 rounded-lg bg-panel2 p-4 text-sm">
                <div><dt className="text-muted">Video</dt><dd>{project?.title}</dd></div>
                <div><dt className="text-muted">Destination</dt><dd>{account ? `${PLATFORM_META[account.platform].label} · ${account.accountName}` : 'Unavailable'}</dd></div>
                <div><dt className="text-muted">When</dt><dd>{new Date(scheduledAt).toLocaleString()}</dd></div>
                {apiMode === 'http' ? <><div><dt className="text-muted">Title</dt><dd>{title || 'Not set'}</dd></div><div><dt className="text-muted">Privacy</dt><dd>{privacy}</dd></div></> : null}
                <div><dt className="text-muted">Caption</dt><dd className="whitespace-pre-wrap">{caption || 'Not set'}</dd></div>
                <div><dt className="text-muted">Approval</dt><dd>{requireApproval ? 'Required before publishing' : 'Publish automatically'}</dd></div>
              </dl>
              <div className="flex gap-2"><Button variant="ghost" onClick={() => setStep(3)} disabled={busy}>Back</Button><Button variant="primary" onClick={() => void schedule()} disabled={busy}>{busy ? 'Scheduling…' : 'Schedule post'}</Button></div>
            </div>
          )}
        </Panel>
      )}
    </div>
  );
}
