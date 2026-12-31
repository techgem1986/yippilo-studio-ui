import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { SystemInfo, UserDto } from '@/api/contracts';
import { describeHttpError } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import { SessionContext } from './session-context';
import type { SessionContextValue } from './session-context';

/**
 * Loads the authenticated account and backend system info once per session. The account role is
 * the only authorization source: `isAdmin` (users.role = ADMIN) shows the Admin menu.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null);
  const [systemInfo, setSystemInfo] = useState<SystemInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([httpClient.session(), httpClient.systemInfo()])
      .then(([session, info]) => {
        if (!active) return;
        setUser(session.user ?? null);
        setSystemInfo(info);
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

  const reload = useCallback(() => {
    setLoading(true);
    setReloadToken((token) => token + 1);
  }, []);

  const applyUser = useCallback((updated: UserDto) => setUser(updated), []);

  const value = useMemo<SessionContextValue>(
    () => ({
      user,
      systemInfo,
      isAdmin: user?.role === 'ADMIN',
      loading,
      error,
      reload,
      applyUser,
    }),
    [user, systemInfo, loading, error, reload, applyUser],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
