import { createContext, useContext } from 'react';
import type { SystemInfo, UserDto } from '@/api/contracts';

export interface SessionContextValue {
  user: UserDto | null;
  systemInfo: SystemInfo | null;
  /** True only for platform administrators (users.role = ADMIN — persona 2). */
  isAdmin: boolean;
  loading: boolean;
  error: string | null;
  reload: () => void;
  applyUser: (updated: UserDto) => void;
}

export const SessionContext = createContext<SessionContextValue | null>(null);

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>');
  return ctx;
}
