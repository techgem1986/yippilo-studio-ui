import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { VideoLibraryScreen } from './video-library';

const mocks = vi.hoisted(() => ({
  videoLibrary: vi.fn(),
  listAutomationRuns: vi.fn(),
  listSeries: vi.fn(),
  listAutomationConfigs: vi.fn(),
  reconcilePublishingJob: vi.fn(),
  retryAutomationRun: vi.fn(),
}));
vi.mock('@/api/transport', () => ({ httpClient: mocks }));

describe('failed generation in the video library', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.videoLibrary.mockResolvedValue([]);
    mocks.listSeries.mockResolvedValue([{ id: 'series-1', name: 'My video' }]);
    mocks.listAutomationConfigs.mockResolvedValue([{ id: 'config-1', destinations: ['YOUTUBE'] }]);
    mocks.listAutomationRuns.mockResolvedValue([{
      id: 'run-1', seriesId: 'series-1', configId: 'config-1', outcome: 'FAILED',
      stage: 'SCRIPT_GENERATION', note: 'Provider unavailable', startedAt: '2027-01-01T10:00:00Z',
    }]);
  });

  it('shows a failure before a video project exists and honors platform filters', async () => {
    render(<VideoLibraryScreen />);
    expect(await screen.findByText('My video')).toBeInTheDocument();
    expect(screen.getByText(/Workflow failed · script generation/)).toBeInTheDocument();
    expect(screen.getByText('Provider unavailable')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('combobox', { name: 'Filter by platform' }), { target: { value: 'INSTAGRAM' } });
    expect(await screen.findByText('No videos yet')).toBeInTheDocument();
  });

  it('attaches the failure to its existing project without duplicating it', async () => {
    mocks.listAutomationRuns.mockResolvedValue([{
      id: 'run-1', seriesId: 'series-1', configId: 'config-1', outcome: 'FAILED',
      stage: 'MEDIA_GENERATION', producedVideoId: 'video-1', startedAt: '2027-01-01T10:00:00Z',
    }]);
    mocks.videoLibrary.mockResolvedValue([{
      videoId: 'video-1', title: 'My video', productionStatus: 'GENERATING',
      createdAt: '2027-01-01T10:00:00Z', aspectRatio: '9:16', publishTargets: [],
    }]);
    render(<VideoLibraryScreen />);
    expect(await screen.findByText(/Workflow failed · media generation/)).toBeInTheDocument();
    expect(screen.getAllByText('My video')).toHaveLength(1);
  });

  it('keeps videos visible when generation history is unavailable', async () => {
    mocks.listAutomationRuns.mockRejectedValue(new Error('Unavailable'));
    mocks.videoLibrary.mockResolvedValue([{
      videoId: 'video-1', title: 'My video', productionStatus: 'READY',
      createdAt: '2027-01-01T10:00:00Z', aspectRatio: '9:16', publishTargets: [],
    }]);
    render(<VideoLibraryScreen />);
    expect(await screen.findByText('My video')).toBeInTheDocument();
    expect(screen.getByText('Could not load automation run status. Refresh to try again.')).toBeInTheDocument();
  });

  it('shows a running one-time video before a project exists', async () => {
    mocks.listSeries.mockResolvedValue([{ id: 'series-1', name: 'My video', mode: 'ONE_TIME' }]);
    mocks.listAutomationRuns.mockResolvedValue([{
      id: 'run-1', seriesId: 'series-1', configId: 'config-1', outcome: 'RUNNING',
      trigger: 'MANUAL', stage: 'SCRIPT_GENERATION', startedAt: '2027-01-01T10:00:00Z',
    }]);
    render(<VideoLibraryScreen />);
    expect(await screen.findByText(/Workflow running · script generation/)).toBeInTheDocument();
    fireEvent.change(screen.getByRole('combobox', { name: 'Filter by status' }), { target: { value: 'GENERATING' } });
    expect(await screen.findByText('My video')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('combobox', { name: 'Filter by status' }), { target: { value: 'FAILED' } });
    expect(await screen.findByText('No videos yet')).toBeInTheDocument();
  });

  it('shows completed one-time run status on its video card', async () => {
    mocks.listSeries.mockResolvedValue([{ id: 'series-1', name: 'My video', mode: 'ONE_TIME' }]);
    mocks.listAutomationRuns.mockResolvedValue([{
      id: 'run-1', seriesId: 'series-1', configId: 'config-1', outcome: 'SUCCEEDED',
      trigger: 'MANUAL', stage: 'COMPLETED', producedVideoId: 'video-1',
      startedAt: '2027-01-01T10:00:00Z',
    }]);
    mocks.videoLibrary.mockResolvedValue([{
      videoId: 'video-1', title: 'My video', productionStatus: 'READY',
      createdAt: '2027-01-01T10:00:00Z', aspectRatio: '9:16', publishTargets: [],
    }]);
    render(<VideoLibraryScreen />);
    expect(await screen.findByText(/Workflow succeeded · completed/)).toBeInTheDocument();
    expect(screen.getAllByText('My video')).toHaveLength(1);
  });

  it('requires an explicit account check before recording an uncertain upload', async () => {
    mocks.listAutomationRuns.mockResolvedValue([]);
    mocks.reconcilePublishingJob.mockResolvedValue({});
    mocks.videoLibrary.mockResolvedValue([{
      videoId: 'video-1', title: 'My video', productionStatus: 'READY',
      createdAt: '2027-01-01T10:00:00Z', aspectRatio: '9:16',
      publishTargets: [{ jobId: 'job-1', platform: 'YOUTUBE', status: 'FAILED', canRetry: true }],
    }]);
    render(<VideoLibraryScreen />);
    fireEvent.click(await screen.findByRole('button', { name: 'Review outcome' }));
    fireEvent.change(screen.getByLabelText('Was the video published?'), { target: { value: 'no' } });
    fireEvent.change(screen.getByLabelText('What did you check?'), { target: { value: 'Channel uploads' } });
    expect(screen.getByRole('button', { name: 'Record outcome' })).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: 'I checked the social account directly.' }));
    fireEvent.click(screen.getByRole('button', { name: 'Record outcome' }));
    expect(await screen.findByText(/outcome was recorded/)).toBeInTheDocument();
    expect(mocks.reconcilePublishingJob).toHaveBeenCalledWith('job-1', false, null, 'Channel uploads');
  });

  it('queues an admission failure retry from the library', async () => {
    mocks.retryAutomationRun.mockResolvedValue({});
    mocks.listAutomationRuns.mockResolvedValue([{
      id: 'run-1', seriesId: 'series-1', configId: 'config-1', outcome: 'FAILED',
      stage: 'TOPIC_GENERATION', note: 'AUTOMATION_BUDGET_EXHAUSTED: Daily budget exhausted',
      startedAt: '2027-01-01T10:00:00Z',
    }]);
    render(<VideoLibraryScreen />);
    fireEvent.click(await screen.findByRole('button', { name: 'Retry generation' }));
    expect(await screen.findByText('Video generation has been queued.')).toBeInTheDocument();
    expect(mocks.retryAutomationRun).toHaveBeenCalledWith('run-1');
  });
});
