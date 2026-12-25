import { LogOut, Moon, Plus, RefreshCw, Save, ServerCog, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  ProjectDto,
  SessionResponse,
  SystemInfo,
  UserDto,
  WorkspaceDto,
  WorkspaceMemberDto,
} from '@/api/contracts';
import { describeHttpError } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import { Badge, Button, Field, Input, Panel, PanelHeader, Select, Tabs } from '@/components/ui';
import {
  pickActiveWorkspace,
  readPreferenceString,
  readStoredWorkspaceId,
  storeWorkspaceId,
  withPreferenceStrings,
} from '@/lib/workspace-selection';
import { useApp } from '@/store/app-context';
import { HttpProvidersScreen } from './http-providers';

type HttpModeTab = 'workspace' | 'profile' | 'providers';

interface WorkspaceFormState {
  name: string;
  timezone: string;
  currency: string;
}

interface ProfileFormState {
  displayName: string;
  email: string;
  locale: string;
  timezone: string;
  themePreference: string;
}

const EMPTY_WORKSPACE_FORM: WorkspaceFormState = { name: '', timezone: '', currency: '' };
const EMPTY_PROFILE_FORM: ProfileFormState = {
  displayName: '',
  email: '',
  locale: '',
  timezone: '',
  themePreference: '',
};

/**
 * HTTP-mode identity & workspace console. It is the first slice of the SPA migrated to the Spring
 * Boot `/api/v1` backend (T015):
 *
 * - session restore from the database-backed cookie, sign-in/out, explicit expired-session handling
 * - workspace selector with persisted selection and workspace settings (ADMIN), members and projects
 * - profile and preferences editing
 *
 * Feature screens remain hidden in HTTP mode until their backend phase migrates them — mock data is
 * never shown as a backend result.
 */
