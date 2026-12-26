import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  JobDto,
  MediaAssetDto,
  RenderRecordDto,
  VideoProjectDto,
} from '@/api/contracts';
import { HttpEditorScreen } from './http-editor';

const httpClientMock = vi.hoisted(() => ({
  listVideos: vi.fn(),
  listMedia: vi.fn(),
  getVideo: vi.fn(),
  updateVideo: vi.fn(),
  updateVideoScene: vi.fn(),
  addVideoScene: vi.fn(),
  deleteVideoScene: vi.fn(),
  reorderVideoScenes: vi.fn(),
  renderVideo: vi.fn(),
  retryVideoRender: vi.fn(),
  getJob: vi.fn(),
  videoPreviewUrl: vi.fn(),
  videoDownloadUrl: vi.fn(),
  videoThumbnailUrl: vi.fn(),
  mediaDownloadUrl: vi.fn(),
}));

vi.mock('@/api/transport', () => ({
  apiMode: 'mock',
  isHttpMode: false,
  httpClient: httpClientMock,
}));

vi.mock('./http-workspace-context', () => ({
  useHttpWorkspace: () => ({ activeWorkspaceId: 'ws-a' }),
}));

const imageAsset: MediaAssetDto = {
  id: 'asset-image',
  workspaceId: 'ws-a',
  kind: 'IMAGE',
  label: 'Poster',
  prompt: 'A poster',
  providerId: null,
  modelId: null,
  source: 'UPLOAD',
  licensing: 'CC0-1.0',
  attribution: null,
  provenance: 'Uploaded file poster.png',
  contentType: 'image/png',
  sizeBytes: 1024,
  width: 512,
  height: 512,
  durationSeconds: null,
  costUsd: 0,
  costType: 'ESTIMATED',
  currentVersion: 1,
  seriesId: null,
  scriptId: null,
  sceneId: null,
  createdAt: '2026-12-26T09:00:00Z',
  updatedAt: '2026-12-26T09:00:00Z',
};

const clipAsset: MediaAssetDto = {
  ...imageAsset,
  id: 'asset-clip',
  kind: 'VIDEO_CLIP',
  label: 'Clip',
  contentType: 'video/mp4',
};

const audioAsset: MediaAssetDto = {
  ...imageAsset,
  id: 'asset-audio',
  kind: 'AUDIO',
  label: 'Narration',
  contentType: 'audio/wav',
};

const musicAsset: MediaAssetDto = {
  ...imageAsset,
  id: 'asset-music',
  kind: 'MUSIC',
  label: 'Anthem',
  contentType: 'audio/wav',
};

const failedRender: RenderRecordDto = {
  id: 'render-1',
  version: 1,
  status: 'FAILED',
  manifestRevision: 2,
  quality: 'DRAFT',
  aspectRatio: '9:16',
  resolution: '1080p',
  fps: 30,
  renderer: 'FFMPEG',
  durationSeconds: null,
  sizeBytes: null,
  sizeMb: null,
  format: 'mp4',
  jobId: 'job-1',
  retriedFromRenderId: null,
  outputAvailable: false,
  thumbnailAvailable: false,
  failedReason: 'FFMPEG_FAILED: corrupt input',
  startedAt: null,
  finishedAt: null,
  createdAt: '2026-12-26T10:00:00Z',
};

const succeededRender: RenderRecordDto = {
  ...failedRender,
  id: 'render-2',
  version: 2,
  status: 'SUCCEEDED',
  quality: 'STANDARD',
  resolution: '720p',
  fps: 24,
  durationSeconds: 3.5,
  sizeBytes: 240000,
  sizeMb: 0.23,
  outputAvailable: true,
  thumbnailAvailable: true,
  failedReason: null,
};

const draftProject: VideoProjectDto = {
  id: 'video-1',
  workspaceId: 'ws-a',
  seriesId: 'series-1',
  scriptId: 'script-1',
  title: 'Launch Video',
  productionStatus: 'DRAFT',
  aspectRatio: '9:16',
  resolution: '1080p',
  fps: 30,
  manifestRevision: 2,
  scenes: [
    {
      id: 'scene-1',
      sceneNumber: 1,
      durationSeconds: 2,
      visualType: 'IMAGE',
      assetId: null,
      motionEffect: 'NONE',
      transition: 'CUT',
      narration: 'First scene narration',
      subtitle: '',
    },
    {
      id: 'scene-2',
      sceneNumber: 2,
      durationSeconds: 1.5,
      visualType: 'VIDEO',
      assetId: 'asset-clip',
      motionEffect: 'NONE',
      transition: 'CUT',
      narration: 'Second scene narration',
      subtitle: '',
    },
  ],
  renders: [],
  musicTrackId: null,
  narrationTrackId: null,
  subtitleStyle: 'CAPTION_BLOCK',
  brandWatermark: false,
  createdAt: '2026-12-26T09:00:00Z',
  updatedAt: '2026-12-26T09:30:00Z',
};

