import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { writeJourneyRun } from '@/lib/journey-draft';
import { VideoJourney } from './video-journey';

const mocks = vi.hoisted(() => ({
  listAutomationRuns: vi.fn(),
  journeyOptions: vi.fn(),
  listSocialAccounts: vi.fn(),
  listSocialPlatforms: vi.fn(),
  listSeries: vi.fn(),
  runAutomationNow: vi.fn(),
}));

vi.mock('@/api/transport', () => ({ httpClient: mocks }));
vi.mock('@/screens/session-context', () => ({
  useSession: () => ({ user: { id: 'user-1' }, loading: false }),
}));
vi.mock('@/store/app-context', () => ({ useApp: () => ({ toast: vi.fn() }) }));

describe('journey run recovery', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
    writeJourneyRun('user-1', {
      seriesId: 'series-1', configId: 'config-1', seriesName: 'Video', destinations: ['YOUTUBE'],
    });
    mocks.journeyOptions.mockRejectedValue(new Error('Unavailable'));
    mocks.listSocialAccounts.mockResolvedValue([]);
    mocks.listSocialPlatforms.mockResolvedValue([]);
    mocks.listSeries.mockResolvedValue([]);
  });

  it('restores the recorded run status from the server', async () => {
    mocks.listAutomationRuns.mockResolvedValue([{
      id: 'run-1', configId: 'config-1', trigger: 'MANUAL',
      outcome: 'RUNNING', stage: 'RENDERING',
    }]);
    render(<MemoryRouter><VideoJourney /></MemoryRouter>);

    expect(await screen.findByText('Your video is being prepared')).toBeInTheDocument();
    expect(mocks.listAutomationRuns).toHaveBeenCalledWith('series-1');
    expect(mocks.runAutomationNow).not.toHaveBeenCalled();
  });

  it('warns before starting again when a run cannot be confirmed', async () => {
    mocks.listAutomationRuns.mockResolvedValue([]);
    render(<MemoryRouter><VideoJourney /></MemoryRouter>);

    expect(await screen.findByText('Run not yet confirmed')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /create another/i }));
    expect(screen.getByText(/additional charges/i)).toBeInTheDocument();
    expect(mocks.runAutomationNow).not.toHaveBeenCalled();
  });

  it('finds a one-time run from server history without tab-local state', async () => {
    sessionStorage.clear();
    mocks.listAutomationRuns.mockResolvedValue([{
      id: 'run-1', seriesId: 'series-1', configId: 'config-1', trigger: 'MANUAL',
      startedAt: '2027-01-01T10:00:00Z', outcome: 'RUNNING', stage: 'RENDERING',
    }]);
    mocks.listSeries.mockResolvedValue([{ id: 'series-1', name: 'Existing video' }]);
    render(<MemoryRouter><VideoJourney /></MemoryRouter>);

    expect(await screen.findByText(/Existing video/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'View status' }));
    expect(screen.getByText('Your video is being prepared')).toBeInTheDocument();
    expect(mocks.runAutomationNow).not.toHaveBeenCalled();
  });
});
