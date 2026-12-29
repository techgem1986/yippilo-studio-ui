import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithApp } from '@/test/app-context-stub';
import { VideoJourney } from './video-journey';

const client = vi.hoisted(() => ({
  listScripts: vi.fn(),
  listVideos: vi.fn(),
  listSocialAccounts: vi.fn(),
  createVideo: vi.fn(),
  generateImage: vi.fn(),
  generateVideoClip: vi.fn(),
  generateAudio: vi.fn(),
  getJob: vi.fn(),
  updateVideo: vi.fn(),
  updateVideoScene: vi.fn(),
  createPublishingJob: vi.fn(),
}));

vi.mock('@/api/transport', () => ({ apiMode: 'http', isHttpMode: true, httpClient: client }));

const script = {
  id: 'script-1', title: 'My story', status: 'APPROVED',
  scenes: [{ id: 'script-scene-1', index: 1, narration: 'First scene', visualPrompt: 'A sunrise' }],
};
const draft = {
  id: 'video-1', scriptId: 'script-1', title: 'My video', productionStatus: 'DRAFT', renders: [],
  scenes: [{ id: 'scene-1', sceneNumber: 1, narration: 'First scene', durationSeconds: 5, assetId: null }],
};
const rendered = {
  ...draft,
  productionStatus: 'READY',
  renders: [{ status: 'SUCCEEDED', outputAvailable: true }],
};
const account = { id: 'account-1', accountName: 'My channel', platform: 'YOUTUBE', authorizationStatus: 'CONNECTED' };

beforeEach(() => {
  vi.resetAllMocks();
  client.listScripts.mockResolvedValue([script, { id: 'draft', title: 'Unapproved', status: 'DRAFT' }]);
  client.listVideos.mockResolvedValue([]);
  client.listSocialAccounts.mockResolvedValue([account]);
  client.generateImage.mockResolvedValue({ status: 'SUCCEEDED', entityId: 'asset-1' });
  client.generateAudio.mockImplementation(async (body: { kind: string }) => ({
    status: 'SUCCEEDED', entityId: body.kind === 'AUDIO' ? 'narration-1' : 'music-1',
  }));
  client.updateVideo.mockImplementation(async (_id: string, patch: Record<string, unknown>) => ({ ...draft, ...patch }));
  client.updateVideoScene.mockResolvedValue({ ...draft, scenes: [{ ...draft.scenes[0], assetId: 'asset-1' }] });
});

function renderJourney(path = '/journey') {
  return renderWithApp(<MemoryRouter initialEntries={[path]}><VideoJourney workspaceId="workspace-1" /></MemoryRouter>);
}

