import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AuthContext } from './AuthContext';
import { workspaceApi } from '../api/workspaceApi';
import { settingsApi } from '../api/settingsApi';

export const WorkspaceContext = createContext(null);

export function WorkspaceProvider({ children }) {
  const auth = useContext(AuthContext);
  const [settings, setSettings] = useState(null);

  const loadSettings = useCallback(async () => {
    if (auth?.status !== 'authed') return;
    try {
      const data = await settingsApi.get();
      setSettings(data.settings);
    } catch {
      /* non-fatal */
    }
  }, [auth?.status]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const value = useMemo(
    () => ({
      workspace: auth?.workspace || null,
      role: auth?.role || null,
      settings,
      refreshSettings: loadSettings,
      setSettings,
    }),
    [auth?.workspace, auth?.role, settings, loadSettings]
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

// re-export so workspaceApi can be reached without import churn in pages
export { workspaceApi };
