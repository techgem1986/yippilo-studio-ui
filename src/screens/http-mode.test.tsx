import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserDto, WorkspaceDto } from '@/api/contracts';
import api from '@/api/client';
import { AppProvider } from '@/store/app-store';
import { HttpModeScreen } from './http-mode';

const httpClientMock = vi.hoisted(() => ({
  session: vi.fn(),
  systemInfo: vi.fn(),
  listWorkspaces: vi.fn(),
  getWorkspace: vi.fn(),
  listMembers: vi.fn(),
  listProjects: vi.fn(),
  updateWorkspace: vi.fn(),
  createWorkspace: vi.fn(),
  updateProfile: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
}));

vi.mock('@/api/transport', () => ({
  apiMode: 'mock',
  isHttpMode: false,
  httpClient: httpClientMock,
}));

const workspaceA: WorkspaceDto = {
  id: 'ws-a',
  name: 'Local Workspace',
  workspaceType: 'LOCAL',
  ownerId: 'user-1',
  timezone: 'UTC',
  currency: 'USD',
  role: 'ADMIN',
  createdAt: '2026-12-25T10:00:00Z',
};

const workspaceB: WorkspaceDto = {
  id: 'ws-b',
  name: 'Team Workspace',
  workspaceType: 'TEAM',
  ownerId: 'user-1',
  timezone: 'Europe/Paris',
  currency: 'EUR',
  role: 'ADMIN',
  createdAt: '2026-12-25T10:05:00Z',
};

const createdWorkspace: WorkspaceDto = {
  id: 'ws-c',
  name: 'Studio Team',
  workspaceType: 'LOCAL',
  ownerId: 'user-1',
  timezone: 'UTC',
  currency: 'USD',
  role: 'ADMIN',
  createdAt: '2026-12-25T10:10:00Z',
};

const adminUser: UserDto = {
  id: 'user-1',
  email: 'admin@yippilo.local',
  displayName: 'Local Administrator',
  role: 'ADMIN',
  status: 'ACTIVE',
  emailVerified: true,
  preferences: { locale: 'en-GB', theme: 'dark', region: 'eu' },
  createdAt: '2026-12-25T09:00:00Z',
};

function renderScreen() {
  return render(
    <AppProvider>
      <HttpModeScreen />
    </AppProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  vi.spyOn(api, 'tick').mockReturnValue(false);

  httpClientMock.session.mockResolvedValue({
    authenticated: true,
    user: adminUser,
    activeWorkspaceId: workspaceA.id,
    csrfToken: 'csrf-token',
    sessionExpiresAt: '2026-12-26T00:00:00Z',
  });
  httpClientMock.systemInfo.mockResolvedValue({
    service: 'yippilo-studio-service',
    version: '0.1.0',
    apiVersion: 'v1',
    runtimeRole: 'API',
    activeProfiles: ['api'],
    authenticated: true,
    serverTime: '2026-12-25T10:00:00Z',
  });
  httpClientMock.listWorkspaces.mockResolvedValue({
    items: [workspaceA, workspaceB],
    page: 0,
    size: 50,
    totalElements: 2,
  });
  httpClientMock.getWorkspace.mockImplementation(async (id: string) => {
    if (id === workspaceB.id) return workspaceB;
    if (id === createdWorkspace.id) return createdWorkspace;
    return workspaceA;
  });
  httpClientMock.listMembers.mockResolvedValue([
    {
      userId: adminUser.id,
      email: adminUser.email,
      displayName: adminUser.displayName,
      role: 'ADMIN',
      status: 'ACTIVE',
    },
  ]);
  httpClientMock.listProjects.mockResolvedValue([
    { id: 'proj-1', workspaceId: workspaceA.id, name: 'Core', createdAt: '2026-12-25T10:00:00Z' },
  ]);
  httpClientMock.updateWorkspace.mockImplementation(
    async (id: string, patch: Partial<WorkspaceDto>) => ({
      ...(id === workspaceB.id ? workspaceB : workspaceA),
      ...patch,
    }),
  );
  httpClientMock.createWorkspace.mockResolvedValue(createdWorkspace);
  httpClientMock.updateProfile.mockImplementation(async (patch: Partial<UserDto>) => ({
    ...adminUser,
    ...patch,
  }));
});

