import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { api, ApiError } from './api';
import type { User } from './types';
type AuthContextValue = { user: User | null; loading: boolean; error: Error | null; retry: () => void; login: (username: string, password: string) => Promise<User>; logout: () => Promise<void> };
const AuthContext = createContext<AuthContextValue | null>(null);
async function setIdentity(client: QueryClient, user: User | null) {
  await client.cancelQueries();
  // Preserve the active authentication query and its observers during identity changes.
  client.removeQueries({ predicate: query => query.queryKey[0] !== '/auth/me' });
  client.setQueryData(['/auth/me'], user);
}
export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const query = useQuery<User | null>({ queryKey: ['/auth/me'], queryFn: async () => {
    try { return await api<User>('/auth/me'); } catch (error) { if (error instanceof ApiError && error.status === 401) return null; throw error; }
  }, retry: false, staleTime: 60000 });
  useEffect(() => {
    const expired = () => { void setIdentity(client, null); };
    window.addEventListener('auth:expired', expired);
    return () => window.removeEventListener('auth:expired', expired);
  }, [client]);
  const login = async (username: string, password: string) => {
    const user = await api<User>('/auth/login', { method: 'POST', body: { username, password } });
    await setIdentity(client, user); return user;
  };
  const logout = async () => { await api('/auth/logout', { method: 'POST', body: {} }); await setIdentity(client, null); };
  return <AuthContext.Provider value={{ user: query.data ?? null, loading: query.isPending, error: query.error, retry: () => void query.refetch(), login, logout }}>{children}</AuthContext.Provider>;
}
export function useAuth() { const auth = useContext(AuthContext); if (!auth) throw new Error('AuthProvider is required.'); return auth; }
