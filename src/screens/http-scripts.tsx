import { useCallback, useEffect, useState } from 'react';
import type { JobDto, PlatformMetadataDto, ScriptDto, SeriesDto, TopicDto } from '@/api/contracts';
import { describeHttpError } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import { Badge, Button, Field, Input, Panel, PanelHeader, Select, Textarea } from '@/components/ui';

const STATUS_TONE = { DRAFT: 'warning', APPROVED: 'success', REJECTED: 'danger' } as const;

/**
 * HTTP-mode Script Studio (T031): topics, provider-routed generation, script editing, immutable
 * versions, AI rewrite/hook, approval and platform metadata backed by `/api/v1`. Every action is
 * persisted; approved scripts are immutable and edits are rejected by the backend until rejected.
 */
export function HttpScriptsScreen({ workspaceId }: { workspaceId: string | null }) {
  const [seriesList, setSeriesList] = useState<SeriesDto[]>([]);
  const [seriesId, setSeriesId] = useState('');
  const [topics, setTopics] = useState<TopicDto[]>([]);
  const [scripts, setScripts] = useState<ScriptDto[]>([]);
  const [selectedScriptId, setSelectedScriptId] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ key: string; text: string }>({ key: '', text: '' });
  const [versionNote, setVersionNote] = useState('Manual save');
  const [hook, setHook] = useState<string | null>(null);
  const [metadata, setMetadata] = useState<PlatformMetadataDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!workspaceId) {
      return;
    }
    let active = true;
    httpClient
      .listSeries()
      .then((series) => {
        if (!active) return;
        setSeriesList(series);
        setSeriesId(series[0]?.id || '');
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) setError(describeHttpError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [workspaceId]);

  const loadSeriesContent = useCallback(async (targetSeriesId: string) => {
    if (!targetSeriesId) {
      setTopics([]);
      setScripts([]);
      return;
    }
    const [topicList, scriptList] = await Promise.all([
      httpClient.listTopics(targetSeriesId),
      httpClient.listScripts(targetSeriesId),
    ]);
    setTopics(topicList);
    setScripts(scriptList);
    setError(null);
  }, []);

  useEffect(() => {
    if (!seriesId) {
      return;
    }
    let active = true;
    Promise.all([httpClient.listTopics(seriesId), httpClient.listScripts(seriesId)])
      .then(([topicList, scriptList]) => {
        if (!active) return;
        setTopics(topicList);
        setScripts(scriptList);
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) setError(describeHttpError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [seriesId]);

  const script: ScriptDto | null =
    scripts.find((item) => item.id === selectedScriptId) ?? scripts[0] ?? null;
  const draftKey = script ? `${script.id}:${script.updatedAt}:${script.version}` : '';
  const body = draft.key === draftKey ? draft.text : (script?.body ?? '');
  const setBody = (text: string) => setDraft({ key: draftKey, text });

  function newKey(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `key-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  async function run(label: string, action: () => Promise<string | void>, refresh = true) {
    setBusy(label);
    setError(null);
    setMessage(null);
    try {
      const result = await action();
      if (refresh) await loadSeriesContent(seriesId);
      if (result) setMessage(result);
    } catch (err) {
      setError(describeHttpError(err));
    } finally {
      setBusy(null);
    }
  }

  async function waitForJob(job: JobDto): Promise<JobDto> {
    let current = job;
    for (
      let attempt = 0;
      attempt < 120 && (current.status === 'QUEUED' || current.status === 'RUNNING');
      attempt += 1
    ) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      current = await httpClient.getJob(job.id);
    }
    if (current.status === 'QUEUED' || current.status === 'RUNNING') {
      throw new Error(`Job ${job.jobType} did not finish within 30 seconds. Check job status and retry.`);
    }
    if (current.status === 'CANCELLED') {
      throw new Error(`Job ${job.jobType} was cancelled.`);
    }
    if (current.status === 'FAILED') {
      throw new Error(current.error ?? `${job.jobType} failed.`);
    }
    return current;
  }

  function generateTopics() {
    void run('topics', async () => {
      const queued = await httpClient.generateTopics({
        seriesId,
        count: 3,
        idempotencyKey: newKey(),
      });
      const job = await waitForJob(queued);
      return `Topics job ${job.status}: ${job.message ?? 'no message'}`;
    });
  }

  function selectTopic(topic: TopicDto) {
    void run(`select-${topic.id}`, async () => {
      await httpClient.selectTopic(topic.id);
      const linked = scripts.find((item) => item.topicId === topic.id);
      if (linked) setSelectedScriptId(linked.id);
      return `Topic selected: ${topic.title}.`;
    });
  }

  function generateScript(topic: TopicDto) {
    void run(`script-${topic.id}`, async () => {
      const queued = await httpClient.generateScript({
        topicId: topic.id,
        idempotencyKey: newKey(),
      });
      const job = await waitForJob(queued);
      if (job.entityId) setSelectedScriptId(job.entityId);
      setHook(null);
      setMetadata(null);
      return `Script job ${job.status}: ${job.message ?? 'no message'}`;
    });
  }

  function saveScript() {
    const current = script;
    if (!current) return;
    const text = body;
    void run('save', async () => {
      await httpClient.updateScript(current.id, { body: text });
      setDraft({ key: '', text: '' });
      return 'Script saved — scenes and word count refreshed.';
    });
  }

  function snapshotVersion() {
    const current = script;
    if (!current) return;
    const note = versionNote.trim() || 'Manual save';
    void run('version', async () => {
      const version = await httpClient.saveScriptVersion(current.id, { note });
      return `Saved v${version.version} (${version.note}).`;
    });
  }

  function rewriteScript() {
    const current = script;
    if (!current) return;
    void run('rewrite', async () => {
      const updated = await httpClient.rewriteScript(current.id);
      setDraft({ key: '', text: '' });
      setSelectedScriptId(updated.id);
      return `AI rewrite applied → v${updated.version}.`;
    });
  }

  function generateHook() {
    const current = script;
    if (!current) return;
    void run(
      'hook',
      async () => {
        const response = await httpClient.generateScriptHook(current.id);
        setHook(response.hook);
        return 'Hook generated.';
      },
      false,
    );
  }

  function applyHook() {
    if (!hook) return;
    const sceneMatch = body.match(/\[SCENE\s+\d+\]/);
    const hookMatch = body.match(/\[HOOK\][\s\S]*?(?=\n\[SCENE\s+\d+\]|\n\[CTA\]|$)/);
    const next = hookMatch
      ? body.replace(hookMatch[0], `[HOOK]\n${hook}`)
      : sceneMatch
        ? body.replace(sceneMatch[0], `[HOOK]\n${hook}\n\n${sceneMatch[0]}`)
        : `${body.trim()}\n\n[HOOK]\n${hook}`;
    setBody(next);
    setMessage('Hook inserted into the editor — save to persist it.');
  }

  function approveScript() {
    const current = script;
    if (!current) return;
    void run('approve', async () => {
      const updated = await httpClient.approveScript(current.id);
      return `Script approved (v${updated.version}).`;
    });
  }

  function rejectScript() {
    const current = script;
    if (!current) return;
    void run('reject', async () => {
      await httpClient.rejectScript(current.id);
      return 'Script rejected.';
    });
  }

  function generateMetadata() {
    const current = script;
    if (!current) return;
    void run(
      'metadata',
      async () => {
        const response = await httpClient.generateScriptMetadata(current.id);
        setMetadata(response);
        return 'Platform metadata generated.';
      },
      false,
    );
  }

  function handleSeriesChange(event: React.ChangeEvent<HTMLSelectElement>) {
    setSeriesId(event.target.value);
    setSelectedScriptId(null);
    setHook(null);
    setMetadata(null);
    setDraft({ key: '', text: '' });
    setError(null);
    setMessage(null);
  }

  if (!workspaceId) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-semibold tracking-tight">Script studio</h1>
        <Panel className="p-6 text-xs text-muted">
          Select a workspace to generate topics and work on scripts.
        </Panel>
      </div>
    );
  }

  const metadataEntries = metadata
    ? ([
        ['YouTube', metadata.youtube],
        ['Facebook', metadata.facebook],
        ['Instagram', metadata.instagram],
      ] as const)
    : [];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Script studio</h1>
        <p className="mt-1 text-xs text-muted">Topics, scripts and the scene list that feeds your video.</p>
      </div>
      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {error}
        </div>
      ) : null}
      {message ? (
        <div
          role="status"
          className="rounded-lg border border-success/40 bg-success/10 px-4 py-3 text-sm text-success"
        >
          {message}
        </div>
      ) : null}
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full max-w-sm">
          <Field
            label="Series"
            hint={
              seriesList.length === 0
                ? 'Create a content series first.'
                : `${topics.length} topics · ${scripts.length} scripts`
            }
          >
            <Select
              aria-label="Series"
              value={seriesId}
              onChange={handleSeriesChange}
              disabled={seriesList.length === 0}
            >
              {seriesList.length === 0 ? <option value="">No series</option> : null}
              {seriesList.map((series) => (
                <option key={series.id} value={series.id}>
                  {series.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <span className="text-[11px] text-muted">{loading ? 'Loading content…' : ''}</span>
      </div>
      <div className="grid gap-5 xl:grid-cols-[300px_minmax(0,1fr)_360px]">
        <Panel>
          <PanelHeader
            title="Topics"
            subtitle={`${topics.length} in this series`}
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={generateTopics}
                disabled={!seriesId || busy === 'topics'}
              >
                {busy === 'topics' ? 'Generating…' : 'Generate topics'}
              </Button>
            }
          />
          <div className="max-h-[520px] space-y-2 overflow-y-auto p-3">
            {topics.map((topic) => {
              const linked = scripts.find((item) => item.topicId === topic.id);
              const active = script?.topicId === topic.id;
              return (
                <div
                  key={topic.id}
                  className={`rounded-lg border p-2.5 ${
                    active ? 'border-primary/60 bg-primary/10' : 'border-line bg-panel2'
                  }`}
                >
                  <button
                    type="button"
                    className="w-full text-left"
                    onClick={() => selectTopic(topic)}
                  >
                    <div className="text-xs font-medium leading-snug">{topic.title}</div>
                    <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted">
                      <span>{topic.angle}</span>
                      <span className="font-semibold text-primary">{topic.score}</span>
                    </div>
                  </button>
                  <div className="mt-2 flex items-center justify-between">
                    <Badge
                      tone={
                        topic.status === 'USED'
                          ? 'success'
                          : topic.status === 'SELECTED'
                            ? 'primary'
                            : 'neutral'
                      }
                    >
                      {topic.status}
                    </Badge>
                    {linked ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSelectedScriptId(linked.id);
                          setHook(null);
                          setMetadata(null);
                        }}
                      >
                        Open script
                      </Button>
                    ) : (
                      <Button
                        variant="secondary"
                        size="sm"
                        aria-label={`Generate script for ${topic.title}`}
                        onClick={() => generateScript(topic)}
                        disabled={busy === `script-${topic.id}`}
                      >
                        {busy === `script-${topic.id}` ? 'Generating…' : 'Generate script'}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
            {!loading && topics.length === 0 ? (
              <p className="px-2 py-6 text-center text-xs text-muted">
                No topics yet — generate a batch.
              </p>
            ) : null}
          </div>
        </Panel>
        {script ? (
          <Panel>
            <PanelHeader
              title={script.title}
              subtitle={`${
                seriesList.find((series) => series.id === script.seriesId)?.name ?? 'Series'
              } · v${script.version} · ${script.scenes.length} scenes`}
              action={<Badge tone={STATUS_TONE[script.status]}>{script.status}</Badge>}
            />
            <div className="px-4 py-3">
              <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                <span>{script.wordCount} words</span>
                <span>·</span>
                <span>~{script.estimatedDurationSeconds}s narration</span>
                <span>·</span>
                <span>{script.scenes.length} scenes</span>
                {script.status === 'APPROVED' ? (
                  <>
                    <span>·</span>
                    <span className="text-success">Approved — immutable until rejected</span>
                  </>
                ) : null}
              </div>
              <Textarea
                aria-label="Script body"
                rows={20}
                value={body}
                onChange={(event) => setBody(event.target.value)}
                className="font-mono text-[12.5px] leading-relaxed"
                spellCheck={false}
              />
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={saveScript}
                  disabled={busy === 'save' || script.status === 'APPROVED'}
                >
                  {busy === 'save' ? 'Saving…' : 'Save changes'}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={rewriteScript}
                  disabled={busy === 'rewrite' || script.status === 'APPROVED'}
                >
                  {busy === 'rewrite' ? 'Rewriting…' : 'AI rewrite'}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={generateHook}
                  disabled={busy === 'hook'}
                >
                  {busy === 'hook' ? 'Generating…' : 'Generate hook'}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={generateMetadata}
                  disabled={busy === 'metadata'}
                >
                  {busy === 'metadata' ? 'Generating…' : 'Generate metadata'}
                </Button>
              </div>
              <div className="mt-3 flex flex-wrap items-end gap-2">
                <div className="min-w-[220px] flex-1">
                  <Field label="Version note">
                    <Input
                      aria-label="Version note"
                      value={versionNote}
                      onChange={(event) => setVersionNote(event.target.value)}
                      maxLength={200}
                    />
                  </Field>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={snapshotVersion}
                  disabled={busy === 'version'}
                >
                  {busy === 'version' ? 'Saving…' : 'Snapshot version'}
                </Button>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                <Button
                  variant="success"
                  size="sm"
                  onClick={approveScript}
                  disabled={busy === 'approve' || script.status === 'APPROVED'}
                >
                  {busy === 'approve' ? 'Approving…' : 'Approve script'}
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={rejectScript}
                  disabled={busy === 'reject' || script.status === 'REJECTED'}
                >
                  {busy === 'reject' ? 'Rejecting…' : 'Reject script'}
                </Button>
                <span className="text-[10px] text-muted">
                  Creating a video from an approved script is not available on this screen yet.
                </span>
              </div>
            </div>
          </Panel>
        ) : (
          <Panel>
            <div className="px-6 py-12 text-center">
              <div className="text-sm font-semibold">No script selected</div>
              <p className="mx-auto mt-1 max-w-sm text-xs text-muted">
                Pick a topic on the left and generate a script — or generate topics first if this
                series has none yet.
              </p>
            </div>
          </Panel>
        )}
        <div className="space-y-4">          {script ? (
            <>
              <Panel>
                <PanelHeader
                  title="Scene breakdown"
                  subtitle="Derived from the script · drives the video manifest"
                />
                <div className="max-h-[280px] space-y-2 overflow-y-auto px-3 py-3">
                  {script.scenes.map((scene) => (
                    <div key={scene.id} className="rounded-lg border border-line bg-panel2 p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold">Scene {scene.index}</span>
                        <Badge tone="neutral">{scene.durationSeconds}s</Badge>
                      </div>
                      <p className="mt-1.5 text-[11px] leading-relaxed">{scene.narration}</p>
                      <p className="mt-1.5 text-[10px] leading-relaxed text-muted">
                        <span className="font-semibold uppercase tracking-wide">visual</span> ·{' '}
                        {scene.visualPrompt}
                      </p>
                    </div>
                  ))}
                  {script.scenes.length === 0 ? (
                    <p className="px-2 py-4 text-center text-xs text-muted">
                      Add [SCENE n] blocks to generate the breakdown.
                    </p>
                  ) : null}
                </div>
              </Panel>
              <Panel>
                <PanelHeader title="Version history" subtitle={`current v${script.version}`} />
                <div className="space-y-2 px-3 py-3">
                  {[...script.versions].reverse().map((version) => (
                    <div
                      key={version.id}
                      className="rounded-lg border border-line bg-panel2 px-3 py-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold">v{version.version}</span>
                        <span className="text-[10px] text-muted">
                          {new Date(version.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-muted">{version.note}</div>
                      <div className="mt-1 text-[10px] text-muted">
                        {version.wordCount} words · {version.estimatedDurationSeconds}s narration
                      </div>
                    </div>
                  ))}
                </div>
              </Panel>
            </>
          ) : null}
          {hook ? (
            <Panel>
              <PanelHeader title="Generated hook" />
              <div className="space-y-2 p-3">
                <p className="text-xs leading-relaxed">{hook}</p>
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" onClick={applyHook}>
                    Apply hook
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setHook(null)}>
                    Dismiss
                  </Button>
                </div>
              </div>
            </Panel>
          ) : null}
          {metadata ? (
            <Panel>
              <PanelHeader title="Platform metadata" subtitle="Saved with the script." />
              <div className="space-y-2 p-3 text-[11px]">
                {metadataEntries.map(([label, section]) => (
                  <div key={label} className="rounded-lg border border-line bg-panel2 p-2.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-muted">
                      {label}
                    </div>
                    {Object.keys(section).length === 0 ? (
                      <div className="mt-1 text-muted">Not generated.</div>
                    ) : (
                      <dl className="mt-1 space-y-0.5">
                        {Object.entries(section).map(([key, value]) => (
                          <div key={key} className="flex gap-2">
                            <dt className="w-20 shrink-0 text-muted">{key}</dt>
                            <dd className="break-words">
                              {Array.isArray(value) ? value.join(', ') : String(value)}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    )}
                  </div>
                ))}
              </div>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