describe('VideoJourney', () => {
  it('creates a project from an approved script and blocks scheduling until a successful render', async () => {
    const user = userEvent.setup();
    client.createVideo.mockResolvedValue(draft);
    renderJourney();

    expect(await screen.findByRole('option', { name: 'My story' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Unapproved' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Create video and generate visuals' }));
    expect(client.createVideo).toHaveBeenCalledWith({ scriptId: 'script-1' });
    expect(await screen.findByRole('link', { name: 'Open editor' })).toHaveAttribute('href', '/editor?video=video-1&journey=1&visuals=IMAGE');
    expect(client.generateImage).toHaveBeenCalledWith({
      scriptId: 'script-1', sceneId: 'script-scene-1',
      width: 768, height: 1344,
      idempotencyKey: 'journey-visual-video-1-scene-1-IMAGE',
    });
    expect(client.updateVideoScene).toHaveBeenCalledWith('video-1', 'scene-1', { assetId: 'asset-1' });
    await waitFor(() => expect(client.updateVideo).toHaveBeenCalledWith('video-1', { musicTrackId: 'music-1' }));
    expect(client.generateAudio).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'AUDIO', text: 'First scene', scriptId: 'script-1',
      idempotencyKey: 'journey-narration-video-1',
    }));
    expect(client.generateAudio).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'MUSIC', durationSeconds: 5, idempotencyKey: 'journey-music-video-1',
    }));
    expect(client.updateVideo).toHaveBeenCalledWith('video-1', { narrationTrackId: 'narration-1' });
    expect(screen.getByRole('button', { name: 'Continue to scheduling' })).toBeDisabled();

    client.listVideos.mockResolvedValue([rendered]);
    await user.click(screen.getByRole('button', { name: 'Refresh status' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continue to scheduling' })).toBeEnabled());
  });

  it('generates clips, preserves completed scenes after failure, and retries only missing visuals', async () => {
    const user = userEvent.setup();
    const secondScene = { id: 'scene-2', sceneNumber: 2, narration: 'Second scene', durationSeconds: 6, assetId: null };
    const twoScenes = { ...draft, scenes: [draft.scenes[0], secondScene] };
    client.listScripts.mockResolvedValue([{
      ...script,
      scenes: [...script.scenes, { id: 'script-scene-2', index: 2, narration: 'Second scene', visualPrompt: 'A sunset' }],
    }]);
    client.createVideo.mockResolvedValue(twoScenes);
    client.generateVideoClip
      .mockResolvedValueOnce({ status: 'SUCCEEDED', entityId: 'clip-1' })
      .mockRejectedValueOnce(new Error('Provider unavailable'))
      .mockResolvedValueOnce({ status: 'SUCCEEDED', entityId: 'clip-2' });
    client.updateVideoScene
      .mockResolvedValueOnce({ ...twoScenes, scenes: [{ ...draft.scenes[0], assetId: 'clip-1' }, secondScene] })
      .mockResolvedValueOnce({ ...twoScenes, scenes: [{ ...draft.scenes[0], assetId: 'clip-1' }, { ...secondScene, assetId: 'clip-2' }] });
    client.updateVideo.mockImplementation(async (_id: string, patch: Record<string, unknown>) => ({
      ...twoScenes,
      scenes: [{ ...draft.scenes[0], assetId: 'clip-1' }, { ...secondScene, assetId: 'clip-2' }],
      ...patch,
    }));
    renderJourney();

    await user.selectOptions(await screen.findByLabelText('Visuals for each scene'), 'VIDEO_CLIP');
    await user.click(screen.getByRole('button', { name: 'Create video and generate visuals' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Scene 2: Provider unavailable');
    expect(screen.getByText('1 scene needs visuals. Existing scene assets will be kept.')).toBeInTheDocument();
    expect(client.generateImage).not.toHaveBeenCalled();
    expect(client.generateVideoClip.mock.calls[0][0]).toMatchObject({
      scriptId: 'script-1', sceneId: 'script-scene-1', durationSeconds: 5,
    });
    const failedKey = client.generateVideoClip.mock.calls[1][0].idempotencyKey;
    await user.click(screen.getByRole('button', { name: 'Generate missing visuals' }));
    await waitFor(() => expect(client.updateVideoScene).toHaveBeenCalledTimes(2));
    expect(client.generateVideoClip).toHaveBeenCalledTimes(3);
    expect(client.generateVideoClip.mock.calls[2][0]).toMatchObject({
      sceneId: 'script-scene-2', idempotencyKey: failedKey,
    });
    expect(screen.queryByRole('button', { name: 'Generate missing visuals' })).not.toBeInTheDocument();
  });

  it('reuses the generation key if assigning a generated asset fails', async () => {
    const user = userEvent.setup();
    client.createVideo.mockResolvedValue(draft);
    client.updateVideoScene.mockReset()
      .mockRejectedValueOnce(new Error('Could not save scene'))
      .mockResolvedValueOnce({ ...draft, scenes: [{ ...draft.scenes[0], assetId: 'asset-1' }] });
    renderJourney();

    await user.click(await screen.findByRole('button', { name: 'Create video and generate visuals' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save scene');
    await user.click(screen.getByRole('button', { name: 'Generate missing visuals' }));
    await waitFor(() => expect(client.updateVideoScene).toHaveBeenCalledTimes(2));
    expect(client.generateImage.mock.calls[1][0].idempotencyKey).toBe(client.generateImage.mock.calls[0][0].idempotencyKey);
  });

  it('keeps the project renderable and reports skipped tracks when voiceover and music fail', async () => {
    const user = userEvent.setup();
    client.createVideo.mockResolvedValue(draft);
    client.generateAudio.mockRejectedValue(new Error('No model is routed for MUSIC_GENERATION'));
    renderJourney();

    await user.click(await screen.findByRole('button', { name: 'Create video and generate visuals' }));
    await waitFor(() => expect(client.generateAudio).toHaveBeenCalledTimes(2));
    expect(await screen.findByText(/Voiceover skipped/)).toHaveTextContent('No model is routed for MUSIC_GENERATION');
    expect(screen.getByText(/Background music skipped/)).toBeInTheDocument();
    expect(client.updateVideo).not.toHaveBeenCalled();
    expect(screen.getByRole('link', { name: 'Open editor' })).toBeInTheDocument();
  });

  it('does not continue assigning visuals after leaving the journey', async () => {
    const user = userEvent.setup();
    let finishGeneration: (job: { status: string; entityId: string }) => void = () => {};
    client.createVideo.mockResolvedValue(draft);
    client.generateImage.mockReturnValue(new Promise((resolve) => { finishGeneration = resolve; }));
    const { unmount } = renderJourney();
    await user.click(await screen.findByRole('button', { name: 'Create video and generate visuals' }));
    await waitFor(() => expect(client.generateImage).toHaveBeenCalledOnce());
    unmount();
    finishGeneration({ status: 'SUCCEEDED', entityId: 'asset-1' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(client.updateVideoScene).not.toHaveBeenCalled();
    expect(client.generateAudio).not.toHaveBeenCalled();
  });

  it('resumes a rendered project, validates the time and schedules after review', async () => {
    const user = userEvent.setup();
    client.listVideos.mockResolvedValue([rendered]);
    client.createPublishingJob.mockResolvedValue({ status: 'APPROVAL_REQUIRED' });
    renderJourney('/journey?video=video-1');

    await user.click(await screen.findByRole('button', { name: 'Continue to scheduling' }));
    await user.clear(screen.getByLabelText('Publish date and time'));
    await user.click(screen.getByRole('button', { name: 'Review post' }));
    expect(screen.getByRole('alert')).toHaveTextContent('valid future');

    await user.type(screen.getByLabelText('Publish date and time'), '2099-01-01T10:00');
    await user.type(screen.getByLabelText('Post title'), 'Video title');
    await user.type(screen.getByLabelText('Caption / description'), 'A caption');
    await user.click(screen.getByRole('button', { name: 'Review post' }));
    expect(screen.getByRole('heading', { name: 'Review your post' })).toBeInTheDocument();
    expect(client.createPublishingJob).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Schedule video' }));
    await waitFor(() => expect(client.createPublishingJob).toHaveBeenCalledOnce());
    expect(client.createPublishingJob.mock.calls[0][0]).toMatchObject({
      videoProjectId: 'video-1', socialAccountId: 'account-1', title: 'Video title',
      caption: 'A caption', privacy: 'PRIVATE', requireApproval: true,
      idempotencyKey: expect.stringMatching(/^ui-journey-/),
    });
    expect(await screen.findByRole('heading', { name: 'Ready for approval' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Schedule video' })).not.toBeInTheDocument();
  });

  it('shows missing account guidance and preserves the idempotency key after a failed request', async () => {
    const user = userEvent.setup();
    client.listVideos.mockResolvedValue([rendered]);
    client.listSocialAccounts.mockResolvedValueOnce([]);
    const { unmount } = renderJourney('/journey?video=video-1');
    await user.click(await screen.findByRole('button', { name: 'Continue to scheduling' }));
    expect(screen.getByRole('link', { name: 'Connect a social account' })).toHaveAttribute('href', '/platforms');
    await user.click(screen.getByRole('button', { name: 'Review post' }));
    expect(screen.getByRole('alert')).toHaveTextContent('connected account');
    unmount();

    client.listSocialAccounts.mockResolvedValue([account]);
    client.createPublishingJob.mockRejectedValueOnce(new Error('Network failed')).mockResolvedValueOnce({ status: 'SCHEDULED' });
    renderJourney('/journey?video=video-1');
    await user.click(await screen.findByRole('button', { name: 'Continue to scheduling' }));
    await user.click(screen.getByRole('button', { name: 'Review post' }));
    await user.click(screen.getByRole('button', { name: 'Schedule video' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Network failed');
    await user.click(screen.getByRole('button', { name: 'Schedule video' }));
    await screen.findByRole('heading', { name: 'Your video is scheduled' });
    expect(client.createPublishingJob.mock.calls[1][0].idempotencyKey).toBe(client.createPublishingJob.mock.calls[0][0].idempotencyKey);
  });

  it('requires a supported privacy setting when switching to Instagram', async () => {
    const user = userEvent.setup();
    client.listVideos.mockResolvedValue([rendered]);
    client.listSocialAccounts.mockResolvedValue([
      account,
      { ...account, id: 'instagram', platform: 'INSTAGRAM', accountName: 'Creator' },
    ]);
    renderJourney('/journey?video=video-1');
    await user.click(await screen.findByRole('button', { name: 'Continue to scheduling' }));
    await user.selectOptions(screen.getByLabelText('Privacy'), 'UNLISTED');
    await user.selectOptions(screen.getByLabelText('Social account'), 'instagram');
    await user.click(screen.getByRole('button', { name: 'Review post' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Instagram posts must be public or private');
    expect(client.createPublishingJob).not.toHaveBeenCalled();
    await user.selectOptions(screen.getByLabelText('Privacy'), 'PUBLIC');
    await user.click(screen.getByRole('button', { name: 'Review post' }));
    expect(screen.getByRole('heading', { name: 'Review your post' })).toBeInTheDocument();
  });
});
