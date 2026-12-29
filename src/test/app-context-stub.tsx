import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { vi } from 'vitest';
import { snapshot } from '@/api/client';
import { AppContext } from '@/store/app-context';
import type { AppContextValue } from '@/store/app-context';

/**
 * Component tests for screens that read the store (`useApp`) run against a stubbed context: the
 * store's transport actions (login/register/…) are replaced by spies, so a test can assert what a
 * screen asks the store to do without mounting `AppProvider` and its transport side effects.
 */
export function appContextValue(overrides: Partial<AppContextValue> = {}): AppContextValue {
  return {
    db: snapshot(),
    apiMode: 'mock',
    isAuthed: false,
    sessionNotice: null,
    clearSessionNotice: vi.fn(),
    busy: null,
    isBusy: () => false,
    toasts: [],
    theme: 'dark',
    toggleTheme: vi.fn(),
    login: vi.fn(() => Promise.resolve()),
    register: vi.fn(() => Promise.resolve()),
    logout: vi.fn(),
    refresh: vi.fn(),
    act: async (_label, fn) => ({ ok: true, value: await fn() }),
    toast: vi.fn(),
    dismissToast: vi.fn(),
    ...overrides,
  };
}

/** Renders `ui` inside a stubbed `AppContext` and exposes the context value for assertions. */
export function renderWithApp(ui: ReactElement, overrides: Partial<AppContextValue> = {}) {
  const value = appContextValue(overrides);
  return { value, ...render(<AppContext.Provider value={value}>{ui}</AppContext.Provider>) };
}
