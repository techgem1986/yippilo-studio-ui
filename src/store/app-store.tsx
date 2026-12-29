import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import api, { snapshot } from '@/api/client';
import { onUnauthorized } from '@/api/http-client';
import { apiMode, httpClient } from '@/api/transport';
import type { Database } from '@/data/types';
import { AppContext, AUTH_KEY, THEME_KEY } from './app-context';
import type { ActionResult, AppContextValue, RegisterInput, Toast, ToastLevel } from './app-context';

function readTheme(): 'dark' | 'light' {
  return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark';
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<Database>(() => snapshot());
  const [isAuthed, setIsAuthed] = useState<boolean>(() =>
    apiMode === 'mock' ? sessionStorage.getItem(AUTH_KEY) === '1' : false,
  );
  const [busyCounts, setBusyCounts] = useState<Record<string, number>>({});
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>(readTheme);
  const toastSeq = useRef(0);
  const busy = useMemo(() => Object.keys(busyCounts).at(-1) ?? null, [busyCounts]);
  const isBusy = useCallback((label: string) => Boolean(busyCounts[label]), [busyCounts]);

  /* theme -> <html data-theme> */
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const toast = useCallback((message: string, level: ToastLevel = 'INFO') => {
    const id = ++toastSeq.current;
    setToasts((prev) => [...prev, { id, message, level }].slice(-4));
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 5200);
  }, []);

  const dismissToast = useCallback((id: number) => setToasts((prev) => prev.filter((t) => t.id !== id)), []);
  const refresh = useCallback(() => {
    if (apiMode === 'mock') setDb(snapshot());
  }, []);

  /* mock job runner: advances renders / publishes every 700 ms, like a RabbitMQ worker would */
  useEffect(() => {
    if (apiMode !== 'mock') return;
    const timer = window.setInterval(() => {
      if (api.tick()) setDb(snapshot());
    }, 700);
    return () => window.clearInterval(timer);
  }, []);

  /* HTTP mode: restore the database-backed session from the backend cookie */
  useEffect(() => {
    if (apiMode !== 'http') return;
    let cancelled = false;
    httpClient
      .session()
      .then((session) => {
        if (!cancelled) setIsAuthed(session.authenticated);
      })
      .catch(() => {
        if (!cancelled) setIsAuthed(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /* HTTP mode: drop back to the login screen with an explicit notice when a call returns 401 */
  useEffect(() => {
    if (apiMode !== 'http') return;
    return onUnauthorized(() => {
      setSessionNotice('Your session has expired. Please sign in again.');
      setIsAuthed(false);
    });
  }, []);

  const act = useCallback(
    async <T,>(label: string, fn: () => Promise<T>): Promise<ActionResult<T>> => {
      setBusyCounts((current) => ({ ...current, [label]: (current[label] ?? 0) + 1 }));
      try {
        const result = await fn();
        setDb(snapshot());
        return { ok: true, value: result };
      } catch (error) {
        toast(error instanceof Error ? error.message : 'Unexpected error', 'ERROR');
        setDb(snapshot());
        return { ok: false };
      } finally {
        setBusyCounts((current) => {
          const count = current[label];
          if (!count || count <= 1) {
            const next = { ...current };
            delete next[label];
            return next;
          }
          return { ...current, [label]: count - 1 };
        });
      }
    },
    [toast],
  );

  const login = useCallback(async (email: string, password: string) => {
    setSessionNotice(null);
    if (apiMode === 'http') {
      await httpClient.login(email, password);
      setIsAuthed(true);
      return;
    }
    await api.auth.login(email, password);
    sessionStorage.setItem(AUTH_KEY, '1');
    setIsAuthed(true);
    setDb(snapshot());
  }, []);

  const register = useCallback(async ({ email, password, displayName }: RegisterInput) => {
    setSessionNotice(null);
    if (apiMode === 'http') {
      await httpClient.register({ email, password, displayName });
      // Registration returns the created user without a session; sign in to open the workspace.
      await httpClient.login(email, password);
      setIsAuthed(true);
      return;
    }
    await api.auth.register(email, password, displayName);
    await api.auth.login(email, password);
    sessionStorage.setItem(AUTH_KEY, '1');
    setIsAuthed(true);
    setDb(snapshot());
  }, []);

  const logout = useCallback(() => {
    setSessionNotice(null);
    if (apiMode === 'http') {
      void httpClient.logout().catch(() => undefined);
      setIsAuthed(false);
      return;
    }
    sessionStorage.removeItem(AUTH_KEY);
    setIsAuthed(false);
  }, []);

  const clearSessionNotice = useCallback(() => setSessionNotice(null), []);

  const toggleTheme = useCallback(() => setTheme((t) => (t === 'dark' ? 'light' : 'dark')), []);

  const value = useMemo<AppContextValue>(
    () => ({
      db,
      apiMode,
      isAuthed,
      sessionNotice,
      clearSessionNotice,
      busy,
      isBusy,
      toasts,
      theme,
      toggleTheme,
      login,
      register,
      logout,
      refresh,
      act,
      toast,
      dismissToast,
    }),
    [
      db,
      isAuthed,
      sessionNotice,
      clearSessionNotice,
      busy,
      isBusy,
      toasts,
      theme,
      toggleTheme,
      login,
      register,
      logout,
      refresh,
      act,
      toast,
      dismissToast,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
