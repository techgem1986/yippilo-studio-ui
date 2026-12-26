import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NicheDto, ProjectDto, SeriesDto } from '@/api/contracts';
import { HttpApiError } from '@/api/http-client';
import { HttpSeriesScreen } from './http-series';

const httpClientMock = vi.hoisted(() => ({
  listSeries: vi.fn(),
  listNiches: vi.fn(),
  listProjects: vi.fn(),
  createSeries: vi.fn(),
  updateSeries: vi.fn(),
  deleteSeries: vi.fn(),
  createNiche: vi.fn(),
}));

vi.mock('@/api/transport', () => ({
  apiMode: 'mock',
  isHttpMode: false,
  httpClient: httpClientMock,
}));

const project: ProjectDto = {
  id: 'proj-1',
  workspaceId: 'ws-a',
  name: 'General',
  createdAt: '2026-12-25T09:00:00Z',
};

const niche: NicheDto = { id: 'niche-1', name: 'AI & Consumer Tech', description: 'Tech' };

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
  narrationVoice: 'Serena · English (warm)',
  automationEnabled: false,
  approvalMode: 'REVIEW_BEFORE_PUBLISH',
  schedule: { frequency: 'WEEKLY', daysOfWeek: [1, 3, 5], timeOfDay: '09:00' },
  budget: { dailyLimit: 5, monthlyLimit: 100, currency: 'USD' },
  createdAt: '2026-12-25T10:00:00Z',
};

function prime(list: SeriesDto[] = [series]) {
  httpClientMock.listSeries.mockResolvedValue(list);
  httpClientMock.listNiches.mockResolvedValue([niche]);
  httpClientMock.listProjects.mockResolvedValue([project]);
  httpClientMock.createNiche.mockResolvedValue({ id: 'niche-2', name: 'Finance', description: null });
  httpClientMock.updateSeries.mockImplementation(async (id: string, patch: Partial<SeriesDto>) => ({
    ...series,
    id,
    ...patch,
  }));
  httpClientMock.deleteSeries.mockResolvedValue(undefined);
}

beforeEach(() => {
  vi.clearAllMocks();
  prime();
});

describe('HttpSeriesScreen', () => {
  it('renders persisted series, niches and projects with loading resolved', async () => {
    render(<HttpSeriesScreen workspaceId="ws-a" isAdmin />);

    expect(await screen.findByRole('heading', { name: 'Tech in 60 Seconds' })).toBeInTheDocument();
    expect(screen.getByText(/AI & Consumer Tech · English · Conversational/)).toBeInTheDocument();
    expect(screen.getAllByText('Review before publish').length).toBeGreaterThan(0);
    expect(screen.getByText(/Weekly · days 1, 3, 5 at 09:00/)).toBeInTheDocument();
    expect(screen.getByText('AI & Consumer Tech')).toBeInTheDocument();
    expect(httpClientMock.listSeries).toHaveBeenCalledTimes(1);
    expect(httpClientMock.listProjects).toHaveBeenCalledWith('ws-a');
  });

  it('creates a series through the API and shows the persisted result', async () => {
    const user = userEvent.setup();
    const created: SeriesDto = { ...series, id: 'series-2', name: 'Daily AI Brief' };
    httpClientMock.listSeries
      .mockResolvedValueOnce([series])
      .mockResolvedValueOnce([series, created]);
    httpClientMock.createSeries.mockResolvedValue(created);
    render(<HttpSeriesScreen workspaceId="ws-a" isAdmin />);
    await screen.findByRole('heading', { name: 'Tech in 60 Seconds' });

    await user.type(screen.getByLabelText('Series name'), 'Daily AI Brief');
    await user.click(screen.getByRole('button', { name: 'Create series' }));

    await waitFor(() =>
      expect(httpClientMock.createSeries).toHaveBeenCalledWith(
        expect.objectContaining({
          projectId: 'proj-1',
          name: 'Daily AI Brief',
          nicheName: 'AI & Consumer Tech',
          language: 'English',
          tone: 'Conversational',
          targetDurationSeconds: 60,
          aspectRatio: '9:16',
          approvalMode: 'REVIEW_BEFORE_PUBLISH',
          schedule: { frequency: 'WEEKLY', daysOfWeek: [1, 3, 5], timeOfDay: '09:00' },
          budget: { dailyLimit: 5, monthlyLimit: 100, currency: 'USD' },
        }),
      ),
    );
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Created series “Daily AI Brief”.'),
    );
    expect(await screen.findByRole('heading', { name: 'Daily AI Brief' })).toBeInTheDocument();
    expect(httpClientMock.listSeries).toHaveBeenCalledTimes(2);
  });

  it('updates automation and approval mode and surfaces backend problems', async () => {
    const user = userEvent.setup();
    render(<HttpSeriesScreen workspaceId="ws-a" isAdmin />);
    await screen.findByRole('heading', { name: 'Tech in 60 Seconds' });

    await user.click(
      screen.getByRole('switch', { name: 'Toggle automation for Tech in 60 Seconds' }),
    );
    await waitFor(() =>
      expect(httpClientMock.updateSeries).toHaveBeenCalledWith('series-1', {
        automationEnabled: true,
      }),
    );
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('automation enabled'),
    );

    httpClientMock.updateSeries.mockRejectedValueOnce(
      new HttpApiError({
        status: 400,
        code: 'INVALID_SERIES',
        requestId: 'req-1',
        message: 'Invalid series payload.',
      }),
    );
    await user.selectOptions(
      screen.getByLabelText('Approval mode for Tech in 60 Seconds'),
      'FULLY_AUTOMATED',
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Invalid series payload\..*INVALID_SERIES/,
    );
  });

  it('edits series details and requires explicit confirmation for admin deletion', async () => {
    const user = userEvent.setup();
    render(<HttpSeriesScreen workspaceId="ws-a" isAdmin />);
    await screen.findByRole('heading', { name: 'Tech in 60 Seconds' });

    await user.click(screen.getByRole('button', { name: 'Edit Tech in 60 Seconds' }));
    const tone = screen.getByLabelText('Edit tone for Tech in 60 Seconds');
    await user.clear(tone);
    await user.type(tone, 'Punchy');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(httpClientMock.updateSeries).toHaveBeenCalledWith('series-1', {
        tone: 'Punchy',
        targetDurationSeconds: 60,
        visualStyle: 'Cinematic',
        approvalMode: 'REVIEW_BEFORE_PUBLISH',
      }),
    );

    expect(httpClientMock.deleteSeries).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Delete Tech in 60 Seconds' }));
    expect(httpClientMock.deleteSeries).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Confirm delete Tech in 60 Seconds' }));
    await waitFor(() => expect(httpClientMock.deleteSeries).toHaveBeenCalledWith('series-1'));
  });

  it('hides deletion for non-admin members and supports empty and error states', async () => {
    httpClientMock.listSeries.mockResolvedValue([]);
    const { unmount } = render(<HttpSeriesScreen workspaceId="ws-a" isAdmin={false} />);
    expect(
      await screen.findByText('No content series yet — create your first series.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Delete / })).not.toBeInTheDocument();
    unmount();

    httpClientMock.listSeries.mockRejectedValueOnce(
      new HttpApiError({ status: 403, code: 'WORKSPACE_ACCESS_DENIED', message: 'Denied.' }),
    );
    render(<HttpSeriesScreen workspaceId="ws-b" isAdmin={false} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/Denied\..*WORKSPACE_ACCESS_DENIED/);
  });
});
