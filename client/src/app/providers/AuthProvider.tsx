import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { applySession, refreshSession, setSessionListener } from '../../lib/axios';
import { authService } from '../../features/authentication/services/authService';
import type { User } from '../../features/authentication/schemas/authSchema';
type Context = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};
export const AuthContext = createContext<Context | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null),
    [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    const detach = setSessionListener((session) => {
      if (alive) setUser(session?.user ?? null);
    });
    void refreshSession()
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
      detach();
    };
  }, []);
  const login = useCallback(
    async (email: string, password: string) =>
      applySession(await authService.login({ email, password })),
    []
  );
  const register = useCallback(
    async (name: string, email: string, password: string) =>
      applySession(await authService.register({ name, email, password })),
    []
  );
  const logout = useCallback(async () => {
    await authService.logout();
    applySession(null);
  }, []);
  const value = useMemo(
    () => ({ user, loading, login, register, logout }),
    [user, loading, login, register, logout]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