const readyProject: VideoProjectDto = {
  ...draftProject,
  productionStatus: 'READY',
  resolution: '720p',
  fps: 24,
  manifestRevision: 3,
  renders: [succeededRender],
  updatedAt: '2026-12-26T10:05:00Z',
};

const failedProject: VideoProjectDto = {
  ...draftProject,
  productionStatus: 'FAILED',
  renders: [failedRender],
  updatedAt: '2026-12-26T10:01:00Z',
};

function job(overrides: Partial<JobDto> = {}): JobDto {
  return {
    id: 'job-1',
    jobType: 'VIDEO_RENDER',
    status: 'RUNNING',
    progress: 35,
    entityId: 'render-1',
    message: 'Rendering with FFmpeg',
    queue: 'video-render',
    error: null,
    attempts: 1,
    createdAt: '2026-12-26T10:00:00Z',
    updatedAt: '2026-12-26T10:00:01Z',
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  httpClientMock.listVideos.mockResolvedValue([draftProject]);
  httpClientMock.listMedia.mockResolvedValue({
    items: [imageAsset, clipAsset, audioAsset, musicAsset],
    page: 0,
    size: 100,
    totalElements: 4,
  });
  httpClientMock.getVideo.mockResolvedValue(readyProject);
  httpClientMock.updateVideo.mockResolvedValue(draftProject);
  httpClientMock.updateVideoScene.mockResolvedValue(draftProject);
  httpClientMock.reorderVideoScenes.mockResolvedValue(draftProject);
  httpClientMock.deleteVideoScene.mockResolvedValue(draftProject);
  httpClientMock.videoPreviewUrl.mockImplementation(
    (id: string) => `/api/v1/videos/${id}/preview`,
  );
  httpClientMock.videoDownloadUrl.mockImplementation(
    (id: string) => `/api/v1/videos/${id}/download`,
  );
  httpClientMock.videoThumbnailUrl.mockImplementation(
    (id: string) => `/api/v1/videos/${id}/thumbnail`,
  );
  httpClientMock.mediaDownloadUrl.mockImplementation(
    (id: string) => `/api/v1/media/${id}/download`,
  );
});

function renderEditor() {
  return render(
    <MemoryRouter initialEntries={['/editor?video=video-1']}>
      <HttpEditorScreen />
    </MemoryRouter>,
  );
}

