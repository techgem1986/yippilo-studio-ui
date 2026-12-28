import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  PublishingJobDto,
  PublishingJobPageDto,
  SocialAccountDto,
  VideoProjectDto,
} from '@/api/contracts';
import { HttpApiError } from '@/api/http-client';
import { HttpPublishingScreen } from './http-publishing';

const httpClientMock = vi.hoisted(() => ({
  listPublishingJobs: vi.fn(),
  listVideos: vi.fn(),
  listSocialAccounts: vi.fn(),
  createPublishingJob: vi.fn(),
  approvePublishingJob: vi.fn(),
  rejectPublishingJob: vi.fn(),
  cancelPublishingJob: vi.fn(),
  retryPublishingJob: vi.fn(),
  runPublishingJob: vi.fn(),
  reschedulePublishingJob: vi.fn(),
  getPublishingJob: vi.fn(),
}));

vi.mock('@/api/transport', () => ({
  apiMode: 'mock',
  isHttpMode: false,
  httpClient: httpClientMock,
}));

const account: SocialAccountDto = {
  id: 'acct-1',
  workspaceId: 'ws-a',
  platform: 'YOUTUBE',
  externalAccountId: 'UC123',
  accountName: 'Creator Channel',
  accountType: 'Channel',
  authorizationStatus: 'CONNECTED',
  tokenExpiresAt: '2027-01-20T10:00:00Z',
  scopes: ['https://www.googleapis.com/auth/youtube.upload'],
  lastError: null,
  createdAt: '2026-12-26T09:00:00Z',
};

const readyProject: VideoProjectDto = {
  id: 'video-1',
  workspaceId: 'ws-a',
  seriesId: 'series-1',
  scriptId: 'script-1',
  title: 'Launch Video',
  productionStatus: 'READY',
  aspectRatio: '9:16',
  resolution: '720p',
  fps: 24,
  manifestRevision: 2,
  scenes: [],
  renders: [
    {
      id: 'render-1',
      version: 1,
      status: 'SUCCEEDED',
      manifestRevision: 2,
      quality: 'STANDARD',
      aspectRatio: '9:16',
      resolution: '720p',
      fps: 24,
      renderer: 'FFMPEG',
      durationSeconds: 3.5,
      sizeBytes: 200_000,
      sizeMb: 0.2,
      format: 'mp4',
      jobId: 'job-1',
      retriedFromRenderId: null,
      outputAvailable: true,
      thumbnailAvailable: true,
      failedReason: null,
      startedAt: null,
      finishedAt: null,
      createdAt: '2026-12-26T10:00:00Z',
    },
  ],
  musicTrackId: null,
  narrationTrackId: null,
  subtitleStyle: 'CAPTION_BLOCK',
  brandWatermark: false,
  createdAt: '2026-12-26T09:00:00Z',
  updatedAt: '2026-12-26T10:00:00Z',
};

const unrenderedProject: VideoProjectDto = {
  ...readyProject,
  id: 'video-2',
  title: 'Draft Video',
  productionStatus: 'DRAFT',
  renders: [],
};

const approvalJob: PublishingJobDto = {
  id: 'job-a',
  workspaceId: 'ws-a',
  videoProjectId: 'video-1',
  socialAccountId: 'acct-1',
  platform: 'YOUTUBE',
  scheduledAt: '2026-12-27T09:00:00Z',
  status: 'APPROVAL_REQUIRED',
  approvalStatus: 'PENDING',
  externalPostId: null,
  retryCount: 0,
  lastError: null,
  caption: 'Watch the launch #demo',
  title: 'Launch Trailer',
  privacy: 'PRIVATE',
  publishedAt: null,
  createdAt: '2026-12-26T11:00:00Z',
  updatedAt: '2026-12-26T11:00:00Z',
};

const scheduledJob: PublishingJobDto = {
  ...approvalJob,
  id: 'job-b',
  status: 'SCHEDULED',
  approvalStatus: 'APPROVED',
};

const failedJob: PublishingJobDto = {
  ...approvalJob,
  id: 'job-c',
  status: 'FAILED',
  retryCount: 1,
  lastError: 'MEDIA_NOT_PUBLICLY_REACHABLE: media URL returned HTTP 404',
  externalPostId: null,
};

