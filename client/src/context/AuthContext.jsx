import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/authApi';
import { setToken, getToken } from '../api/axios';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [workspace, setWorkspace] = useState(null);
  const [role, setRole] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | authed | guest

  const bootstrap = useCallback(async () => {
    if (!getToken()) {
      setStatus('guest');
      return;
    }
    try {
      const data = await authApi.me();
      setUser(data.user);
      setWorkspace(data.workspace);
      setRole(data.role);
      setStatus('authed');
    } catch {
      setToken(null);
      setStatus('guest');
    }
  }, []);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const applySession = (data) => {
    setToken(data.token);
    setUser(data.user);
    setWorkspace(data.workspace);
    setRole(data.role);
    setStatus('authed');
  };

  const login = async (creds) => {
    const data = await authApi.login(creds);
    applySession(data);
    return data;
  };

  const register = async (payload) => {
    const data = await authApi.register(payload);
    applySession(data);
    return data;
  };

  const logout = useCallback(() => {
    authApi.logout().catch(() => {});
    setToken(null);
    setUser(null);
    setWorkspace(null);
    setRole(null);
    setStatus('guest');
  }, []);

  const value = useMemo(
    () => ({ user, workspace, role, status, login, register, logout, refresh: bootstrap, setWorkspace }),
    [user, workspace, role, status, logout, bootstrap]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
