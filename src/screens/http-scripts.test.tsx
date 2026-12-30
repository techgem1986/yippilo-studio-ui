import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ScriptDto, SeriesDto, TopicDto } from '@/api/contracts';
import { HttpApiError } from '@/api/http-client';
import { HttpScriptsScreen } from './http-scripts';

const httpClientMock = vi.hoisted(() => ({
  listSeries: vi.fn(),
  listTopics: vi.fn(),
  listScripts: vi.fn(),
  generateTopics: vi.fn(),
  selectTopic: vi.fn(),
  generateScript: vi.fn(),
  updateScript: vi.fn(),
  saveScriptVersion: vi.fn(),
  rewriteScript: vi.fn(),
  generateScriptHook: vi.fn(),
  approveScript: vi.fn(),
  rejectScript: vi.fn(),
  generateScriptMetadata: vi.fn(),
  getJob: vi.fn(),
}));

vi.mock('@/api/transport', () => ({
  apiMode: 'mock',
  isHttpMode: false,
  httpClient: httpClientMock,
}));

const series: SeriesDto = {
  id: 'series-1',
  workspaceId: 'ws-a',
  projectId: 'proj-1',
  name: 'Tech in 60 Seconds',
  nicheId: 'niche-1',
  nicheName: 'AI & Consumer Tech',
  language: 'English',
  tone: 'Conversational',
  audience: 'Tech-curious professionals',
  targetDurationSeconds: 60,
  aspectRatio: '9:16',
  visualStyle: 'Cinematic',
  narrationVoice: 'Serena',
  automationEnabled: false,
  approvalMode: 'REVIEW_BEFORE_PUBLISH',
  schedule: { frequency: 'WEEKLY', daysOfWeek: [1, 3, 5], timeOfDay: '09:00' },
  budget: { dailyLimit: 5, monthlyLimit: 100, currency: 'USD' },
  createdAt: '2026-12-25T10:00:00Z',
};

const topics: TopicDto[] = [
  {
    id: 'topic-1',
    seriesId: 'series-1',
    workspaceId: 'ws-a',
    title: 'Topic alpha',
    angle: 'Data story',
    score: 88,
    status: 'SELECTED',
    createdAt: '2026-12-25T10:00:00Z',
  },
  {
    id: 'topic-2',
    seriesId: 'series-1',
    workspaceId: 'ws-a',
    title: 'Topic beta',
    angle: 'Contrarian',
    score: 74,
    status: 'IDEA',
    createdAt: '2026-12-25T10:01:00Z',
  },
];

const script: ScriptDto = {
  id: 'script-1',
  workspaceId: 'ws-a',
  seriesId: 'series-1',
  topicId: 'topic-1',
  title: 'Topic alpha',
  body: '[HOOK]\nHook line\n\n[SCENE 1]\nScene narration.',
  version: 1,
  status: 'DRAFT',
  wordCount: 7,
  estimatedDurationSeconds: 3,
  scenes: [
    {
      id: 'scene-1',
      index: 1,
      narration: 'Scene narration.',
      visualPrompt: 'Scene narration. — cinematic still, cinematic lighting, 9:16',
      durationSeconds: 1,
    },
  ],
  versions: [
    {
      id: 'v-1',
      version: 1,
      note: 'Generated from topic',
      wordCount: 7,
      estimatedDurationSeconds: 3,
      body: '[HOOK]\nHook line\n\n[SCENE 1]\nScene narration.',
      createdAt: '2026-12-25T10:00:00Z',
    },
  ],
  createdAt: '2026-12-25T10:00:00Z',
  updatedAt: '2026-12-25T10:00:00Z',
};

