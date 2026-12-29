import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import api, { snapshot } from '@/api/client';
import { renderWithApp } from '@/test/app-context-stub';
import { VideoJourney } from './video-journey';

describe('VideoJourney in mock mode', () => {
  it('simulates clip generation and assigns the resulting asset to each new scene', async () => {
    const user = userEvent.setup();
    const db = snapshot();
    const script = db.scripts.find((item) => item.status === 'APPROVED')!;
    const scene = script.scenes[0];
    const project = {
      ...db.videos[0], id: 'new-video', scriptId: script.id,
      scenes: [{ ...db.videos[0].scenes[0], id: 'new-scene', sceneNumber: 1, narration: scene.narration, assetId: '' }],
    };
    const asset = { ...db.assets[0], id: 'generated-clip', kind: 'VIDEO_CLIP' as const };
    const create = vi.spyOn(api.videos, 'createFromScript').mockResolvedValue(project);
    const generate = vi.spyOn(api.media, 'generateVideoClip').mockResolvedValue(asset);
    const assign = vi.spyOn(api.videos, 'updateScene').mockResolvedValue();
    renderWithApp(
      <MemoryRouter><VideoJourney workspaceId={db.activeWorkspaceId} /></MemoryRouter>,
      { db, refresh: vi.fn() },
    );

    await user.selectOptions(screen.getByLabelText('Visuals for each scene'), 'VIDEO_CLIP');
    await user.click(screen.getByRole('button', { name: 'Create video and generate visuals' }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('new-video', 'new-scene', {
      assetId: 'generated-clip', visualType: 'VIDEO',
    }));
    expect(create).toHaveBeenCalledWith(script.id, { assignExistingAssets: false });
    expect(generate).toHaveBeenCalledWith(project.seriesId ?? '', scene.visualPrompt, project.scenes[0].durationSeconds);
  });

  it('schedules a rendered project through the prototype transport', async () => {
    const user = userEvent.setup();
    const db = snapshot();
    const video = db.videos[0];
    const account = db.socialAccounts[0];
    video.productionStatus = 'READY';
    account.authorizationStatus = 'CONNECTED';
    account.workspaceId = db.activeWorkspaceId;
    video.workspaceId = db.activeWorkspaceId;
    db.socialAccounts = [account];
    const create = vi.spyOn(api.publishing, 'create').mockResolvedValue({
      ...db.publishingJobs[0],
      status: 'SCHEDULED',
    });
    const refresh = vi.fn();
    renderWithApp(
      <MemoryRouter initialEntries={[`/journey?video=${video.id}`]}>
        <VideoJourney workspaceId={db.activeWorkspaceId} />
      </MemoryRouter>,
      { db, refresh },
    );

    await user.click(screen.getByRole('button', { name: 'Continue to scheduling' }));
    await user.selectOptions(screen.getByLabelText('Publishing approval'), 'no');
    await user.click(screen.getByRole('button', { name: 'Review post' }));
    await user.click(screen.getByRole('button', { name: 'Schedule video' }));
    await waitFor(() => expect(create).toHaveBeenCalledWith(expect.objectContaining({
      videoProjectId: video.id, socialAccountId: account.id, requireApproval: false,
    })));
    expect(await screen.findByRole('heading', { name: 'Your video is scheduled' })).toBeInTheDocument();
    expect(refresh).toHaveBeenCalled();
  });
});
