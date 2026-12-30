import { LogOut } from 'lucide-react';
import { useState } from 'react';
import type { UserDto, WorkspaceDto } from '@/api/contracts';
import { describeHttpError } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import { Badge, Button, Field, Input, Panel, PanelHeader, Select, Switch } from '@/components/ui';
import { readPreferenceString, withPreferenceStrings } from '@/lib/workspace-selection';
import { useApp } from '@/store/app-context';
import { HttpSettingsRuntimePanel } from './http-settings-extra';
import { useHttpWorkspace } from './http-workspace-context';

interface WorkspaceFormState {
  key: string;
  name: string;
  timezone: string;
  currency: string;
}

interface ProfileFormState {
  key: string;
  displayName: string;
  email: string;
  locale: string;
  timezone: string;
  themePreference: string;
}

function workspaceKey(workspace: WorkspaceDto | null): string {
  return workspace
    ? `${workspace.id}:${workspace.name}:${workspace.timezone}:${workspace.currency}`
    : 'none';
}

function profileKey(user: UserDto | null): string {
  return user ? `${user.id}:${user.displayName}:${user.email}:${JSON.stringify(user.preferences ?? {})}` : 'none';
}

/**
 * HTTP-mode Settings page, rendered inside the shared prototype AppShell (same layout as mock
 * mode). Workspace settings, membership, projects, profile/preferences and the backend session
 * panel are all backed by `/api/v1`; forms fall back to the latest server snapshot when it changes.
 */
