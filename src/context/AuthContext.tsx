import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiUrl, getApiOrigin, readApiJson } from '../utils/apiBase';

export type AppRole =
  | 'visitor'
  | 'individual_user'
  | 'business_supplier'
  | 'analyst'
  | 'reviewer'
  | 'administrator';

export const ROLE_LABELS: Record<AppRole, string> = {
  visitor: 'Visitor',
  individual_user: 'Individual User',
  business_supplier: 'Business / Supplier',
  analyst: 'Analyst',
  reviewer: 'Reviewer',
  administrator: 'Administrator',
};

export interface AuthUser {
  id: string;
  email: string;
  emailVerified: boolean;
  hasPassword: boolean;
  fullName: string;
  phone: string;
  photoUrl: string;
  companyName: string;
  businessCategory: string;
  role: AppRole;
  mfaEnabled: boolean;
  deletionRequestedAt: string | null;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

export interface ConnectedProvider {
  provider: string;
  provider_email: string;
  connected_at: string;
}

export interface AuthConfig {
  googleConfigured: boolean;
  smtpConfigured: boolean;
  needsInitialAdmin: boolean;
  adminPasscodeRequired: boolean;
  googleRedirectUri: string;
  zeroCostMode: boolean;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  backendAvailable: boolean;
  authConfig: AuthConfig | null;
  currentSessionId: string | null;
  connectedProviders: ConnectedProvider[];
  suspiciousEvents7d: number;
  refreshAuth: () => Promise<void>;
  refreshConfig: () => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  setUserDirect: (user: AuthUser | null) => void;
  openGoogleOAuthPopup: (mode: 'login' | 'link') => Promise<{ ok: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export async function apiFetch(url: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'NEXUS-AI');
  return fetch(apiUrl(url), {
    ...init,
    credentials: 'include',
    headers,
  });
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [backendAvailable, setBackendAvailable] = useState(true);
  const [authConfig, setAuthConfig] = useState<AuthConfig | null>(null);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [connectedProviders, setConnectedProviders] = useState<ConnectedProvider[]>([]);
  const [suspiciousEvents7d, setSuspiciousEvents7d] = useState(0);

  const refreshConfig = useCallback(async () => {
    try {
      const resp = await apiFetch('/api/auth/config');
      const contentType = resp.headers.get('content-type') || '';
      if (resp.ok && contentType.includes('application/json')) {
        const data = (await resp.json()) as AuthConfig;
        setAuthConfig(data);
        setBackendAvailable(true);
      } else {
        setBackendAvailable(false);
      }
    } catch {
      setBackendAvailable(false);
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const resp = await apiFetch('/api/auth/me');
      const parsed = await readApiJson<{
        authenticated: boolean;
        user: AuthUser | null;
        currentSessionId?: string;
        connectedProviders?: ConnectedProvider[];
        suspiciousEvents7d?: number;
      }>(resp);
      if (!parsed.ok) {
        if (parsed.isHtmlFallback) setBackendAvailable(false);
        setUser(null);
        setConnectedProviders([]);
        setCurrentSessionId(null);
        setSuspiciousEvents7d(0);
        return;
      }
      const data = parsed.data;
      if (data.authenticated && data.user) {
        setUser(data.user);
        setCurrentSessionId(data.currentSessionId ?? null);
        setConnectedProviders(data.connectedProviders ?? []);
        setSuspiciousEvents7d(data.suspiciousEvents7d ?? 0);
      } else {
        setUser(null);
        setCurrentSessionId(null);
        setConnectedProviders([]);
        setSuspiciousEvents7d(0);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshConfig();
    void refreshAuth();
  }, [refreshConfig, refreshAuth]);

  const logout = useCallback(async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setConnectedProviders([]);
    setCurrentSessionId(null);
    setSuspiciousEvents7d(0);
  }, []);

  const logoutAll = useCallback(async () => {
    await apiFetch('/api/auth/logout-all', { method: 'POST' });
    setUser(null);
    setConnectedProviders([]);
    setCurrentSessionId(null);
    setSuspiciousEvents7d(0);
  }, []);

  const openGoogleOAuthPopup = useCallback(
    async (mode: 'login' | 'link'): Promise<{ ok: boolean; error?: string }> => {
      if (!backendAvailable) {
        return {
          ok: false,
          error:
            'Google Sign-In requires the Node.js auth backend (server.ts). This static Netlify deploy does not have VITE_API_BASE_URL configured.',
        };
      }
      try {
        const resp = await apiFetch(`/api/auth/google/url?mode=${mode}`);
        const parsed = await readApiJson<{ url?: string; error?: string }>(resp);
        if (!parsed.ok || !parsed.data.url) {
          if (!parsed.ok && parsed.isHtmlFallback) setBackendAvailable(false);
          return {
            ok: false,
            error: !parsed.ok ? parsed.error : 'Google OAuth is not configured yet.',
          };
        }

        const popup = window.open(parsed.data.url, 'nexus_google_oauth', 'width=560,height=680');
        if (!popup) {
          return { ok: false, error: 'Popup blocked by browser. Please allow popups for this site.' };
        }

        const allowedOrigins = new Set([window.location.origin, getApiOrigin()]);

        return await new Promise<{ ok: boolean; error?: string }>((resolve) => {
          let settled = false;
          const finish = (outcome: { ok: boolean; error?: string }) => {
            if (settled) return;
            settled = true;
            window.removeEventListener('message', onMessage);
            window.clearInterval(pollTimer);
            resolve(outcome);
          };

          const onMessage = async (event: MessageEvent) => {
            if (!allowedOrigins.has(event.origin)) return;
            if (event.source !== popup) return;
            if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
              await refreshAuth();
              await refreshConfig();
              finish({ ok: true });
            } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
              finish({ ok: false, error: event.data?.error || 'Google sign-in failed.' });
            }
          };

          window.addEventListener('message', onMessage);
          const pollTimer = window.setInterval(async () => {
            if (!popup.closed) return;
            await refreshAuth();
            finish({ ok: false, error: 'Sign-in window closed.' });
          }, 500);
        });
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Google OAuth failed.' };
      }
    },
    [backendAvailable, refreshAuth, refreshConfig]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        backendAvailable,
        authConfig,
        currentSessionId,
        connectedProviders,
        suspiciousEvents7d,
        refreshAuth,
        refreshConfig,
        logout,
        logoutAll,
        setUserDirect: setUser,
        openGoogleOAuthPopup,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
