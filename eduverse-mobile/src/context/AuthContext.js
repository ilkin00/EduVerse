import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, tokens, setLogoutHandler } from '../lib/api';
import { unregisterPush } from '../lib/push';

const Ctx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const me = await api.get('/auth/me');
    setUser(me);
    return me;
  }, []);

  useEffect(() => {
    setLogoutHandler(() => setUser(null));
    (async () => {
      await tokens.load();
      if (tokens.access || tokens.refresh) {
        try {
          await refreshUser();
        } catch (e) {
          // Sunucuya ulaşılamıyorsa oturumu silme: sadece giriş ekranına dön.
          if (e && e.status === 401) await tokens.clear();
          setUser(null);
        }
      }
      setLoading(false);
    })();
    return () => setLogoutHandler(null);
  }, [refreshUser]);

  const login = useCallback(async (username, password) => {
    const res = await api.login(username, password);
    await tokens.set(res.access_token, res.refresh_token);
    await refreshUser();
  }, [refreshUser]);

  const register = useCallback(async (data) => {
    await api.post('/auth/register', data);
    await login(data.username, data.password);
  }, [login]);

  const logout = useCallback(async () => {
    await unregisterPush();
    const rt = tokens.refresh;
    try {
      if (rt) await api.post('/auth/logout', undefined, { refresh_token: rt });
    } catch (e) { /* ignore */ }
    await tokens.clear();
    setUser(null);
  }, []);

  /** Token'ları temizleyip giriş ekranına döner (şifre değişimi / hesap silme sonrası). */
  const forceLogout = useCallback(async () => {
    await tokens.clear();
    setUser(null);
  }, []);

  return (
    <Ctx.Provider value={{ user, loading, login, register, logout, forceLogout, refreshUser, setUser }}>
      {children}
    </Ctx.Provider>
  );
}

export const useAuth = () => useContext(Ctx);
