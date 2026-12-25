import { beforeEach, describe, expect, it } from 'vitest';
import type { WorkspaceDto } from '@/api/contracts';
import {
  ACTIVE_WORKSPACE_STORAGE_KEY,
  pickActiveWorkspace,
  readPreferenceString,
  readStoredWorkspaceId,
  storeWorkspaceId,
  withPreferenceStrings,
} from './workspace-selection';

const workspace = (id: string, name = id): WorkspaceDto => ({
  id,
  name,
  workspaceType: 'LOCAL',
  ownerId: 'user-1',
  timezone: 'UTC',
  currency: 'USD',
  role: 'ADMIN',
  createdAt: '2026-12-25T10:00:00Z',
});

beforeEach(() => {
  localStorage.clear();
});

describe('pickActiveWorkspace', () => {
  it('uses the first preferred id that matches a membership', () => {
    const list = [workspace('a'), workspace('b')];

    expect(pickActiveWorkspace(list, ['b', 'a'])?.id).toBe('b');
    expect(pickActiveWorkspace(list, ['missing', 'a'])?.id).toBe('a');
  });

  it('falls back to the first workspace or null when there are none', () => {
    const list = [workspace('a'), workspace('b')];

    expect(pickActiveWorkspace(list, [null, undefined])?.id).toBe('a');
    expect(pickActiveWorkspace([], ['a'])).toBeNull();
  });
});

describe('active workspace storage', () => {
  it('persists, reads and clears the selected workspace id', () => {
    expect(readStoredWorkspaceId()).toBeNull();

    storeWorkspaceId('ws-1');
    expect(localStorage.getItem(ACTIVE_WORKSPACE_STORAGE_KEY)).toBe('ws-1');
    expect(readStoredWorkspaceId()).toBe('ws-1');

    storeWorkspaceId(null);
    expect(readStoredWorkspaceId()).toBeNull();
  });
});

describe('preference helpers', () => {
  it('reads only string preference values', () => {
    expect(readPreferenceString({ locale: 'en-GB', count: 3 }, 'locale')).toBe('en-GB');
    expect(readPreferenceString({ count: 3 }, 'locale')).toBe('');
    expect(readPreferenceString(undefined, 'locale')).toBe('');
  });

  it('merges string edits, trims values, drops blanks and keeps unknown keys', () => {
    const merged = withPreferenceStrings(
      { locale: 'en-GB', theme: 'dark', custom: { nested: true } },
      { locale: ' fr-FR ', theme: '', timezone: 'Europe/Paris' },
    );

    expect(merged).toEqual({
      locale: 'fr-FR',
      timezone: 'Europe/Paris',
      custom: { nested: true },
    });
  });
});
