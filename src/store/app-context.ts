import { createContext, useContext } from 'react';
import type { ApiMode } from '@/api/transport';
import type { Database } from '@/data/types';

export type ToastLevel = 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR';

export interface Toast {
  id: number;
  message: string;
  level: ToastLevel;
}

export type ActionResult<T> = { ok: true; value: T } | { ok: false };

/** Payload for POST /api/v1/auth/register. */
export interface RegisterInput {
  email: string;
  password: string;
  displayName: string;
}

export interface AppContextValue {
  db: Database;
  apiMode: ApiMode;
  isAuthed: boolean;
  /** Explicit notice shown on the login screen, e.g. after an expired HTTP session. */
  sessionNotice: string | null;
  clearSessionNotice: () => void;
  busy: string | null;
  isBusy: (label: string) => boolean;
  toasts: Toast[];
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  login: (email: string, password: string) => Promise<void>;
  /**
   * Create an account (POST /api/v1/auth/register) and sign in with it: registration itself issues
   * no session, so the new credentials are exchanged for a session via the login endpoint.
   */
  register: (input: RegisterInput) => Promise<void>;
  logout: () => void;
  refresh: () => void;
  /** Run a mock API call and return an explicit outcome; failures are surfaced via an error toast. */
  act: <T>(label: string, fn: () => Promise<T>) => Promise<ActionResult<T>>;
  toast: (message: string, level?: ToastLevel) => void;
  dismissToast: (id: number) => void;
}

/** Kept in its own module so the provider file only exports a component (React Fast Refresh friendly). */
export const AppContext = createContext<AppContextValue | null>(null);

export const AUTH_KEY = 'yippilo-studio-ui.authed';
export const THEME_KEY = 'yippilo-studio-ui.theme';

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>');
  return ctx;
}