function prime() {
  httpClientMock.listSeries.mockResolvedValue([series]);
  httpClientMock.listTopics.mockResolvedValue(topics);
  httpClientMock.listScripts.mockResolvedValue([script]);
  httpClientMock.generateTopics.mockResolvedValue({
    id: 'job-1',
    jobType: 'TOPIC_GENERATION',
    status: 'SUCCEEDED',
    progress: 100,
    entityId: 'series-1',
    message: '3 topics generated',
    queue: 'topic-generation',
    error: null,
    attempts: 1,
    createdAt: '2026-12-25T10:00:00Z',
    updatedAt: '2026-12-25T10:00:00Z',
  });
  httpClientMock.selectTopic.mockResolvedValue({ ...topics[1], status: 'SELECTED' });
  httpClientMock.generateScript.mockResolvedValue({
    id: 'job-2',
    jobType: 'SCRIPT_GENERATION',
    status: 'SUCCEEDED',
    progress: 100,
    entityId: 'script-1',
    message: 'Script generated for Topic beta',
    queue: 'script-generation',
    error: null,
    attempts: 1,
    createdAt: '2026-12-25T10:00:00Z',
    updatedAt: '2026-12-25T10:00:00Z',
  });
  httpClientMock.updateScript.mockResolvedValue({ ...script, body: 'Saved body' });
  httpClientMock.saveScriptVersion.mockResolvedValue({
    ...script.versions[0],
    id: 'v-2',
    version: 2,
    note: 'Tightened scene',
  });
  httpClientMock.rewriteScript.mockResolvedValue({ ...script, version: 2, body: 'Rewritten body' });
  httpClientMock.generateScriptHook.mockResolvedValue({ hook: 'A sharper hook.' });
  httpClientMock.approveScript.mockResolvedValue({ ...script, status: 'APPROVED' });
  httpClientMock.rejectScript.mockResolvedValue({ ...script, status: 'REJECTED' });
  httpClientMock.generateScriptMetadata.mockResolvedValue({
    scriptId: 'script-1',
    youtube: { title: 'YT title', tags: ['ai', 'tech'] },
    facebook: {},
    instagram: { caption: 'IG caption' },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  prime();
});

describe('HttpScriptsScreen', () => {
  it('loads persisted topics, script scenes and version history', async () => {
    render(<HttpScriptsScreen workspaceId="ws-a" />);

    const editor = await screen.findByLabelText('Script body');
    expect(editor).toHaveValue(script.body);
    expect(screen.getAllByText('Topic alpha').length).toBeGreaterThan(0);
    expect(screen.getByText('Scene 1')).toBeInTheDocument();
    expect(screen.getByText('Generated from topic')).toBeInTheDocument();
    expect(screen.getByText('DRAFT')).toBeInTheDocument();
    expect(httpClientMock.listSeries).toHaveBeenCalledTimes(1);
    expect(httpClientMock.listTopics).toHaveBeenCalledWith('series-1');
    expect(httpClientMock.listScripts).toHaveBeenCalledWith('series-1');
  });

  it('generates topics through the API, polls queued jobs, and reloads the list', async () => {
    httpClientMock.generateTopics.mockResolvedValueOnce({
      id: 'job-1',
      jobType: 'TOPIC_GENERATION',
      status: 'QUEUED',
      progress: 0,
      entityId: 'series-1',
      message: null,
      queue: 'yippilo.topic.jobs',
      error: null,
      attempts: 0,
      createdAt: '2026-12-25T10:00:00Z',
      updatedAt: '2026-12-25T10:00:00Z',
    });
    httpClientMock.getJob.mockResolvedValueOnce({
      id: 'job-1',
      jobType: 'TOPIC_GENERATION',
      status: 'SUCCEEDED',
      progress: 100,
      entityId: 'series-1',
      message: '3 topics generated',
      queue: 'yippilo.topic.jobs',
      error: null,
      attempts: 1,
      createdAt: '2026-12-25T10:00:00Z',
      updatedAt: '2026-12-25T10:00:00Z',
    });
    const user = userEvent.setup();
    render(<HttpScriptsScreen workspaceId="ws-a" />);
    await screen.findByLabelText('Script body');

    await user.click(screen.getByRole('button', { name: 'Generate topics' }));

    await waitFor(() =>
      expect(httpClientMock.generateTopics).toHaveBeenCalledWith(
        expect.objectContaining({ seriesId: 'series-1', count: 3 }),
      ),
    );
    expect(typeof httpClientMock.generateTopics.mock.calls[0][0].idempotencyKey).toBe('string');
    await waitFor(() => expect(httpClientMock.getJob).toHaveBeenCalledWith('job-1'));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Topics job SUCCEEDED: 3 topics generated'),
    );
    expect(httpClientMock.listTopics).toHaveBeenCalledTimes(2);
  });

  it('generates a script for a topic and selects the generated script', async () => {
    const user = userEvent.setup();
    render(<HttpScriptsScreen workspaceId="ws-a" />);
    await screen.findByLabelText('Script body');

    await user.click(screen.getByRole('button', { name: 'Generate script for Topic beta' }));

    await waitFor(() =>
      expect(httpClientMock.generateScript).toHaveBeenCalledWith(
        expect.objectContaining({ topicId: 'topic-2' }),
      ),
    );
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        'Script job SUCCEEDED: Script generated for Topic beta',
      ),
    );
    expect(httpClientMock.listScripts).toHaveBeenCalledTimes(2);
  });

  it('saves script edits and snapshots versions with notes', async () => {
    const user = userEvent.setup();
    render(<HttpScriptsScreen workspaceId="ws-a" />);
    const editor = await screen.findByLabelText('Script body');
    await user.clear(editor);
    await user.type(editor, 'Edited body with a single scene.');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(httpClientMock.updateScript).toHaveBeenCalledWith('script-1', {
        body: 'Edited body with a single scene.',
      }),
    );
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Script saved'));

    const note = screen.getByLabelText('Version note');
    await user.clear(note);
    await user.type(note, 'Tightened scene');
    await user.click(screen.getByRole('button', { name: 'Snapshot version' }));

    await waitFor(() =>
      expect(httpClientMock.saveScriptVersion).toHaveBeenCalledWith('script-1', {
        note: 'Tightened scene',
      }),
    );
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Saved v2 (Tightened scene).'),
    );
  });

  it('applies AI rewrite, hooks and platform metadata', async () => {
    const user = userEvent.setup();
    render(<HttpScriptsScreen workspaceId="ws-a" />);
    await screen.findByLabelText('Script body');

    await user.click(screen.getByRole('button', { name: 'AI rewrite' }));
    await waitFor(() => expect(httpClientMock.rewriteScript).toHaveBeenCalledWith('script-1'));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('AI rewrite applied → v2.'),
    );

    await user.click(screen.getByRole('button', { name: 'Generate hook' }));
    expect(await screen.findByText('A sharper hook.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Apply hook' }));
    expect((screen.getByLabelText('Script body') as HTMLTextAreaElement).value).toContain(
      'A sharper hook.',
    );

    await user.click(screen.getByRole('button', { name: 'Generate metadata' }));
    await waitFor(() =>
      expect(httpClientMock.generateScriptMetadata).toHaveBeenCalledWith('script-1'),
    );
    expect(await screen.findByText('YT title')).toBeInTheDocument();
    expect(screen.getByText('IG caption')).toBeInTheDocument();
    expect(screen.getByText('Not generated.')).toBeInTheDocument();
  });

  it('approves and rejects scripts and exposes approved-state immutability', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<HttpScriptsScreen workspaceId="ws-a" />);
    await screen.findByLabelText('Script body');

    await user.click(screen.getByRole('button', { name: 'Approve script' }));
    await waitFor(() => expect(httpClientMock.approveScript).toHaveBeenCalledWith('script-1'));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Script approved (v1).'),
    );
    await user.click(screen.getByRole('button', { name: 'Reject script' }));
    await waitFor(() => expect(httpClientMock.rejectScript).toHaveBeenCalledWith('script-1'));
    unmount();

    httpClientMock.listScripts.mockResolvedValue([{ ...script, status: 'APPROVED' }]);
    render(<HttpScriptsScreen workspaceId="ws-a" />);
    await screen.findByLabelText('Script body');
    expect(screen.getByText('Approved — immutable until rejected')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Approve script' })).toBeDisabled();
  });

  it('surfaces backend problem codes and renders the empty state', async () => {
    const user = userEvent.setup();
    httpClientMock.updateScript.mockRejectedValueOnce(
      new HttpApiError({
        status: 409,
        code: 'SCRIPT_APPROVED',
        requestId: 'req-7',
        message: 'Approved scripts are immutable; reject the script before editing.',
      }),
    );
    const { unmount } = render(<HttpScriptsScreen workspaceId="ws-a" />);
    await screen.findByLabelText('Script body');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/immutable.*SCRIPT_APPROVED/);
    unmount();

    httpClientMock.listSeries.mockResolvedValue([]);
    httpClientMock.listTopics.mockResolvedValue([]);
    httpClientMock.listScripts.mockResolvedValue([]);
    render(<HttpScriptsScreen workspaceId="ws-b" />);
    expect(await screen.findByText('No script selected')).toBeInTheDocument();
    await waitFor(() => expect(httpClientMock.listSeries).toHaveBeenCalled());
    expect(screen.getByText('No topics yet — generate a batch.')).toBeInTheDocument();
  });
});
