import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { JobDto, MediaAssetDto, MediaVersionDto } from '@/api/contracts';
import { HttpApiError } from '@/api/http-client';
import { HttpMediaScreen } from './http-media';

const httpClientMock = vi.hoisted(() => ({
  listMedia: vi.fn(),
  uploadMedia: vi.fn(),
  generateImage: vi.fn(),
  generateAudio: vi.fn(),
  getJob: vi.fn(),
  listMediaVersions: vi.fn(),
  deleteMedia: vi.fn(),
  regenerateMedia: vi.fn(),
  mediaDownloadUrl: vi.fn(),
}));

vi.mock('@/api/transport', () => ({
  apiMode: 'mock',
  isHttpMode: false,
  httpClient: httpClientMock,
}));

const imageAsset: MediaAssetDto = {
  id: 'asset-1',
  workspaceId: 'ws-a',
  kind: 'IMAGE',
  label: 'Studio poster',
  prompt: 'A cinematic skyline',
  providerId: 'prov-1',
  modelId: 'model-1',
  source: 'AI',
  licensing: 'AI-generated image; provider terms apply',
  attribution: null,
  provenance: 'Generated image; source: AI; provider: prov-1; model: model-1',
  contentType: 'image/png',
  sizeBytes: 4096,
  width: 512,
  height: 512,
  durationSeconds: null,
  costUsd: 0.04,
  costType: 'ESTIMATED',
  currentVersion: 2,
  seriesId: null,
  scriptId: null,
  sceneId: null,
  createdAt: '2026-12-25T10:00:00Z',
  updatedAt: '2026-12-25T10:05:00Z',
};

const uploadAsset: MediaAssetDto = {
  ...imageAsset,
  id: 'asset-2',
  label: 'Uploaded still',
  prompt: '',
  providerId: null,
  modelId: null,
  source: 'UPLOAD',
  licensing: 'CC0-1.0',
  provenance: 'Uploaded file uploaded_still.png; source: user upload; license: CC0-1.0',
  sizeBytes: 2048,
  costUsd: 0,
  currentVersion: 1,
};

const succeededJob: JobDto = {
  id: 'job-1',
  jobType: 'IMAGE_GENERATION',
  status: 'SUCCEEDED',
  progress: 100,
  entityId: 'asset-3',
  message: 'Image generated',
  queue: 'media-generation',
  error: null,
  attempts: 1,
  createdAt: '2026-12-25T10:00:00Z',
  updatedAt: '2026-12-25T10:00:01Z',
};

const versions: MediaVersionDto[] = [
  {
    id: 'ver-2',
    assetId: 'asset-1',
    version: 2,
    objectKey: 'workspaces/ws/media/asset/v2/file.png',
    contentType: 'image/png',
    sizeBytes: 4096,
    checksumSha256: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    provenance: 'Regenerated image; source: AI',
    licensing: 'AI-generated image; provider terms apply',
    attribution: null,
    metadata: { prompt: 'A cinematic skyline' },
    createdAt: '2026-12-25T10:05:00Z',
  },
  {
    id: 'ver-1',
    assetId: 'asset-1',
    version: 1,
    objectKey: 'workspaces/ws/media/asset/v1/file.png',
    contentType: 'image/png',
    sizeBytes: 2048,
    checksumSha256: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    provenance: 'Generated image; source: AI',
    licensing: 'AI-generated image; provider terms apply',
    attribution: null,
    metadata: {},
    createdAt: '2026-12-25T10:00:00Z',
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  httpClientMock.listMedia.mockResolvedValue({
    items: [imageAsset, uploadAsset],
    page: 0,
    size: 100,
    totalElements: 2,
  });
  httpClientMock.mediaDownloadUrl.mockImplementation(
    (id: string) => `/api/v1/media/${id}/download`,
  );
});

