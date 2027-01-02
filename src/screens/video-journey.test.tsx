import { act, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, Link, Route, RouterProvider, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LOCAL_JOURNEY_OPTIONS } from '@/data/journey-catalog';
import { Sidebar } from '@/components/layout/sidebar';
import { EMPTY_JOURNEY_STATE, writeJourneyDraft, writeJourneyRun } from '@/lib/journey-draft';
import { VideoJourney } from './video-journey';

const mocks = vi.hoisted(() => ({
  listAutomationRuns: vi.fn(),
  journeyOptions: vi.fn(),
  listSocialAccounts: vi.fn(),
  listSocialPlatforms: vi.fn(),
  listSeries: vi.fn(),
  runAutomationNow: vi.fn(),
  createSeries: vi.fn(),
  createAutomationConfig: vi.fn(),
}));

vi.mock('@/api/transport', () => ({ httpClient: mocks }));
vi.mock('@/screens/session-context', () => ({
  useSession: () => ({ user: { id: 'user-1' }, loading: false }),
}));
vi.mock('@/store/app-context', () => ({ useApp: () => ({ toast: vi.fn() }) }));

function renderJourney(initialEntries = ['/journey'], withSidebar = false) {
  const router = createMemoryRouter([{
    path: '*',
    element: <Routes>
      <Route path="/journey" element={<>{withSidebar ? <Sidebar /> : <><Link to="/videos">Library</Link><Link to="/journey">Create Video</Link></>}<VideoJourney /></>} />
      <Route path="/videos" element={<div>Library page</div>} />
      <Route path="/sign-out" element={<div>Sign out page</div>} />
    </Routes>,
  }], { initialEntries });
  render(<RouterProvider router={router} />);
  return router;
}

describe('fresh video journey', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
    mocks.journeyOptions.mockRejectedValue(new Error('Unavailable'));
    mocks.listSocialAccounts.mockResolvedValue([]);
    mocks.listSocialPlatforms.mockResolvedValue([]);
    mocks.listSeries.mockResolvedValue([]);
    mocks.listAutomationRuns.mockResolvedValue([]);
  });

  it('starts on step one instead of restoring an old draft or run', () => {
    writeJourneyDraft('user-1', { step: 5, state: { ...EMPTY_JOURNEY_STATE, nicheId: 'history' } });
    writeJourneyRun('user-1', {
      seriesId: 'series-1', configId: 'config-1', seriesName: 'Video', destinations: ['YOUTUBE'],
    });
    renderJourney();

    expect(screen.getByText('Choose your niche')).toBeInTheDocument();
    expect(screen.queryByText('Run not yet confirmed')).not.toBeInTheDocument();
    expect(mocks.runAutomationNow).not.toHaveBeenCalled();
  });

  it('confirms navigation, retains choices on cancel and starts fresh on the same route', async () => {
    renderJourney();
    const niche = screen.getAllByRole('radio')[0];
    fireEvent.click(niche);
    fireEvent.click(screen.getByRole('link', { name: 'Create Video' }));
    expect(screen.getByText('Your selections will be lost.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(niche).toBeChecked();
    fireEvent.click(screen.getByRole('link', { name: 'Create Video' }));
    fireEvent.click(screen.getByRole('button', { name: 'Leave' }));
    expect(await screen.findByText('Choose your niche')).toBeInTheDocument();
    expect(screen.getAllByRole('radio')[0]).not.toBeChecked();
  });

  it('blocks browser back and warns on unload after a choice', async () => {
    const router = renderJourney(['/videos', '/journey']);
    fireEvent.click(screen.getAllByRole('radio')[0]);
    const unload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(true);
    await act(async () => { await router.navigate(-1); });
    expect(screen.getByText('Your selections will be lost.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Leave' }));
    expect(await screen.findByText('Library page')).toBeInTheDocument();
  });

  it('confirms before signing out with unfinished choices', async () => {
    renderJourney(['/journey'], true);
    fireEvent.click(screen.getAllByRole('radio')[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(screen.getByText('Your selections will be lost.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(screen.getAllByRole('radio')[0]).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    fireEvent.click(screen.getByRole('button', { name: 'Leave' }));
    expect(await screen.findByText('Sign out page')).toBeInTheDocument();
  });

  it('warns that a submitted request can continue when leaving', async () => {
    mocks.journeyOptions.mockResolvedValue({
      ...LOCAL_JOURNEY_OPTIONS,
      musicPresets: LOCAL_JOURNEY_OPTIONS.musicTracks,
      visualEffects: LOCAL_JOURNEY_OPTIONS.effects,
    });
    mocks.listSocialAccounts.mockResolvedValue([{
      id: 'account-1', platform: 'YOUTUBE', accountName: 'Channel', authorizationStatus: 'CONNECTED',
    }]);
    mocks.createSeries.mockResolvedValue({ id: 'series-1', name: 'My video' });
    mocks.createAutomationConfig.mockResolvedValue({ id: 'config-1' });
    mocks.runAutomationNow.mockImplementation(() => new Promise(() => {}));
    renderJourney();
    fireEvent.click(screen.getAllByRole('radio')[0]);
    for (let step = 1; step < 7; step += 1) {
      fireEvent.click(screen.getByRole('button', { name: /next/i }));
    }
    fireEvent.click(await screen.findByRole('switch', { name: /Publish to YouTube Channel/i }));
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    fireEvent.click(screen.getByRole('radio', { name: /Publish now/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Generate & publish' }));
    expect(await screen.findByText('Run not yet confirmed')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Library' }));
    expect(screen.getByText('Your request may continue in the background.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Leave' }));
    expect(await screen.findByText('Library page')).toBeInTheDocument();
    expect(mocks.runAutomationNow).toHaveBeenCalledTimes(1);
  });

  it('does not show recent run history on the creation screen', () => {
    mocks.listAutomationRuns.mockResolvedValue([{
      id: 'run-1', seriesId: 'series-1', configId: 'config-1', trigger: 'MANUAL',
      startedAt: '2027-01-01T10:00:00Z', outcome: 'RUNNING', stage: 'RENDERING',
    }]);
    mocks.listSeries.mockResolvedValue([{ id: 'series-1', name: 'Existing video' }]);
    renderJourney();

    expect(screen.queryByText(/Existing video/)).not.toBeInTheDocument();
    expect(mocks.listAutomationRuns).not.toHaveBeenCalled();
    expect(mocks.runAutomationNow).not.toHaveBeenCalled();
  });
});
