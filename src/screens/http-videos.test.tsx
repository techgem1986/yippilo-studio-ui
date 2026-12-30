import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RenderRecordDto, ScriptDto, VideoProjectDto } from '@/api/contracts';
import { HttpApiError } from '@/api/http-client';
import { HttpVideosScreen } from './http-videos';

const httpClientMock = vi.hoisted(() => ({
  listVideos: vi.fn(),
  listScripts: vi.fn(),
  createVideo: vi.fn(),
  deleteVideo: vi.fn(),
  videoThumbnailUrl: vi.fn(),
  videoDownloadUrl: vi.fn(),
}));

vi.mock('@/api/transport', () => ({
  apiMode: 'mock',
  isHttpMode: false,
  httpClient: httpClientMock,
}));

const approvedScript: ScriptDto = {
  id: 'script-1',
  workspaceId: 'ws-a',
  seriesId: 'series-1',
  topicId: 'topic-1',
  title: 'Launch Script',
  body: '[SCENE 1] Hook',
  version: 1,
  status: 'APPROVED',
  wordCount: 120,
  estimatedDurationSeconds: 48,
  scenes: [],
  versions: [],
  createdAt: '2026-12-26T09:00:00Z',
  updatedAt: '2026-12-26T09:30:00Z',
};

const draftScript: ScriptDto = {
  ...approvedScript,
  id: 'script-2',
  title: 'Draft Script',
  status: 'DRAFT',
};

const succeededRender: RenderRecordDto = {
  id: 'render-1',
  version: 1,
  status: 'SUCCEEDED',
  manifestRevision: 3,
  quality: 'STANDARD',
  aspectRatio: '9:16',
  resolution: '720p',
  fps: 24,
  renderer: 'FFMPEG',
  durationSeconds: 3.5,
  sizeBytes: 250000,
  sizeMb: 0.24,
  format: 'mp4',
  jobId: 'job-1',
  retriedFromRenderId: null,
  outputAvailable: true,
  thumbnailAvailable: true,
  failedReason: null,
  startedAt: null,
  finishedAt: null,
  createdAt: '2026-12-26T10:00:00Z',
};

const project: VideoProjectDto = {
  id: 'video-1',
  workspaceId: 'ws-a',
  seriesId: 'series-1',
  scriptId: 'script-1',
  title: 'Launch Video',
  productionStatus: 'READY',
  aspectRatio: '9:16',
  resolution: '720p',
  fps: 24,
  manifestRevision: 3,
  scenes: [
    {
      id: 'scene-1',
      sceneNumber: 1,
      durationSeconds: 2,
      visualType: 'IMAGE',
      assetId: 'asset-1',
      motionEffect: 'SLOW_ZOOM_IN',
      transition: 'FADE',
      narration: 'First scene',
      subtitle: 'Hello subtitle',
    },
    {
      id: 'scene-2',
      sceneNumber: 2,
      durationSeconds: 1.5,
      visualType: 'VIDEO',
      assetId: 'asset-2',
      motionEffect: 'NONE',
      transition: 'CUT',
      narration: 'Second scene',
      subtitle: '',
    },
  ],
  renders: [succeededRender],
  musicTrackId: null,
  narrationTrackId: null,
  subtitleStyle: 'CAPTION_BLOCK',
  brandWatermark: false,
  createdAt: '2026-12-26T09:00:00Z',
  updatedAt: '2026-12-26T10:00:00Z',
};

beforeEach(() => {
  vi.clearAllMocks();
  httpClientMock.listVideos.mockResolvedValue([project]);
  httpClientMock.listScripts.mockResolvedValue([approvedScript, draftScript]);
  httpClientMock.videoThumbnailUrl.mockImplementation(
    (id: string) => `/api/v1/videos/${id}/thumbnail`,
  );
  httpClientMock.videoDownloadUrl.mockImplementation(
    (id: string) => `/api/v1/videos/${id}/download`,
  );
});