describe('HttpMediaScreen', () => {
  it('renders persisted assets with provenance, versions and download links', async () => {
    render(<HttpMediaScreen workspaceId="ws-a" isAdmin />);

    expect(await screen.findByRole('heading', { name: 'Studio poster' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Uploaded still' })).toBeInTheDocument();
    expect(screen.getByText(/Generated image; source: AI/)).toBeInTheDocument();
    expect(screen.getByText(/\$0\.04 estimated/)).toBeInTheDocument();
    expect(screen.getByText('v2')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Studio poster' })).toHaveAttribute(
      'src',
      '/api/v1/media/asset-1/download',
    );
    expect(screen.getByRole('link', { name: 'Download Studio poster' })).toHaveAttribute(
      'href',
      '/api/v1/media/asset-1/download',
    );
    expect(httpClientMock.listMedia).toHaveBeenCalledWith({
      kind: undefined,
      page: 0,
      size: 100,
    });
  });
  it('uploads a validated file with license and label then refreshes the library', async () => {
    const user = userEvent.setup();
    const created: MediaAssetDto = { ...uploadAsset, id: 'asset-3', label: 'E2E poster' };
    httpClientMock.listMedia
      .mockResolvedValueOnce({ items: [], page: 0, size: 100, totalElements: 0 })
      .mockResolvedValueOnce({ items: [created], page: 0, size: 100, totalElements: 1 });
    httpClientMock.uploadMedia.mockResolvedValue(created);
    render(<HttpMediaScreen workspaceId="ws-a" isAdmin />);
    expect(
      await screen.findByText('No media assets yet — upload a file or generate an image.'),
    ).toBeInTheDocument();

    const file = new File(['png-bytes'], 'e2e_poster.png', { type: 'image/png' });
    await user.upload(screen.getByLabelText('Media file'), file);
    await user.type(screen.getByLabelText('Media label'), 'E2E poster');
    await user.type(screen.getByLabelText('License'), 'CC0-1.0');
    await user.type(screen.getByLabelText('Attribution'), 'Local fixture');
    await user.click(screen.getByRole('button', { name: 'Upload media' }));

    await waitFor(() =>
      expect(httpClientMock.uploadMedia).toHaveBeenCalledWith({
        file,
        label: 'E2E poster',
        license: 'CC0-1.0',
        attribution: 'Local fixture',
      }),
    );
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Uploaded “E2E poster”.'));
    expect(await screen.findByRole('heading', { name: 'E2E poster' })).toBeInTheDocument();
  });

  it('generates an image through a persisted job and shows progress', async () => {
    const user = userEvent.setup();
    httpClientMock.generateImage.mockResolvedValue({
      ...succeededJob,
      status: 'RUNNING',
      progress: 25,
      entityId: null,
    });
    httpClientMock.getJob.mockResolvedValue(succeededJob);
    render(<HttpMediaScreen workspaceId="ws-a" isAdmin />);
    await screen.findByRole('heading', { name: 'Studio poster' });

    await user.type(screen.getByLabelText('Image prompt'), 'Neon skyline at dusk');
    await user.type(screen.getByLabelText('Image style'), 'Cinematic');
    await user.click(screen.getByRole('button', { name: 'Generate image' }));

    await waitFor(() =>
      expect(httpClientMock.generateImage).toHaveBeenCalledWith(
        expect.objectContaining({ prompt: 'Neon skyline at dusk', style: 'Cinematic' }),
      ),
    );
    await waitFor(() => expect(httpClientMock.getJob).toHaveBeenCalledWith('job-1'));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Image generated.'));
    expect(screen.getByText('Job IMAGE_GENERATION')).toBeInTheDocument();
    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(httpClientMock.listMedia).toHaveBeenCalledTimes(2);
  });

  it('shows immutable versions and regenerates AI assets as a new version', async () => {
    const user = userEvent.setup();
    httpClientMock.listMediaVersions.mockResolvedValue(versions);
    httpClientMock.regenerateMedia.mockResolvedValue(succeededJob);
    httpClientMock.getJob.mockResolvedValue(succeededJob);
    render(<HttpMediaScreen workspaceId="ws-a" isAdmin />);
    await screen.findByRole('heading', { name: 'Studio poster' });

    await user.click(screen.getByRole('button', { name: 'Versions for Studio poster' }));
    expect(await screen.findByText('Version history')).toBeInTheDocument();
    expect(screen.getAllByText('v1').length).toBeGreaterThan(0);
    expect(screen.getByText(/bbbbbbbbbbbb/)).toBeInTheDocument();
    expect(screen.getByText('Regenerated image; source: AI')).toBeInTheDocument();
    expect(httpClientMock.listMediaVersions).toHaveBeenCalledWith('asset-1');

    await user.click(screen.getByRole('button', { name: 'Regenerate Studio poster' }));
    await waitFor(() =>
      expect(httpClientMock.regenerateMedia).toHaveBeenCalledWith(
        'asset-1',
        expect.objectContaining({ idempotencyKey: expect.any(String) }),
      ),
    );
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Regenerated “Studio poster”.'),
    );
  });

  it('requires confirmation for admin deletion and hides it from members', async () => {
    const user = userEvent.setup();
    httpClientMock.deleteMedia.mockResolvedValue(undefined);
    const { unmount } = render(<HttpMediaScreen workspaceId="ws-a" isAdmin />);
    await screen.findByRole('heading', { name: 'Studio poster' });

    await user.click(screen.getByRole('button', { name: 'Delete Studio poster' }));
    expect(httpClientMock.deleteMedia).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Confirm delete Studio poster' }));
    await waitFor(() => expect(httpClientMock.deleteMedia).toHaveBeenCalledWith('asset-1'));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Deleted “Studio poster”.'),
    );
    unmount();

    render(<HttpMediaScreen workspaceId="ws-a" isAdmin={false} />);
    await screen.findByRole('heading', { name: 'Studio poster' });
    expect(screen.queryByRole('button', { name: /Delete / })).not.toBeInTheDocument();
  });

  it('does not report success for cancelled generation jobs', async () => {
    const user = userEvent.setup();
    httpClientMock.generateImage.mockResolvedValue({
      ...succeededJob,
      status: 'CANCELLED',
      progress: 20,
      error: 'Cancelled by operator',
    });
    render(<HttpMediaScreen workspaceId="ws-a" isAdmin />);
    await screen.findByRole('heading', { name: 'Studio poster' });

    await user.type(screen.getByLabelText('Image prompt'), 'Cancelled image');
    await user.click(screen.getByRole('button', { name: 'Generate image' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Job IMAGE_GENERATION was cancelled',
    );
  });

  it('generates background music with a prompt and duration, and surfaces backend errors', async () => {
    const user = userEvent.setup();
    httpClientMock.generateAudio.mockResolvedValue(succeededJob);
    httpClientMock.getJob.mockResolvedValue(succeededJob);
    render(<HttpMediaScreen workspaceId="ws-a" isAdmin />);
    await screen.findByRole('heading', { name: 'Studio poster' });

    await user.selectOptions(screen.getByLabelText('Audio type'), 'MUSIC');
    expect(screen.getByLabelText('Music prompt')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Music prompt'), 'Upbeat synth');
    await user.clear(screen.getByLabelText('Music duration'));
    await user.type(screen.getByLabelText('Music duration'), '12');
    await user.click(screen.getByRole('button', { name: 'Generate audio' }));

    await waitFor(() =>
      expect(httpClientMock.generateAudio).toHaveBeenCalledWith(
        expect.objectContaining({ kind: 'MUSIC', prompt: 'Upbeat synth', durationSeconds: 12 }),
      ),
    );
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Background music generated.'),
    );

    httpClientMock.generateAudio.mockRejectedValueOnce(
      new HttpApiError({
        status: 402,
        code: 'BUDGET_EXHAUSTED',
        requestId: 'req-9',
        message: 'The workspace monthly spending limit is exhausted.',
      }),
    );
    await user.selectOptions(screen.getByLabelText('Audio type'), 'AUDIO');
    await user.type(screen.getByLabelText('Audio text'), 'Narration line');
    await user.click(screen.getByRole('button', { name: 'Generate audio' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /spending limit is exhausted\..*BUDGET_EXHAUSTED/,
    );
  });
});