describe('HttpEditorScreen', () => {
  it('loads the manifest and media rail, assigns a scene asset and saves scene edits', async () => {
    const user = userEvent.setup();
    const withAsset: VideoProjectDto = {
      ...draftProject,
      manifestRevision: 3,
      scenes: draftProject.scenes.map((scene) =>
        scene.id === 'scene-1' ? { ...scene, assetId: 'asset-image' } : scene,
      ),
    };
    httpClientMock.updateVideoScene.mockResolvedValueOnce(withAsset).mockResolvedValueOnce({
      ...withAsset,
      manifestRevision: 4,
      scenes: withAsset.scenes.map((scene) =>
        scene.id === 'scene-1'
          ? {
              ...scene,
              durationSeconds: 2.5,
              motionEffect: 'PAN_LEFT',
              transition: 'FADE',
              subtitle: 'New subtitle',
            }
          : scene,
      ),
    });
    renderEditor();
    expect(await screen.findByRole('heading', { name: 'Launch Video' })).toBeInTheDocument();
    expect(screen.getByText(/2 scenes · .* · 9:16 · 1080p @ 30fps/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Select scene 1' })).toBeInTheDocument();
    expect(screen.getByText(/Asset: No asset \(IMAGE\)/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Use asset Poster' }));
    await waitFor(() =>
      expect(httpClientMock.updateVideoScene).toHaveBeenCalledWith('video-1', 'scene-1', {
        assetId: 'asset-image',
      }),
    );
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Scene asset set to “Poster”.'),
    );

    const duration = screen.getByLabelText('Scene duration');
    await user.clear(duration);
    await user.type(duration, '2.5');
    await user.selectOptions(screen.getByLabelText('Motion effect'), 'PAN_LEFT');
    await user.selectOptions(screen.getByLabelText('Transition'), 'FADE');
    await user.clear(screen.getByLabelText('Scene subtitle'));
    await user.type(screen.getByLabelText('Scene subtitle'), 'New subtitle');
    await user.click(screen.getByRole('button', { name: 'Save scene' }));
    await waitFor(() =>
      expect(httpClientMock.updateVideoScene).toHaveBeenLastCalledWith('video-1', 'scene-1', {
        durationSeconds: 2.5,
        motionEffect: 'PAN_LEFT',
        transition: 'FADE',
        narration: 'First scene narration',
        subtitle: 'New subtitle',
      }),
    );
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Scene saved.'));
  });

  it('saves project settings, reorders scenes and removes a scene', async () => {
    const user = userEvent.setup();
    renderEditor();
    await screen.findByRole('heading', { name: 'Launch Video' });

    await user.selectOptions(screen.getByLabelText('Resolution'), '720p');
    await user.selectOptions(screen.getByLabelText('FPS'), '24');
    await user.click(screen.getByLabelText('Brand watermark'));
    await user.selectOptions(screen.getByLabelText('Music track'), 'asset-music');
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    await waitFor(() =>
      expect(httpClientMock.updateVideo).toHaveBeenCalledWith(
        'video-1',
        expect.objectContaining({
          aspectRatio: '9:16',
          resolution: '720p',
          fps: 24,
          brandWatermark: true,
          musicTrackId: 'asset-music',
          clearMusicTrack: false,
          clearNarrationTrack: true,
        }),
      ),
    );
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Settings saved.'));

    await user.click(screen.getByRole('button', { name: 'Move scene 1 down' }));
    await waitFor(() =>
      expect(httpClientMock.reorderVideoScenes).toHaveBeenCalledWith('video-1', {
        sceneIds: ['scene-2', 'scene-1'],
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Remove scene 2' }));
    await waitFor(() =>
      expect(httpClientMock.deleteVideoScene).toHaveBeenCalledWith('video-1', 'scene-2'),
    );
  });

  it('renders via the job API and shows preview, download and history when ready', async () => {
    const user = userEvent.setup();
    httpClientMock.renderVideo.mockResolvedValue(job({ id: 'job-1', status: 'RUNNING' }));
    httpClientMock.getJob.mockResolvedValue(
      job({ id: 'job-1', status: 'SUCCEEDED', progress: 100, message: 'Render v2 ready' }),
    );
    renderEditor();
    await screen.findByRole('heading', { name: 'Launch Video' });

    await user.selectOptions(screen.getByLabelText('Render quality'), 'DRAFT');
    await user.click(screen.getByRole('button', { name: 'Render video' }));

    await waitFor(() =>
      expect(httpClientMock.renderVideo).toHaveBeenCalledWith('video-1', { quality: 'DRAFT' }),
    );
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Render finished.'), {
      timeout: 4000,
    });
    expect(httpClientMock.getJob).toHaveBeenCalledWith('job-1');
    expect(httpClientMock.getVideo).toHaveBeenCalledWith('video-1');
    const preview = await screen.findByLabelText('Video preview');
    expect(preview).toHaveAttribute('src', '/api/v1/videos/video-1/preview');
    expect(screen.getByRole('link', { name: 'Download MP4' })).toHaveAttribute(
      'href',
      '/api/v1/videos/video-1/download',
    );
    expect(screen.getByText(/Render v2 · 720p · STANDARD/)).toBeInTheDocument();
    expect(screen.getAllByText('SUCCEEDED').length).toBeGreaterThan(0);
  });

  it('surfaces render failure and retries a failed attempt', async () => {
    const user = userEvent.setup();
    httpClientMock.renderVideo.mockResolvedValue(job());
    httpClientMock.getJob.mockResolvedValue(
      job({ status: 'FAILED', error: 'FFMPEG_FAILED: corrupt input' }),
    );
    httpClientMock.getVideo.mockResolvedValue(failedProject);
    renderEditor();
    await screen.findByRole('heading', { name: 'Launch Video' });

    await user.click(screen.getByRole('button', { name: 'Render video' }));
    expect(await screen.findByRole('alert', {}, { timeout: 4000 })).toHaveTextContent(
      /Render failed: FFMPEG_FAILED: corrupt input/,
    );
    expect(screen.getAllByText('FAILED').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/FFMPEG_FAILED: corrupt input/).length).toBeGreaterThan(0);
    const retryButton = await screen.findByRole('button', { name: 'Retry render v1' });

    httpClientMock.retryVideoRender.mockResolvedValue(job({ id: 'job-2', entityId: 'render-2' }));
    httpClientMock.getJob.mockResolvedValue(
      job({ id: 'job-2', status: 'SUCCEEDED', progress: 100 }),
    );
    httpClientMock.getVideo.mockResolvedValue(readyProject);
    await user.click(retryButton);

    await waitFor(() =>
      expect(httpClientMock.retryVideoRender).toHaveBeenCalledWith('video-1', 'render-1'),
    );
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Retry v1 finished.'), {
      timeout: 4000,
    });
    expect(await screen.findByLabelText('Video preview')).toBeInTheDocument();
  });

});

