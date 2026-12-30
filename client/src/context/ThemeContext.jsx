import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { authService } from '../services/authService';

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const { user, updateUserState } = useAuth();
  const [theme, setThemeState] = useState('light');

  // Sync theme from authenticated user's MongoDB preferences
  useEffect(() => {
    const preferred = user?.preferences?.theme;
    if (preferred === 'dark' || preferred === 'light') {
      setThemeState(preferred);
    }
  }, [user?.preferences?.theme]);

  // Apply data-theme attribute onto <html>
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const setTheme = useCallback(
    async (nextTheme) => {
      if (nextTheme !== 'light' && nextTheme !== 'dark') return;
      setThemeState(nextTheme);
      document.documentElement.dataset.theme = nextTheme;

      if (user) {
        try {
          const res = await authService.updateProfile({
            preferences: { theme: nextTheme },
          });
          if (res?.data?.user) {
            updateUserState(res.data.user);
          }
        } catch {
          // Keep visual theme applied even if transient network issue occurs
        }
      }
    },
    [user, updateUserState]
  );

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme, isDark: theme === 'dark' }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
