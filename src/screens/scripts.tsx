import { Lightbulb, Plus, RefreshCw, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '@/api/client';
import { ScriptSide } from '@/components/scripts/script-side';
import { Badge, Button, Panel, PanelHeader, Select, Textarea } from '@/components/ui';
import type { Script } from '@/data/types';
import { hoursMinutes } from '@/lib/format';
import { useApp } from '@/store/app-context';

const STATUS_TONE = { DRAFT: 'warning', APPROVED: 'success', REJECTED: 'danger' } as const;

export function ScriptsScreen() {
  const { db, act, isBusy, toast } = useApp();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const seriesFilter = params.get('series') ?? db.series[0]?.id ?? '';
  const [topicId, setTopicId] = useState<string | null>(null);
  const [scriptId, setScriptId] = useState<string | null>(null);
  /** Draft text keyed by `scriptId:version`, so switching scripts or saving a new version resets it without an effect. */
  const [draft, setDraft] = useState<{ key: string; text: string }>({ key: '', text: '' });

  const topics = useMemo(() => db.topics.filter((t) => t.seriesId === seriesFilter), [db.topics, seriesFilter]);
  const seriesScripts = useMemo(() => db.scripts.filter((s) => s.seriesId === seriesFilter), [db.scripts, seriesFilter]);

  const script: Script | null = seriesScripts.find((s) => s.id === scriptId) ?? seriesScripts[0] ?? null;
  const activeTopicId = topicId ?? script?.topicId ?? null;

  const draftKey = script ? `${script.id}:${script.version}` : '';
  const body = draft.key === draftKey ? draft.text : (script?.body ?? '');
  const setBody = (text: string) => setDraft({ key: draftKey, text });

  const words = body.trim().split(/\s+/).filter(Boolean).length;
  const duration = Math.max(1, Math.round(words / 2.5));

  async function generateScript(id: string) {
    const created = await act('script', () => api.scripts.generate(id));
    if (created.ok) {
      setScriptId(created.value.id);
      setTopicId(created.value.topicId);
      toast(`Script generated for “${created.value.title}”`, 'SUCCESS');
    }
  }

  async function saveDraft() {
    if (!script) return;
    const result = await act('save-script', () => api.scripts.update(script.id, body));
    if (result.ok) toast('Script saved — scene breakdown refreshed', 'SUCCESS');
  }

  async function makeVideo() {
    if (!script) return;
    const created = await act('video', () => api.videos.createFromScript(script.id));
    if (created.ok) {
      toast('Video project created from script', 'SUCCESS');
      navigate(`/editor?video=${created.value.id}`);
    }
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[300px_minmax(0,1fr)_360px]">
      <Panel>
        <PanelHeader title="Topics" subtitle={`${topics.length} in this series`} action={<Lightbulb className="h-4 w-4 text-muted" />} />
        <div className="space-y-2 p-3">
          <Select
            className="h-9 text-xs"
            value={seriesFilter}
            onChange={(e) => {
              setParams({ series: e.target.value });
              setScriptId(null);
              setTopicId(null);
            }}
          >
            {db.series.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
          <Button variant="secondary" className="w-full justify-center" onClick={() => act('topics', () => api.topics.generate(seriesFilter))} disabled={isBusy('topics')}>
            {isBusy('topics') ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Generate topics
          </Button>
        </div>
        <div className="max-h-[520px] space-y-2 overflow-y-auto border-t border-line p-3">
          {topics.map((topic) => {
            const linked = db.scripts.find((s) => s.topicId === topic.id);
            return (
              <div key={topic.id} className={`rounded-lg border p-2.5 transition ${activeTopicId === topic.id ? 'border-primary/60 bg-primary/10' : 'border-line bg-panel2 hover:border-primary/30'}`}>
                <button
                  className="w-full text-left"
                  onClick={() => {
                    setTopicId(topic.id);
                    if (linked) setScriptId(linked.id);
                    void act('select-topic', () => api.topics.select(topic.id));
                  }}
                >
                  <div className="text-xs font-medium leading-snug">{topic.title}</div>
                  <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted">
                    <span>{topic.angle}</span>
                    <span className="font-semibold text-primary">{topic.score}</span>
                  </div>
                </button>
                <div className="mt-2 flex items-center justify-between">
                  <Badge tone={topic.status === 'USED' ? 'success' : topic.status === 'SELECTED' ? 'primary' : 'neutral'}>{topic.status}</Badge>
                  {linked ? (
                    <Button variant="ghost" size="sm" onClick={() => setScriptId(linked.id)}>
                      Open
                    </Button>
                  ) : (
                    <Button variant="secondary" size="sm" onClick={() => generateScript(topic.id)} disabled={isBusy('script')}>
                      <Sparkles className="h-3.5 w-3.5" /> Script
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
          {topics.length === 0 ? <div className="px-2 py-6 text-center text-xs text-muted">No topics yet — generate a batch.</div> : null}
        </div>
      </Panel>

      {script ? (
        <Panel>
          <PanelHeader
            title={script.title}
            subtitle={`${db.series.find((s) => s.id === script.seriesId)?.name ?? 'Series'} · topic ${db.topics.find((t) => t.id === script.topicId)?.angle ?? '—'}`}
            action={<Badge tone={STATUS_TONE[script.status]}>{script.status}</Badge>}
          />
          <div className="px-4 py-3">
            <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] text-muted">
              <span>{words} words</span>
              <span>·</span>
              <span>~{hoursMinutes(duration)} narration at 150 wpm</span>
              <span>·</span>
              <span>v{script.version}</span>
              <span>·</span>
              <span>{script.scenes.length} scenes</span>
            </div>

            <Textarea
              rows={22}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="font-mono text-[12.5px] leading-relaxed"
              spellCheck={false}
            />

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" onClick={saveDraft} disabled={isBusy('save-script')}>
                Save changes
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={isBusy('rewrite')}
                onClick={async () => {
                  const hook = await act('rewrite', () => api.scripts.rewrite(script.id));
                  if (hook.ok) toast('Hook rewritten — new version created', 'SUCCESS');
                }}
              >
                <Sparkles className="h-3.5 w-3.5" /> AI rewrite
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={isBusy('hook')}
                onClick={async () => {
                  const hook = await act('hook', () => api.scripts.generateHook(script.id));
                  if (hook.ok) setBody(body.replace(/\[HOOK\][\s\S]*?(?=\[SCENE 1\])/, `[HOOK]\n${hook.value}\n\n`));
                }}
              >
                Generate hook
              </Button>
              <Button variant="ghost" size="sm" onClick={() => act('version', () => api.scripts.saveVersion(script.id, 'Manual save'))}>
                Snapshot version
              </Button>

              <div className="ml-auto flex flex-wrap items-center gap-2">
                <Button
                  variant="success"
                  size="sm"
                  disabled={script.status === 'APPROVED'}
                  onClick={async () => {
                    const result = await act('approve', () => api.scripts.approve(script.id));
                    if (result.ok) toast('Script approved (FR-CONT-010)', 'SUCCESS');
                  }}
                >
                  Approve
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={async () => {
                    const result = await act('reject', () => api.scripts.reject(script.id));
                    if (result.ok) toast('Script rejected', 'WARNING');
                  }}
                >
                  Reject
                </Button>
                <Button variant="primary" size="sm" onClick={makeVideo} disabled={isBusy('video') || script.status !== 'APPROVED'}>
                  Create video project →
                </Button>
                {script.status !== 'APPROVED' ? <span className="text-[10px] text-muted">Approve the script first</span> : null}
              </div>
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-muted">
              The scene breakdown on the right is derived from <span className="font-mono">[SCENE n]</span> blocks and becomes the initial
              scene manifest for the video project (§5.5).
            </p>
          </div>
        </Panel>
      ) : (
        <Panel>
          <div className="px-6 py-12 text-center">
            <div className="text-sm font-semibold">No script selected</div>
            <p className="mx-auto mt-1 max-w-sm text-xs text-muted">
              Pick a topic on the left and generate a script — or create topics first if this series has none yet.
            </p>
          </div>
        </Panel>
      )}


      <div>{script ? <ScriptSide script={script} /> : null}</div>
    </div>
  );
}
