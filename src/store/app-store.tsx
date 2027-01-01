import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { onUnauthorized } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import { firebaseSignOut } from '@/lib/firebase';
import { AppContext, THEME_KEY } from './app-context';
import type { AppContextValue, RegisterInput, Toast, ToastLevel } from './app-context';

function readTheme(): 'dark' | 'light' {
  return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark';
}

/**
 * App-wide state for the single HTTP transport: session status, theme and live-region toasts.
 * The session is restored from the backend cookie on load; a 401 from any authenticated call
 * returns the visitor to the sign-in screen with an explicit notice.
 */
export function AppProvider({ children }: { children: ReactNode }) {
  const [isAuthed, setIsAuthed] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [theme, setTheme] = useState<'dark' | 'light'>(readTheme);
  const toastSeq = useRef(0);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const toast = useCallback((message: string, level: ToastLevel = 'INFO') => {
    const id = ++toastSeq.current;
    setToasts((prev) => [...prev, { id, message, level }].slice(-4));
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 5200);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  /* Restore the database-backed session from the backend cookie on first load. */
  useEffect(() => {
    let cancelled = false;
    httpClient
      .session()
      .then((session) => {
        if (!cancelled) setIsAuthed(session.authenticated);
      })
      .catch(() => {
        if (!cancelled) setIsAuthed(false);
      })
      .finally(() => {
        if (!cancelled) setCheckingSession(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /* Drop back to sign-in with an explicit notice when an authenticated call returns 401. */
  useEffect(
    () =>
      onUnauthorized(() => {
        setIsAuthed(false);
        setSessionNotice('Your session expired. Sign in again to continue.');
      }),
    [],
  );

  const login = useCallback(async (email: string, password: string) => {
    await httpClient.login(email, password);
    setSessionNotice(null);
    setIsAuthed(true);
  }, []);

  const firebaseLogin = useCallback(async (idToken: string) => {
    await httpClient.firebaseLogin(idToken);
    setSessionNotice(null);
    setIsAuthed(true);
  }, []);

  const register = useCallback(async ({ email, password, displayName }: RegisterInput) => {
    await httpClient.register({ email, password, displayName });
    await httpClient.login(email, password);
    setSessionNotice(null);
    setIsAuthed(true);
  }, []);

  const logout = useCallback(() => {
    void Promise.all([httpClient.logout(), firebaseSignOut()]).catch((error: unknown) => {
      toast(error instanceof Error ? error.message : 'Sign out failed.', 'ERROR');
    });
    setIsAuthed(false);
  }, [toast]);

  const toggleTheme = useCallback(() => setTheme((t) => (t === 'dark' ? 'light' : 'dark')), []);

  const value = useMemo<AppContextValue>(
    () => ({
      isAuthed,
      checkingSession,
      sessionNotice,
      clearSessionNotice: () => setSessionNotice(null),
      toasts,
      theme,
      toggleTheme,
      login,
      firebaseLogin,
      register,
      logout,
      toast,
      dismissToast,
    }),
    [isAuthed, checkingSession, sessionNotice, toasts, theme, toggleTheme, login, firebaseLogin, register, logout, toast, dismissToast],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