export function HttpModeScreen() {
  const { logout, theme, toggleTheme } = useApp();
  const [systemInfo, setSystemInfo] = useState<SystemInfo | null>(null);
  const [session, setSession] = useState<SessionResponse | null>(null);
  const [user, setUser] = useState<UserDto | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceDto[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceDto | null>(null);
  const [members, setMembers] = useState<WorkspaceMemberDto[]>([]);
  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const [workspaceForm, setWorkspaceForm] = useState<WorkspaceFormState>(EMPTY_WORKSPACE_FORM);
  const [profileForm, setProfileForm] = useState<ProfileFormState>(EMPTY_PROFILE_FORM);
  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const [tab, setTab] = useState<HttpModeTab>('workspace');
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [workspaceMessage, setWorkspaceMessage] = useState<string | null>(null);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [workspaceReloadToken, setWorkspaceReloadToken] = useState(0);

  // Session, backend info and workspace memberships. All state updates happen in promise
  // callbacks so the effect never triggers a synchronous cascading render.
  useEffect(() => {
    let active = true;
    Promise.all([httpClient.session(), httpClient.systemInfo(), httpClient.listWorkspaces(0, 50)])
      .then(([sessionResponse, info, page]) => {
        if (!active) return;
        setSession(sessionResponse);
        setSystemInfo(info);
        const currentUser = sessionResponse.user ?? null;
        setUser(currentUser);
        if (currentUser) {
          setProfileForm({
            displayName: currentUser.displayName,
            email: currentUser.email,
            locale: readPreferenceString(currentUser.preferences, 'locale'),
            timezone: readPreferenceString(currentUser.preferences, 'timezone'),
            themePreference: readPreferenceString(currentUser.preferences, 'theme'),
          });
        }
        const list = page.items ?? [];
        setWorkspaces(list);
        const chosen = pickActiveWorkspace(list, [
          readStoredWorkspaceId(),
          sessionResponse.activeWorkspaceId,
        ]);
        setActiveWorkspaceId(chosen ? chosen.id : null);
        if (chosen) storeWorkspaceId(chosen.id);
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) setError(describeHttpError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadToken]);

  // Workspace details for the selected workspace (settings, members, projects).
  useEffect(() => {
    if (!activeWorkspaceId) return;
    let active = true;
    Promise.all([
      httpClient.getWorkspace(activeWorkspaceId),
      httpClient.listMembers(activeWorkspaceId),
      httpClient.listProjects(activeWorkspaceId),
    ])
      .then(([workspaceResponse, memberList, projectList]) => {
        if (!active) return;
        setWorkspace(workspaceResponse);
        setMembers(memberList);
        setProjects(projectList);
        setWorkspaceForm({
          name: workspaceResponse.name,
          timezone: workspaceResponse.timezone,
          currency: workspaceResponse.currency,
        });
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) setError(describeHttpError(err));
      });
    return () => {
      active = false;
    };
  }, [activeWorkspaceId, workspaceReloadToken]);

  const role = workspace?.role ?? workspaces.find((item) => item.id === activeWorkspaceId)?.role ?? null;
  const canEditWorkspace = role !== 'MEMBER';
  const sessionExpiresAt = session?.sessionExpiresAt
    ? new Date(session.sessionExpiresAt).toLocaleString()
    : null;

  const refreshAll = () => {
    setLoading(true);
    setError(null);
    setReloadToken((token) => token + 1);
    setWorkspaceReloadToken((token) => token + 1);
  };

  const handleSelectWorkspace = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const nextId = event.target.value;
    setActiveWorkspaceId(nextId || null);
    storeWorkspaceId(nextId || null);
    setWorkspaceMessage(null);
    setError(null);
  };

  const handleCreateWorkspace = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = newWorkspaceName.trim();
    if (!name) return;
    setBusyAction('create');
    setError(null);
    try {
      const created = await httpClient.createWorkspace({ name });
      setWorkspaces((list) => [...list, created]);
      setNewWorkspaceName('');
      setActiveWorkspaceId(created.id);
      storeWorkspaceId(created.id);
      setWorkspaceMessage(`Created workspace “${created.name}”.`);
    } catch (err) {
      setError(describeHttpError(err));
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveWorkspace = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!workspace) return;
    setBusyAction('workspace');
    setError(null);
    setWorkspaceMessage(null);
    try {
      const updated = await httpClient.updateWorkspace(workspace.id, {
        name: workspaceForm.name,
        timezone: workspaceForm.timezone,
        currency: workspaceForm.currency,
      });
      setWorkspace(updated);
      setWorkspaces((list) =>
        list.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)),
      );
      setWorkspaceForm({
        name: updated.name,
        timezone: updated.timezone,
        currency: updated.currency,
      });
      setWorkspaceMessage(`Saved workspace “${updated.name}”.`);
    } catch (err) {
      setError(describeHttpError(err));
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user) return;
    setBusyAction('profile');
    setError(null);
    setProfileMessage(null);
    try {
      const updated = await httpClient.updateProfile({
        displayName: profileForm.displayName,
        email: profileForm.email,
        preferences: withPreferenceStrings(user.preferences, {
          locale: profileForm.locale,
          timezone: profileForm.timezone,
          theme: profileForm.themePreference,
        }),
      });
      setUser(updated);
      setProfileForm((form) => ({
        ...form,
        displayName: updated.displayName,
        email: updated.email,
      }));
      setProfileMessage('Profile and preferences saved.');
    } catch (err) {
      setError(describeHttpError(err));
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="min-h-screen bg-bg text-fg">
      <header className="border-b border-line bg-panel/60 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-5 py-3">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-primary to-violet text-white">
            <ServerCog className="h-4.5 w-4.5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold leading-none">Yippilo Studio — HTTP mode</div>
            <div className="mt-1 truncate text-[11px] text-muted">
              {systemInfo
                ? `${systemInfo.service} v${systemInfo.version} · role ${systemInfo.runtimeRole} · profiles ${systemInfo.activeProfiles.join(', ') || 'none'}`
                : 'Connecting to the local Spring Boot backend…'}
            </div>
          </div>
          {user ? (
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-line bg-panel2 px-2.5 py-1 text-xs font-medium">
                {user.displayName}
              </span>
              <Badge tone={user.role === 'ADMIN' ? 'primary' : 'neutral'}>{user.role}</Badge>
            </div>
          ) : null}
          <Button variant="ghost" size="icon" title="Toggle theme" onClick={toggleTheme}>
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          <Button variant="ghost" onClick={refreshAll} disabled={loading}>
            <RefreshCw className="h-4 w-4" /> Refresh
          </Button>
          <Button variant="ghost" onClick={logout}>
            <LogOut className="h-4 w-4" /> Sign out
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-6">
        {error ? (
          <div role="alert" className="mb-4 rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
            {error}
          </div>
        ) : null}

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="w-full max-w-sm">
            <Field
              label="Workspace"
              hint={
                workspaces.length > 0
                  ? `Signed in as ${user?.email ?? '—'}${role ? ` · role ${role}` : ''}`
                  : 'This account has no workspace membership yet — create one below.'
              }
            >
              <Select
                aria-label="Workspace"
                value={activeWorkspaceId ?? ''}
                onChange={handleSelectWorkspace}
                disabled={workspaces.length === 0}
              >
                {workspaces.length === 0 ? <option value="">No workspaces</option> : null}
                {workspaces.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} · {item.workspaceType}
                    {item.role ? ` · ${item.role}` : ''}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="flex flex-col items-end gap-1 text-[11px] text-muted">
            {session?.authenticated ? <span>Session restored from the backend cookie</span> : null}
            {sessionExpiresAt ? <span>Session expires {sessionExpiresAt}</span> : null}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <Tabs
            value={tab}
            onChange={setTab}
            items={[
              { value: 'workspace', label: 'Workspace' },
              { value: 'providers', label: 'AI providers' },
              { value: 'profile', label: 'Profile & preferences' },
            ]}
          />
          <span className="text-[11px] text-muted">
            {loading
              ? 'Loading backend data…'
              : workspace
                ? `Workspace id ${workspace.id}`
                : 'No workspace selected'}
          </span>
        </div>

        {tab === 'providers' ? (
          <HttpProvidersScreen workspaceId={activeWorkspaceId} />
        ) : tab === 'workspace' ? (
          <div className="mt-4 grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
            <Panel>
              <PanelHeader
                title="Workspace settings"
                subtitle={
                  workspace
                    ? `${workspace.workspaceType} workspace · owner ${workspace.ownerId}`
                    : 'Select or create a workspace'
                }
              />
              <div className="p-4">                {workspace ? (
                  <form onSubmit={handleSaveWorkspace} className="space-y-3.5">
                    <Field label="Workspace name">
                      <Input
                        value={workspaceForm.name}
                        onChange={(e) => setWorkspaceForm((f) => ({ ...f, name: e.target.value }))}
                        disabled={!canEditWorkspace}
                        required
                        maxLength={160}
                      />
                    </Field>
                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <Field label="Timezone">
                        <Input
                          value={workspaceForm.timezone}
                          onChange={(e) => setWorkspaceForm((f) => ({ ...f, timezone: e.target.value }))}
                          disabled={!canEditWorkspace}
                          maxLength={64}
                        />
                      </Field>
                      <Field label="Currency">
                        <Input
                          value={workspaceForm.currency}
                          onChange={(e) => setWorkspaceForm((f) => ({ ...f, currency: e.target.value }))}
                          disabled={!canEditWorkspace}
                          maxLength={3}
                        />
                      </Field>
                    </div>
                    {!canEditWorkspace ? (
                      <p className="text-[11px] text-muted">
                        Only workspace administrators can change these settings (your role:{' '}
                        {role ?? 'MEMBER'}).
                      </p>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-3">
                      <Button
                        type="submit"
                        variant="primary"
                        disabled={!canEditWorkspace || busyAction === 'workspace'}
                      >
                        <Save className="h-4 w-4" />{' '}
                        {busyAction === 'workspace' ? 'Saving…' : 'Save workspace'}
                      </Button>
                      {workspaceMessage ? (
                        <span role="status" className="text-xs text-success">
                          {workspaceMessage}
                        </span>
                      ) : null}
                    </div>
                  </form>
                ) : (
                  <p className="text-xs text-muted">
                    Select a workspace from the selector, or create a new workspace to begin.
                  </p>
                )}

                <div className="mt-5 border-t border-line pt-4">
                  <form onSubmit={handleCreateWorkspace} className="flex flex-wrap items-end gap-3">
                    <div className="min-w-[220px] flex-1">
                      <Field
                        label="New workspace name"
                        hint="You become the administrator of a new workspace."
                      >
                        <Input
                          value={newWorkspaceName}
                          onChange={(e) => setNewWorkspaceName(e.target.value)}
                          placeholder="e.g. Creator Team"
                          maxLength={160}
                        />
                      </Field>
                    </div>
                    <Button
                      type="submit"
                      disabled={busyAction === 'create' || !newWorkspaceName.trim()}
                    >
                      <Plus className="h-4 w-4" />{' '}
                      {busyAction === 'create' ? 'Creating…' : 'Create workspace'}
                    </Button>
                  </form>
                </div></div>
            </Panel>
                        <div className="space-y-4">
              <Panel>
                <PanelHeader
                  title="Members"
                  subtitle={`${members.length} member${members.length === 1 ? '' : 's'}`}
                />
                <div className="p-3">
                  {members.length === 0 ? (
                    <p className="text-xs text-muted">No members to show.</p>
                  ) : (
                    <table className="table-base">
                      <thead>
                        <tr>
                          <th>Member</th>
                          <th>Role</th>
                        </tr>
                      </thead>
                      <tbody>
                        {members.map((member) => (
                          <tr key={member.userId}>
                            <td>
                              <div className="text-xs font-medium">{member.displayName}</div>
                              <div className="text-[11px] text-muted">{member.email}</div>
                            </td>
                            <td>
                              <Badge tone={member.role === 'ADMIN' ? 'primary' : 'neutral'}>
                                {member.role}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </Panel>
              <Panel>
                <PanelHeader
                  title="Projects"
                  subtitle={`${projects.length} project${projects.length === 1 ? '' : 's'}`}
                />
                <div className="space-y-1.5 p-3">
                  {projects.length === 0 ? (
                    <p className="text-xs text-muted">No projects yet.</p>
                  ) : (
                    projects.map((project) => (
                      <div
                        key={project.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-line bg-panel2 px-2.5 py-2"
                      >
                        <span className="text-xs font-medium">{project.name}</span>
                        <span className="text-[10px] text-muted">
                          {new Date(project.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </Panel>
            </div>
          </div>
        ) : (
          <div className="mt-4">            <Panel>
              <PanelHeader
                title="Profile & preferences"
                subtitle="Stored in the backend user record (FR-AUTH-004)"
                action={
                  user ? (
                    <Badge tone={user.emailVerified ? 'success' : 'warning'}>
                      {user.emailVerified ? 'Email verified' : 'Email unverified'}
                    </Badge>
                  ) : null
                }
              />
              {user ? (
                <form onSubmit={handleSaveProfile} className="grid gap-4 p-4 sm:grid-cols-2">
                  <Field label="Display name">
                    <Input
                      value={profileForm.displayName}
                      onChange={(e) => setProfileForm((f) => ({ ...f, displayName: e.target.value }))}
                      required
                      maxLength={120}
                    />
                  </Field>
                  <Field label="Email">
                    <Input
                      type="email"
                      value={profileForm.email}
                      onChange={(e) => setProfileForm((f) => ({ ...f, email: e.target.value }))}
                      required
                      maxLength={320}
                    />
                  </Field>
                  <Field label="Locale preference" hint="Free-form preference stored with your profile.">
                    <Input
                      value={profileForm.locale}
                      onChange={(e) => setProfileForm((f) => ({ ...f, locale: e.target.value }))}
                      placeholder="en-GB"
                    />
                  </Field>
                  <Field label="Timezone preference" hint="e.g. Europe/London">
                    <Input
                      value={profileForm.timezone}
                      onChange={(e) => setProfileForm((f) => ({ ...f, timezone: e.target.value }))}
                      placeholder="UTC"
                    />
                  </Field>
                  <Field label="Theme preference">
                    <Select
                      aria-label="Theme preference"
                      value={profileForm.themePreference}
                      onChange={(e) =>
                        setProfileForm((f) => ({ ...f, themePreference: e.target.value }))
                      }
                    >
                      <option value="">Not set</option>
                      <option value="dark">Dark</option>
                      <option value="light">Light</option>
                    </Select>
                  </Field>
                  <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                    <Button type="submit" variant="primary" disabled={busyAction === 'profile'}>
                      <Save className="h-4 w-4" />{' '}
                      {busyAction === 'profile' ? 'Saving…' : 'Save profile'}
                    </Button>
                    {profileMessage ? (
                      <span role="status" className="text-xs text-success">
                        {profileMessage}
                      </span>
                    ) : null}
                  </div>
                </form>
              ) : (
                <p className="p-4 text-xs text-muted">Profile unavailable — sign in again.</p>
              )}
            </Panel></div>
        )}

                <div className="mt-6 rounded-xl border border-line bg-panel/70 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold">
            Screen migration status
            <Badge tone="warning">No silent fallback</Badge>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            HTTP mode never falls back to mock data. Sign-in, sessions, workspaces and profile
            preferences are backed by the Spring Boot /api/v1 API; each feature screen is migrated
            in its implementation phase and is intentionally not shown here until then.
          </p>
        </div>
      </main>
    </div>
  );
}

