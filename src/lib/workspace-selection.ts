import type { WorkspaceDto } from '@/api/contracts';

export const ACTIVE_WORKSPACE_STORAGE_KEY = 'yippilo-studio-ui.activeWorkspaceId';

/**
 * Chooses the active workspace from the user's memberships using an ordered list of preferred
 * ids (for example: locally remembered selection, then the backend session's active workspace).
 * Falls back to the first membership, or null when the user has no workspaces.
 */
export function pickActiveWorkspace(
  workspaces: WorkspaceDto[],
  preferredIds: Array<string | null | undefined>,
): WorkspaceDto | null {
  for (const id of preferredIds) {
    if (!id) continue;
    const match = workspaces.find((workspace) => workspace.id === id);
    if (match) return match;
  }
  return workspaces[0] ?? null;
}

export function readStoredWorkspaceId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_WORKSPACE_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function storeWorkspaceId(id: string | null): void {
  try {
    if (id) localStorage.setItem(ACTIVE_WORKSPACE_STORAGE_KEY, id);
    else localStorage.removeItem(ACTIVE_WORKSPACE_STORAGE_KEY);
  } catch {
    // Storage may be unavailable (private mode); workspace selection still works per session.
  }
}

export function readPreferenceString(
  preferences: Record<string, unknown> | undefined,
  key: string,
): string {
  const value = preferences?.[key];
  return typeof value === 'string' ? value : '';
}

/** Merges string preference edits into the existing preferences map, dropping empty values. */
export function withPreferenceStrings(
  preferences: Record<string, unknown> | undefined,
  patch: Record<string, string>,
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...(preferences ?? {}) };
  for (const [key, value] of Object.entries(patch)) {
    const trimmed = value.trim();
    if (trimmed) next[key] = trimmed;
    else delete next[key];
  }
  return next;
}
