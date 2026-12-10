import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import { api, tokens } from '../lib/api';
import type { User } from '../lib/types';

interface AuthState {
  user: User | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<User>;
  register: (data: RegisterData) => Promise<RegisterResult>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<User>;
  /** Giriş/kayıttan sonra gidilecek yer (ör. ödeme sayfası) */
  afterAuth: string | null;
  setAfterAuth: (p: string | null) => void;
  setUser: (u: User | null) => void;
}

export interface RegisterData {
  email: string; username: string; full_name?: string; password: string;
  plan?: string; period?: string; promo_code?: string;
}
export interface RegisterResult {
  payment_required: boolean;
  payment_id?: string | null;
  plan?: string;
  user: User;
}

const Ctx = createContext<AuthState>(null as any);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [afterAuth, setAfterAuth] = useState<string | null>(null);

  const refreshUser = useCallback(async () => {
    const me = await api.get<User>('/auth/me');
    setUser(me);
    return me;
  }, []);

  useEffect(() => {
    (async () => {
      if (tokens.access || tokens.refresh) {
        try { await refreshUser(); } catch { tokens.clear(); setUser(null); }
      }
      setLoading(false);
    })();
    const onLogout = () => setUser(null);
    window.addEventListener('ev:logout', onLogout);
    return () => window.removeEventListener('ev:logout', onLogout);
  }, [refreshUser]);

  const login = useCallback(async (username: string, password: string) => {
    const res = await api.login(username, password);
    tokens.set(res.access_token, res.refresh_token);
    return await refreshUser();
  }, [refreshUser]);

  const register = useCallback(async (data: RegisterData): Promise<RegisterResult> => {
    const res: any = await api.post('/auth/register', data);
    const pay = !!res?.payment_required && !!res?.payment_id;
    // Public sayfası girişten sonra '/' yerine ödeme sayfasına yönlendirsin
    if (pay) setAfterAuth(`/pay/${res.payment_id}`);
    const user = await login(data.username, data.password);
    return { payment_required: pay, payment_id: res?.payment_id, plan: res?.plan, user };
  }, [login]);

  const logout = useCallback(async () => {
    const rt = tokens.refresh;
    try { if (rt) await api.post('/auth/logout', undefined, { refresh_token: rt }); } catch { /* ignore */ }
    tokens.clear();
    setUser(null);
  }, []);

  return <Ctx.Provider value={{ user, loading, login, register, logout, refreshUser, setUser, afterAuth, setAfterAuth }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
