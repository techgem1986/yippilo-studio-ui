import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  AutomationConfigDto,
  AutomationRunDto,
  NotificationDto,
  SeriesDto,
} from '@/api/contracts';
import { HttpApiError } from '@/api/http-client';
import { HttpAutomationScreen } from './http-automation';

const httpClientMock = vi.hoisted(() => ({
  listAutomationConfigs: vi.fn(),
  listSeries: vi.fn(),
  listAutomationRuns: vi.fn(),
  listNotifications: vi.fn(),
  createAutomationConfig: vi.fn(),
  updateAutomationConfig: vi.fn(),
  deleteAutomationConfig: vi.fn(),
  pauseAutomation: vi.fn(),
  resumeAutomation: vi.fn(),
  runAutomationNow: vi.fn(),
  markAllNotificationsRead: vi.fn(),
}));

vi.mock('@/api/transport', () => ({
  apiMode: 'mock',
  isHttpMode: false,
  httpClient: httpClientMock,
}));

const series: SeriesDto = {
  id: 'series-1',
  workspaceId: 'ws-a',
  projectId: 'project-1',
  name: 'Automation Series',
  nicheName: 'AI & Consumer Tech',
  language: 'English',
  tone: 'Conversational',
  audience: 'Professionals',
  targetDurationSeconds: 60,
  aspectRatio: '9:16',
  visualStyle: 'Cinematic',
  narrationVoice: 'Serena',
  approvalMode: 'REVIEW_BEFORE_PUBLISH',
  automationEnabled: false,
  schedule: { frequency: 'WEEKLY', daysOfWeek: [1, 3, 5], timeOfDay: '09:00' },
  budget: { dailyLimit: 5, monthlyLimit: 100, currency: 'USD' },
  createdAt: '2026-12-27T09:00:00Z',
  updatedAt: '2026-12-27T09:00:00Z',
} as SeriesDto;

const config: AutomationConfigDto = {
  id: 'auto-1',
  workspaceId: 'ws-a',
  seriesId: 'series-1',
  enabled: true,
  paused: false,
  frequency: 'WEEKLY',
  timeOfDay: '09:00',
  daysOfWeek: [1, 3, 5],
  timezone: 'Europe/Berlin',
  destinations: ['YOUTUBE'],
  autoPublish: true,
  scriptApproval: 'MANUAL',
  videoApproval: 'MANUAL',
  publishingApproval: 'MANUAL',
  budget: { monthlyLimit: 25 },
  nextRunAt: '2026-12-28T08:00:00Z',
  lastRunAt: null,
  pauseReason: null,
  createdAt: '2026-12-27T09:00:00Z',
  updatedAt: '2026-12-27T09:00:00Z',
};

const run: AutomationRunDto = {
  id: 'run-1',
  configId: 'auto-1',
  seriesId: 'series-1',
  scheduledFor: '2026-12-27T08:00:00Z',
  startedAt: '2026-12-27T08:00:01Z',
  trigger: 'SCHEDULE',
  outcome: 'SUCCEEDED',
  stage: 'SCRIPT_APPROVAL',
  producedScriptId: 'script-9',
  producedVideoId: null,
  note: 'Awaiting manual script approval before the video project is created (FR-AUTO-007).',
  finishedAt: '2026-12-27T08:00:02Z',
};

const notification: NotificationDto = {
  id: 'notif-1',
  level: 'WARNING',
  title: 'Automation paused: AUTOMATION_BUDGET_EXHAUSTED',
  body: 'Monthly AI budget is exhausted (0.05 of 0.01).',
  read: false,
  createdAt: '2026-12-27T08:05:00Z',
};

beforeEach(() => {
  vi.clearAllMocks();
  httpClientMock.listAutomationConfigs.mockResolvedValue([config]);
  httpClientMock.listSeries.mockResolvedValue([series]);
  httpClientMock.listAutomationRuns.mockResolvedValue([run]);
  httpClientMock.listNotifications.mockResolvedValue([notification]);
});

function renderScreen(isAdmin = true) {
  return render(
    <MemoryRouter>
      <HttpAutomationScreen workspaceId="ws-a" isAdmin={isAdmin} />
    </MemoryRouter>,
  );
}