const publishedJob: PublishingJobDto = {
  ...approvalJob,
  id: 'job-d',
  status: 'PUBLISHED',
  approvalStatus: 'APPROVED',
  externalPostId: 'yt-video-1',
  publishedAt: '2026-12-26T12:00:00Z',
};

function page(items: PublishingJobDto[]): PublishingJobPageDto {
  return { items, page: 0, size: 100, totalElements: items.length };
}

beforeEach(() => {
  vi.clearAllMocks();
  httpClientMock.listPublishingJobs.mockResolvedValue(
    page([approvalJob, scheduledJob, failedJob, publishedJob]),
  );
  httpClientMock.listVideos.mockResolvedValue([readyProject, unrenderedProject]);
  httpClientMock.listSocialAccounts.mockResolvedValue([account]);
});

function renderScreen() {
  return render(
    <MemoryRouter>
      <HttpPublishingScreen workspaceId="ws-a" />
    </MemoryRouter>,
  );
}

describe('HttpPublishingScreen', () => {
  it('lists jobs with status, approval state and external post id', async () => {
    renderScreen();
    expect(await screen.findByText('yt-video-1')).toBeInTheDocument();
    expect(screen.getByText('APPROVAL_REQUIRED')).toBeInTheDocument();
    expect(screen.getAllByText('SCHEDULED').length).toBeGreaterThan(0);
    expect(screen.getByText('FAILED')).toBeInTheDocument();
    expect(screen.getByText('PUBLISHED')).toBeInTheDocument();
    expect(screen.getAllByText('PENDING').length).toBeGreaterThan(0);
    expect(
      screen.getByText(/MEDIA_NOT_PUBLICLY_REACHABLE: media URL returned HTTP 404/),
    ).toBeInTheDocument();
    // Only the rendered project can be chosen for publishing; the draft one is excluded.
    expect(screen.getByRole('option', { name: 'Launch Video' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Draft Video' })).not.toBeInTheDocument();
  });

  it('schedules a publishing job with an idempotency key and reloads the queue', async () => {
    const user = userEvent.setup();
    httpClientMock.createPublishingJob.mockResolvedValue(approvalJob);
    renderScreen();
    await screen.findByText('yt-video-1');

    await user.type(screen.getByLabelText('Title'), 'Launch Trailer');
    await user.type(screen.getByLabelText('Caption'), 'Watch the launch #demo');
    await user.click(screen.getByRole('button', { name: 'Schedule publish' }));

    await waitFor(() => expect(httpClientMock.createPublishingJob).toHaveBeenCalledTimes(1));
    const payload = httpClientMock.createPublishingJob.mock.calls[0][0];
    expect(payload).toMatchObject({
      videoProjectId: 'video-1',
      socialAccountId: 'acct-1',
      title: 'Launch Trailer',
      caption: 'Watch the launch #demo',
      privacy: 'PRIVATE',
      requireApproval: true,
    });
    expect(payload.idempotencyKey).toMatch(/^ui-publish-/);
    expect(new Date(payload.scheduledAt).toString()).not.toBe('Invalid Date');
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        'Publishing job queued and waiting for approval.',
      ),
    );
    expect(httpClientMock.listPublishingJobs.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it('approves, rejects and retries through the persisted lifecycle', async () => {
    const user = userEvent.setup();
    httpClientMock.approvePublishingJob.mockResolvedValue(scheduledJob);
    httpClientMock.rejectPublishingJob.mockResolvedValue({
      ...approvalJob,
      status: 'CANCELLED',
      approvalStatus: 'REJECTED',
    });
    httpClientMock.retryPublishingJob.mockResolvedValue({ ...failedJob, status: 'SCHEDULED' });
    renderScreen();
    await screen.findByText('yt-video-1');

    await user.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(httpClientMock.approvePublishingJob).toHaveBeenCalledWith('job-a'));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Job approved and scheduled.'),
    );

    await user.click(screen.getByRole('button', { name: 'Reject' }));
    await waitFor(() => expect(httpClientMock.rejectPublishingJob).toHaveBeenCalledWith('job-a'));

    await user.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(httpClientMock.retryPublishingJob).toHaveBeenCalledWith('job-c'));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Job re-armed (attempt 2).'),
    );
  });
});