export function HttpSettingsScreen() {
  const { theme, toggleTheme, logout } = useApp();
  const {
    user,
    systemInfo,
    workspace,
    members,
    projects,
    loading,
    error: providerError,
    isAdmin,
    applyWorkspace,
    applyUser,
    addWorkspace,
  } = useHttpWorkspace();
  const [workspaceDraft, setWorkspaceDraft] = useState<WorkspaceFormState | null>(null);
  const [profileDraft, setProfileDraft] = useState<ProfileFormState | null>(null);
  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [workspaceMessage, setWorkspaceMessage] = useState<string | null>(null);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);

  const wsKey = workspaceKey(workspace);
  const workspaceForm: WorkspaceFormState =
    workspaceDraft && workspaceDraft.key === wsKey
      ? workspaceDraft
      : {
          key: wsKey,
          name: workspace?.name ?? '',
          timezone: workspace?.timezone ?? 'UTC',
          currency: workspace?.currency ?? 'USD',
        };
  const updateWorkspaceForm = (
    patch: Partial<Pick<WorkspaceFormState, 'name' | 'timezone' | 'currency'>>,
  ) => setWorkspaceDraft({ ...workspaceForm, ...patch });

  const userKey = profileKey(user);
  const profileForm: ProfileFormState =
    profileDraft && profileDraft.key === userKey
      ? profileDraft
      : {
          key: userKey,
          displayName: user?.displayName ?? '',
          email: user?.email ?? '',
          locale: readPreferenceString(user?.preferences, 'locale'),
          timezone: readPreferenceString(user?.preferences, 'timezone'),
          themePreference: readPreferenceString(user?.preferences, 'theme'),
        };
  const updateProfileForm = (
    patch: Partial<
      Pick<ProfileFormState, 'displayName' | 'email' | 'locale' | 'timezone' | 'themePreference'>
    >,
  ) => setProfileDraft({ ...profileForm, ...patch });

  const displayError = error ?? providerError;

  const handleCreateWorkspace = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = newWorkspaceName.trim();
    if (!name) return;
    setBusyAction('create');
    setError(null);
    setWorkspaceMessage(null);
    try {
      const created = await httpClient.createWorkspace({ name });
      addWorkspace(created);
      setNewWorkspaceName('');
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
      applyWorkspace(updated);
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
      applyUser(updated);
      setProfileMessage('Profile and preferences saved.');
    } catch (err) {
      setError(describeHttpError(err));
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-xs text-muted">
          Workspace, members, projects, profile and backend session
        </p>
      </div>

      {displayError ? (
        <div
          role="alert"
          className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {displayError}
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel>
          <PanelHeader
            title="Workspace"
            subtitle={
              workspace
                ? `${workspace.workspaceType === 'TEAM' ? 'Team' : 'Personal'} workspace · ${workspace.name}`
                : 'Select or create a workspace'
            }
          />
          <div className="space-y-3.5 px-4 py-4">
            {workspace ? (
              <form onSubmit={handleSaveWorkspace} className="space-y-3.5">
                <Field label="Workspace name">
                  <Input
                    value={workspaceForm.name}
                    onChange={(event) => updateWorkspaceForm({ name: event.target.value })}
                    disabled={!isAdmin}
                    required
                    maxLength={160}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Timezone">
                    <Input
                      value={workspaceForm.timezone}
                      onChange={(event) => updateWorkspaceForm({ timezone: event.target.value })}
                      disabled={!isAdmin}
                      maxLength={64}
                    />
                  </Field>
                  <Field label="Currency">
                    <Input
                      value={workspaceForm.currency}
                      onChange={(event) => updateWorkspaceForm({ currency: event.target.value })}
                      disabled={!isAdmin}
                      maxLength={3}
                    />
                  </Field>
                </div>
                {!isAdmin ? (
                  <p className="text-[11px] text-muted">
                    Only workspace administrators can change these settings (your role: MEMBER).
                  </p>
                ) : null}
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={!isAdmin || busyAction === 'workspace'}
                  >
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
                {loading
                  ? 'Loading workspace…'
                  : 'Select a workspace from the selector, or create a new workspace to begin.'}
              </p>
            )}

            <div className="border-t border-line pt-4">
              <form onSubmit={handleCreateWorkspace} className="flex flex-wrap items-start gap-3">
                <div className="min-w-[220px] flex-1">
                  <Field
                    label="New workspace name"
                    hint="You become the administrator of a new workspace."
                  >
                    <Input
                      value={newWorkspaceName}
                      onChange={(event) => setNewWorkspaceName(event.target.value)}
                      placeholder="e.g. Creator Team"
                      maxLength={160}
                    />
                  </Field>
                </div>
                <div className="flex flex-col">
                  {/* Mirrors the Field's label box so the button lines up with the input, not the hint. */}
                  <span aria-hidden="true" className="label-caps mb-1.5 block select-none invisible">
                    New workspace name
                  </span>
                  <Button type="submit" disabled={busyAction === 'create' || !newWorkspaceName.trim()}>
                    {busyAction === 'create' ? 'Creating…' : 'Create workspace'}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </Panel>
        <Panel>
          <PanelHeader
            title="Backend session"
            subtitle="Database-backed cookie session with CSRF protection"
          />
          <div className="space-y-3 px-4 py-4 text-xs">
            <div className="flex items-center justify-between rounded-lg border border-line bg-panel2 px-3 py-2.5">
              <span className="text-muted">Service</span>
              <span className="font-mono text-[11px]">
                {systemInfo ? `${systemInfo.service} v${systemInfo.version}` : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-line bg-panel2 px-3 py-2.5">
              <span className="text-muted">Runtime role</span>
              <Badge tone="primary">{systemInfo?.runtimeRole ?? '—'}</Badge>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-line bg-panel2 px-3 py-2.5">
              <span className="text-muted">Current workspace</span>
              <span className="truncate text-[11px]">{workspace?.name ?? 'None'}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button variant="secondary" size="sm" onClick={logout}>
                <LogOut className="h-3.5 w-3.5" /> Sign out
              </Button>
              <span className="text-[11px] text-muted">
                Session cookies are HttpOnly; CSRF tokens are echoed per request.
              </span>
            </div>
          </div>
        </Panel>
        <Panel>
          <PanelHeader
            title="Profile & preferences"
            subtitle="Saved on your user account."
            action={
              user ? (
                <Badge tone={user.emailVerified ? 'success' : 'warning'}>
                  {user.emailVerified ? 'Email verified' : 'Email unverified'}
                </Badge>
              ) : null
            }
          />
          {user ? (
            <form onSubmit={handleSaveProfile} className="grid gap-3.5 px-4 py-4 sm:grid-cols-2">
              <Field label="Display name">
                <Input
                  value={profileForm.displayName}
                  onChange={(event) => updateProfileForm({ displayName: event.target.value })}
                  required
                  maxLength={120}
                />
              </Field>
              <Field label="Email">
                <Input
                  type="email"
                  value={profileForm.email}
                  onChange={(event) => updateProfileForm({ email: event.target.value })}
                  required
                  maxLength={320}
                />
              </Field>
              <Field label="Locale preference" hint="Free-form preference stored with your profile.">
                <Input
                  value={profileForm.locale}
                  onChange={(event) => updateProfileForm({ locale: event.target.value })}
                  placeholder="en-GB"
                />
              </Field>
              <Field label="Timezone preference" hint="e.g. Europe/London">
                <Input
                  value={profileForm.timezone}
                  onChange={(event) => updateProfileForm({ timezone: event.target.value })}
                  placeholder="UTC"
                />
              </Field>
              <Field label="Theme preference">
                <Select
                  aria-label="Theme preference"
                  value={profileForm.themePreference}
                  onChange={(event) => updateProfileForm({ themePreference: event.target.value })}
                >
                  <option value="">Not set</option>
                  <option value="dark">Dark</option>
                  <option value="light">Light</option>
                </Select>
              </Field>
              <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                <Button type="submit" variant="primary" size="sm" disabled={busyAction === 'profile'}>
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
            <p className="px-4 py-4 text-xs text-muted">Profile unavailable — sign in again.</p>
          )}
        </Panel>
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
        <Panel>
          <PanelHeader
            title="Appearance"
            subtitle="Theme preference is stored locally in the browser"
          />
          <div className="flex items-center justify-between px-4 py-4">
            <div>
              <div className="text-xs font-medium">
                {theme === 'dark' ? 'Dark theme' : 'Light theme'}
              </div>
              <div className="text-[11px] text-muted">Toggle to preview both palettes</div>
            </div>
            <Switch checked={theme === 'dark'} onChange={toggleTheme} label="Toggle theme" />
          </div>
        </Panel>
        <HttpSettingsRuntimePanel
          workspaceId={workspace?.id ?? null}
          workspaceName={workspace?.name ?? ''}
          isAdmin={isAdmin}
        />
      </div>
    </div>
  );
}