describe('HttpAutomationScreen', () => {
  it('lists configured automations with schedule, run history and notifications', async () => {
    renderScreen();
    expect(await screen.findByText('Weekly Mon, Wed, Fri 09:00 (Europe/Berlin)')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getByText('SCRIPT_APPROVAL')).toBeInTheDocument();
    expect(screen.getByText(/Awaiting manual script approval/)).toBeInTheDocument();
    expect(screen.getByText(/Automation paused: AUTOMATION_BUDGET_EXHAUSTED/)).toBeInTheDocument();
    expect(screen.getByText('unread')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mark all notifications read' })).toBeInTheDocument();
  });

  it('creates an automation for a series without an existing configuration', async () => {
    const user = userEvent.setup();
    const newSeries = { ...series, id: 'series-2', name: 'Fresh Series' };
    httpClientMock.listSeries.mockResolvedValue([series, newSeries]);
    httpClientMock.listAutomationConfigs
      .mockResolvedValueOnce([config])
      .mockResolvedValue([config, { ...config, id: 'auto-2', seriesId: 'series-2' }]);
    httpClientMock.createAutomationConfig.mockResolvedValue({
      ...config,
      id: 'auto-2',
      seriesId: 'series-2',
    });
    renderScreen();

    await screen.findByText('Weekly Mon, Wed, Fri 09:00 (Europe/Berlin)');
    await user.selectOptions(screen.getByLabelText('Series'), 'series-2');
    await user.selectOptions(screen.getByLabelText('Frequency'), 'DAILY');
    await user.clear(screen.getByLabelText('Time of day'));
    await user.type(screen.getByLabelText('Time of day'), '07:15');
    await user.clear(screen.getByLabelText('Timezone'));
    await user.type(screen.getByLabelText('Timezone'), 'UTC');
    await user.type(screen.getByLabelText('Monthly budget'), '40');
    await user.click(screen.getByRole('button', { name: 'Create automation' }));

    await waitFor(() => expect(httpClientMock.createAutomationConfig).toHaveBeenCalledTimes(1));
    expect(httpClientMock.createAutomationConfig).toHaveBeenCalledWith(
      expect.objectContaining({
        seriesId: 'series-2',
        frequency: 'DAILY',
        timeOfDay: '07:15',
        timezone: 'UTC',
        destinations: ['YOUTUBE'],
        scriptApproval: 'MANUAL',
        budget: { monthlyLimit: 40 },
      }),
    );
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Automation created.'),
    );
  });

  it('runs now, pauses, resumes and deletes through the persisted lifecycle', async () => {
    const user = userEvent.setup();
    httpClientMock.runAutomationNow.mockResolvedValue(run);
    const pausedConfig = {
      ...config,
      paused: true,
      pauseReason: 'Paused from the automation screen.',
    };
    httpClientMock.listAutomationConfigs
      .mockResolvedValueOnce([config])
      .mockResolvedValueOnce([config])
      .mockResolvedValue([pausedConfig]);
    httpClientMock.pauseAutomation.mockResolvedValue(pausedConfig);
    httpClientMock.resumeAutomation.mockResolvedValue(config);
    httpClientMock.deleteAutomationConfig.mockResolvedValue(undefined);
    renderScreen();

    await screen.findByText('Weekly Mon, Wed, Fri 09:00 (Europe/Berlin)');
    await user.click(screen.getByRole('button', { name: 'Run now' }));
    await waitFor(() => expect(httpClientMock.runAutomationNow).toHaveBeenCalledWith('auto-1'));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        'Run finished: SUCCEEDED at SCRIPT_APPROVAL.',
      ),
    );

    await user.click(screen.getByRole('button', { name: 'Pause' }));
    await waitFor(() =>
      expect(httpClientMock.pauseAutomation).toHaveBeenCalledWith(
        'auto-1',
        'Paused from the automation screen.',
      ),
    );
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Automation paused.'));

    // While paused the run-now control is disabled and resume is offered instead.
    await waitFor(() => expect(screen.getByRole('button', { name: 'Run now' })).toBeDisabled());
    await user.click(screen.getByRole('button', { name: 'Resume' }));
    await waitFor(() => expect(httpClientMock.resumeAutomation).toHaveBeenCalledWith('auto-1'));

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(httpClientMock.deleteAutomationConfig).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Confirm delete' }));
    await waitFor(() =>
      expect(httpClientMock.deleteAutomationConfig).toHaveBeenCalledWith('auto-1'),
    );
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Automation deleted.'));
  });

  it('hides deletion from members, marks notifications read and surfaces backend errors', async () => {
    const user = userEvent.setup();
    httpClientMock.markAllNotificationsRead.mockResolvedValue(undefined);
    const { unmount } = renderScreen(false);
    await screen.findByText('Weekly Mon, Wed, Fri 09:00 (Europe/Berlin)');
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Mark all notifications read' }));
    await waitFor(() => expect(httpClientMock.markAllNotificationsRead).toHaveBeenCalled());
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('All notifications marked read.'),
    );
    unmount();

    httpClientMock.listAutomationConfigs.mockRejectedValueOnce(
      new HttpApiError({ status: 403, code: 'WORKSPACE_ACCESS_DENIED', message: 'Denied.' }),
    );
    renderScreen();
    expect(await screen.findByRole('alert')).toHaveTextContent(/Denied\..*WORKSPACE_ACCESS_DENIED/);
  });

  it('shows the empty state when no automation exists yet', async () => {
    httpClientMock.listAutomationConfigs.mockResolvedValue([]);
    httpClientMock.listAutomationRuns.mockResolvedValue([]);
    httpClientMock.listNotifications.mockResolvedValue([]);
    renderScreen();
    expect(
      await screen.findByText('No automation configured yet — create one for a content series above.'),
    ).toBeInTheDocument();
    expect(screen.getByText('No automation runs yet.')).toBeInTheDocument();
    expect(screen.getByText('No notifications.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create automation' })).toBeEnabled();
  });
});