describe('HttpPublishingScreen actions', () => {
  it('runs a scheduled job, requires confirmation to cancel and shows attempts', async () => {
    const user = userEvent.setup();
    httpClientMock.runPublishingJob.mockResolvedValue(publishedJob);
    httpClientMock.cancelPublishingJob.mockResolvedValue({
      ...scheduledJob,
      status: 'CANCELLED',
    });
    httpClientMock.getPublishingJob.mockResolvedValue({
      job: publishedJob,
      attempts: [
        {
          id: 'attempt-1',
          attemptNumber: 1,
          status: 'FAILED',
          externalPostId: null,
          detail: 'YouTube upload initiation returned HTTP 503',
          startedAt: '2026-12-26T11:30:00Z',
          finishedAt: '2026-12-26T11:31:00Z',
        },
        {
          id: 'attempt-2',
          attemptNumber: 2,
          status: 'SUCCEEDED',
          externalPostId: 'yt-video-1',
          detail: 'Uploaded to YouTube as yt-video-1',
          startedAt: '2026-12-26T11:40:00Z',
          finishedAt: '2026-12-26T11:41:00Z',
        },
      ],
    });
    renderScreen();
    await screen.findByText('yt-video-1');

    await user.click(screen.getByRole('button', { name: 'Publish now' }));
    await waitFor(() => expect(httpClientMock.runPublishingJob).toHaveBeenCalledWith('job-b'));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Published as yt-video-1.'),
    );

    const scheduledRow = screen.getByText('SCHEDULED').closest('tr') as HTMLElement;
    await user.click(within(scheduledRow).getByRole('button', { name: 'Cancel' }));
    expect(httpClientMock.cancelPublishingJob).not.toHaveBeenCalled();
    await user.click(within(scheduledRow).getByRole('button', { name: 'Confirm cancel' }));
    await waitFor(() => expect(httpClientMock.cancelPublishingJob).toHaveBeenCalledWith('job-b'));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Job cancelled.'),
    );

    await user.click(screen.getAllByRole('button', { name: 'Attempts' })[0]);
    await waitFor(() => expect(httpClientMock.getPublishingJob).toHaveBeenCalledWith('job-a'));
    expect(await screen.findByText('Uploaded to YouTube as yt-video-1')).toBeInTheDocument();
    expect(
      screen.getByText('YouTube upload initiation returned HTTP 503'),
    ).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
  });

  it('reschedules a scheduled job with the chosen local time', async () => {
    const user = userEvent.setup();
    httpClientMock.reschedulePublishingJob.mockResolvedValue({
      ...scheduledJob,
      scheduledAt: '2027-01-02T10:15:00.000Z',
    });
    renderScreen();
    const scheduledRow = (await screen.findByText('SCHEDULED')).closest('tr') as HTMLElement;
    await user.click(within(scheduledRow).getByRole('button', { name: 'Reschedule' }));
    const input = within(scheduledRow).getByLabelText('New scheduled time');
    await user.clear(input);
    await user.type(input, '2027-01-02T11:15');
    await user.click(within(scheduledRow).getByRole('button', { name: 'Confirm reschedule' }));

    await waitFor(() =>
      expect(httpClientMock.reschedulePublishingJob).toHaveBeenCalledWith('job-b', {
        scheduledAt: expect.any(String),
      }),
    );
    const payload = httpClientMock.reschedulePublishingJob.mock.calls[0][1];
    expect(new Date(payload.scheduledAt).getFullYear()).toBe(2027);
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Job rescheduled.'),
    );
  });

  it('shows the empty state and surfaces backend errors', async () => {
    httpClientMock.listPublishingJobs.mockResolvedValueOnce(page([]));
    const { unmount } = renderScreen();
    expect(
      await screen.findByText('No publishing jobs yet — schedule a rendered video above.'),
    ).toBeInTheDocument();
    unmount();

    httpClientMock.listPublishingJobs.mockRejectedValueOnce(
      new HttpApiError({ status: 403, code: 'WORKSPACE_ACCESS_DENIED', message: 'Denied.' }),
    );
    renderScreen();
    expect(await screen.findByRole('alert')).toHaveTextContent(/Denied\..*WORKSPACE_ACCESS_DENIED/);
  });
});


