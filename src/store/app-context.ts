import { createContext, useContext } from 'react';

export type ToastLevel = 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR';

export interface Toast {
  id: number;
  message: string;
  level: ToastLevel;
}

/** Payload for POST /api/v1/auth/register. */
export interface RegisterInput {
  email: string;
  password: string;
  displayName: string;
}

export interface AppContextValue {
  isAuthed: boolean;
  /** True while the initial session probe is in flight (prevents a login flash on reload). */
  checkingSession: boolean;
  /** Explicit notice shown on the login screen, e.g. after an expired session. */
  sessionNotice: string | null;
  clearSessionNotice: () => void;
  toasts: Toast[];
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  login: (email: string, password: string) => Promise<void>;
  /** Sign in with a Firebase ID token (email/password or Google via Firebase). */
  firebaseLogin: (idToken: string) => Promise<void>;
  /**
   * Create an account (POST /api/v1/auth/register) and sign in with it: registration itself issues
   * no session, so the new credentials are exchanged for a session via the login endpoint.
   */
  register: (input: RegisterInput) => Promise<void>;
  logout: () => void;
  toast: (message: string, level?: ToastLevel) => void;
  dismissToast: (id: number) => void;
}

/** Kept in its own module so the provider file only exports a component (React Fast Refresh friendly). */
export const AppContext = createContext<AppContextValue | null>(null);

export const THEME_KEY = 'yippilo-studio-ui.theme';

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>');
  return ctx;
}