function renderScreen(isAdmin = true) {
  return render(
    <MemoryRouter>
      <HttpVideosScreen workspaceId="ws-a" isAdmin={isAdmin} />
    </MemoryRouter>,
  );
}

describe('HttpVideosScreen', () => {
  it('lists persisted video projects with manifest stats, render status and download', async () => {
    renderScreen();
    expect(await screen.findByRole('heading', { name: 'Launch Video' })).toBeInTheDocument();
    expect(screen.getByText(/2 scenes · .* · 9:16 · 720p @ 24fps/)).toBeInTheDocument();
    expect(screen.getByText('Latest render v1: SUCCEEDED')).toBeInTheDocument();
    expect(screen.getByText('READY')).toBeInTheDocument();
    expect(screen.getByAltText('Launch Video thumbnail')).toHaveAttribute(
      'src',
      '/api/v1/videos/video-1/thumbnail',
    );
    expect(screen.getByRole('link', { name: 'Download Launch Video' })).toHaveAttribute(
      'href',
      '/api/v1/videos/video-1/download',
    );
    expect(screen.getByRole('link', { name: 'Open Launch Video in the editor' })).toHaveAttribute(
      'href',
      '/editor?video=video-1',
    );
  });

  it('creates a video project from the selected approved script', async () => {
    const user = userEvent.setup();
    const created: VideoProjectDto = {
      ...project,
      id: 'video-2',
      title: 'New Project',
      productionStatus: 'DRAFT',
      renders: [],
    };
    httpClientMock.listVideos
      .mockResolvedValueOnce([project])
      .mockResolvedValueOnce([project, created]);
    httpClientMock.createVideo.mockResolvedValue(created);
    renderScreen();
    await screen.findByRole('heading', { name: 'Launch Video' });

    expect(screen.getByLabelText('Approved script')).toHaveValue('script-1');
    expect(screen.queryByRole('option', { name: 'Draft Script' })).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Video title'), 'New Project');
    await user.click(screen.getByRole('button', { name: 'Create video' }));

    await waitFor(() =>
      expect(httpClientMock.createVideo).toHaveBeenCalledWith({
        scriptId: 'script-1',
        title: 'New Project',
      }),
    );
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Created video project “New Project”.'),
    );
    expect(await screen.findByRole('heading', { name: 'New Project' })).toBeInTheDocument();
  });

  it('requires confirmation for ADMIN deletion and hides deletion from members', async () => {
    const user = userEvent.setup();
    httpClientMock.deleteVideo.mockResolvedValue(undefined);
    const { unmount } = renderScreen(true);
    await screen.findByRole('heading', { name: 'Launch Video' });

    await user.click(screen.getByRole('button', { name: 'Delete Launch Video' }));
    expect(httpClientMock.deleteVideo).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Confirm delete Launch Video' }));
    await waitFor(() => expect(httpClientMock.deleteVideo).toHaveBeenCalledWith('video-1'));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        'Deleted video project “Launch Video”.',
      ),
    );
    unmount();

    renderScreen(false);
    await screen.findByRole('heading', { name: 'Launch Video' });
    expect(screen.queryByRole('button', { name: /Delete / })).not.toBeInTheDocument();
  });

  it('shows empty state and surfaces backend errors', async () => {
    httpClientMock.listVideos.mockResolvedValueOnce([]);
    const { unmount } = renderScreen();
    expect(
      await screen.findByText('No video projects yet — create one from an approved script.'),
    ).toBeInTheDocument();
    unmount();

    httpClientMock.listVideos.mockRejectedValueOnce(
      new HttpApiError({ status: 403, code: 'WORKSPACE_ACCESS_DENIED', message: 'Denied.' }),
    );
    renderScreen();
    expect(await screen.findByRole('alert')).toHaveTextContent(/Denied\..*WORKSPACE_ACCESS_DENIED/);
  });
});

