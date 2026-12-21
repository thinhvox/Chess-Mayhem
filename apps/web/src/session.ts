import type { UserView } from '@chess/shared';
import { createContext, useContext } from 'react';

export interface Session {
  readonly user: UserView | null;
  setUser(user: UserView | null): void;
}

export const SessionContext = createContext<Session>({ user: null, setUser: () => undefined });
export const useSession = (): Session => useContext(SessionContext);

const AFTER_LOGIN = 'chess.afterLogin';

/** Remembers where to go after logging in (e.g. an invitation link). */
export function rememberTarget(hash: string): void {
  sessionStorage.setItem(AFTER_LOGIN, hash);
}

export function takeTarget(): string | null {
  const hash = sessionStorage.getItem(AFTER_LOGIN);
  sessionStorage.removeItem(AFTER_LOGIN);
  return hash;
}