describe('HttpModeScreen', () => {
  it('loads the session, workspace selector, members and projects', async () => {
    renderScreen();

    expect(await screen.findByText(/yippilo-studio-service v0\.1\.0/)).toBeInTheDocument();
    const select = await screen.findByRole('combobox', { name: 'Workspace' });
    await waitFor(() => expect(select).toHaveValue(workspaceA.id));
    expect(screen.getByRole('option', { name: /Local Workspace/ })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Team Workspace/ })).toBeInTheDocument();
    expect(await screen.findByText('Core')).toBeInTheDocument();
    expect(screen.getAllByText('Local Administrator').length).toBeGreaterThan(0);
    expect(screen.getAllByText('ADMIN').length).toBeGreaterThan(0);
  });

  it('saves workspace settings and shows the backend confirmation', async () => {
    const user = userEvent.setup();
    renderScreen();

    const nameInput = await screen.findByLabelText('Workspace name');
    await waitFor(() => expect(nameInput).toHaveValue('Local Workspace'));
    await user.clear(nameInput);
    await user.type(nameInput, 'Renamed Workspace');
    const timezone = screen.getByLabelText('Timezone');
    await user.clear(timezone);
    await user.type(timezone, 'Asia/Kolkata');
    const currency = screen.getByLabelText('Currency');
    await user.clear(currency);
    await user.type(currency, 'EUR');

    await user.click(screen.getByRole('button', { name: /Save workspace/ }));

    await waitFor(() =>
      expect(httpClientMock.updateWorkspace).toHaveBeenCalledWith(workspaceA.id, {
        name: 'Renamed Workspace',
        timezone: 'Asia/Kolkata',
        currency: 'EUR',
      }),
    );
    expect(await screen.findByText(/Saved workspace/)).toHaveTextContent('Renamed Workspace');
    expect(screen.getByRole('option', { name: /Renamed Workspace/ })).toBeInTheDocument();
  });

  it('switches workspace via the selector and remembers the selection', async () => {
    const user = userEvent.setup();
    renderScreen();

    const select = await screen.findByRole('combobox', { name: 'Workspace' });
    await waitFor(() => expect(select).toHaveValue(workspaceA.id));
    await waitFor(() => expect(httpClientMock.getWorkspace).toHaveBeenCalledWith(workspaceA.id));

    await user.selectOptions(select, workspaceB.id);

    await waitFor(() => expect(httpClientMock.getWorkspace).toHaveBeenCalledWith(workspaceB.id));
    await waitFor(() =>
      expect(screen.getByLabelText('Workspace name')).toHaveValue('Team Workspace'),
    );
    expect(localStorage.getItem('yippilo-studio-ui.activeWorkspaceId')).toBe(workspaceB.id);
  });

  it('creates a workspace and selects it', async () => {
    const user = userEvent.setup();
    renderScreen();

    await screen.findByRole('combobox', { name: 'Workspace' });
    await user.type(screen.getByLabelText(/New workspace name/), 'Studio Team');
    await user.click(screen.getByRole('button', { name: /Create workspace/ }));

    await waitFor(() =>
      expect(httpClientMock.createWorkspace).toHaveBeenCalledWith({ name: 'Studio Team' }),
    );
    expect(await screen.findByRole('option', { name: /Studio Team/ })).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Workspace' })).toHaveValue(createdWorkspace.id),
    );
    expect(localStorage.getItem('yippilo-studio-ui.activeWorkspaceId')).toBe(createdWorkspace.id);
  });

  it('saves profile fields and preferences, preserving unknown keys', async () => {
    const user = userEvent.setup();
    renderScreen();

    await screen.findByRole('combobox', { name: 'Workspace' });
    await user.click(screen.getByRole('button', { name: 'Profile & preferences' }));

    const displayName = await screen.findByLabelText('Display name');
    await waitFor(() => expect(displayName).toHaveValue('Local Administrator'));
    await user.clear(displayName);
    await user.type(displayName, 'Studio Admin');

    const locale = screen.getByLabelText(/Locale preference/);
    await user.clear(locale);
    await user.type(locale, 'fr-FR');
    await user.selectOptions(screen.getByLabelText('Theme preference'), 'light');

    await user.click(screen.getByRole('button', { name: /Save profile/ }));

    await waitFor(() => expect(httpClientMock.updateProfile).toHaveBeenCalledTimes(1));
    expect(httpClientMock.updateProfile.mock.calls[0][0]).toEqual({
      displayName: 'Studio Admin',
      email: 'admin@yippilo.local',
      preferences: { locale: 'fr-FR', theme: 'light', region: 'eu' },
    });
    expect(await screen.findByText('Profile and preferences saved.')).toBeInTheDocument();
  });

  it('surfaces backend failures as an alert', async () => {
    httpClientMock.updateWorkspace.mockRejectedValueOnce(new Error('Workspace name already exists'));
    const user = userEvent.setup();
    renderScreen();

    const nameInput = await screen.findByLabelText('Workspace name');
    await waitFor(() => expect(nameInput).toHaveValue('Local Workspace'));
    await user.click(screen.getByRole('button', { name: /Save workspace/ }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Workspace name already exists');
  });
});
