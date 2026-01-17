"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { TokenResponse } from "@/types/types";

const KEYCLOAK_URL = "http://localhost:9080/realms/pocta-serwis";
const CLIENT_ID = "pocta-serwis";
const REDIRECT_URI = "http://localhost:8080"; // your frontend origin

type AuthState = {
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;

  login: () => Promise<void>;
  logout: () => void;

  /** Returns a valid access token (refreshes if needed) */
  getToken: () => Promise<string | null>;

  /** Legacy helper (optional) */
  callBackend: (url: string, init?: RequestInit) => Promise<string>;
};

const AuthContext = createContext<AuthState | null>(null);

function decodeJwtPayload(token: string): any {
  // NOTE: This is minimal and not validating signatures; it is only for exp.
  const base64Url = token.split(".")[1];
  const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
  const json = decodeURIComponent(
    atob(base64)
      .split("")
      .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
      .join("")
  );
  return JSON.parse(json);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const clearSession = useCallback(() => {
    setToken(null);
    setRefreshToken(null);

    sessionStorage.removeItem("access_token");
    sessionStorage.removeItem("refresh_token");
    sessionStorage.removeItem("pkce_verifier");
    sessionStorage.removeItem("pkce_challenge");
  }, []);

  const applyTokenResponse = useCallback((data: TokenResponse) => {
    const access = data.access_token as string;
    const refresh = data.refresh_token as string | undefined;

    setToken(access);
    sessionStorage.setItem("access_token", access);

    if (refresh) {
      setRefreshToken(refresh);
      sessionStorage.setItem("refresh_token", refresh);
    }
  }, []);

  const refreshAccessToken = useCallback(async () => {
    const rTok = sessionStorage.getItem("refresh_token") ?? refreshToken;
    if (!rTok) {
      clearSession();
      return null;
    }

    const body = new URLSearchParams({
      grant_type: "refresh_token",
      client_id: CLIENT_ID,
      refresh_token: rTok,
    });

    const r = await fetch(`${KEYCLOAK_URL}/protocol/openid-connect/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });

    const data = await r.json().catch(() => null);
    if (!r.ok || !data?.access_token) {
      clearSession();
      return null;
    }

    applyTokenResponse(data);
    return data.access_token as string;
  }, [applyTokenResponse, clearSession, refreshToken]);

  const exchangeCode = useCallback(
    async (code: string, verifier: string) => {
      const body = new URLSearchParams({
        grant_type: "authorization_code",
        client_id: CLIENT_ID,
        redirect_uri: REDIRECT_URI,
        code,
        code_verifier: verifier,
      });

      const r = await fetch(`${KEYCLOAK_URL}/protocol/openid-connect/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
      });

      const data = await r.json();
      if (!r.ok) throw new Error("PKCE code exchange failed");

      sessionStorage.removeItem("pkce_verifier");
      sessionStorage.removeItem("pkce_challenge");
      applyTokenResponse(data);
    },
    [applyTokenResponse]
  );

  const ensureFreshToken = useCallback(async () => {
    const t = sessionStorage.getItem("access_token") ?? token;
    if (!t) return null;

    let payload: any;
    try {
      payload = decodeJwtPayload(t);
    } catch {
      // Token is malformed, force refresh
      return refreshAccessToken();
    }

    const expMs = Number(payload?.exp) * 1000;
    const now = Date.now();

    // If expired or expiring soon, refresh.
    if (!expMs || expMs <= now + 15000) {
      return refreshAccessToken();
    }

    return t;
  }, [refreshAccessToken, token]);

  const getToken = useCallback(async () => {
    return ensureFreshToken();
  }, [ensureFreshToken]);

  const generatePkce = useCallback(async () => {
    const a = new Uint8Array(32);
    crypto.getRandomValues(a);

    const v = btoa(String.fromCharCode(...a))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v));
    const challenge = btoa(String.fromCharCode(...new Uint8Array(hash)))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

    sessionStorage.setItem("pkce_verifier", v);
    sessionStorage.setItem("pkce_challenge", challenge);

    return challenge;
  }, []);

  const login = useCallback(async () => {
    const challenge = await generatePkce();
    const url =
      `${KEYCLOAK_URL}/protocol/openid-connect/auth` +
      `?client_id=${CLIENT_ID}` +
      `&response_type=code` +
      `&redirect_uri=${encodeURIComponent(REDIRECT_URI)}` +
      `&code_challenge=${challenge}` +
      `&code_challenge_method=S256`;

    window.location.href = url;
  }, [generatePkce]);

  const logout = useCallback(() => {
    // Clear local session first.
    clearSession();

    // Redirect to Keycloak end-session.
    // post_logout_redirect_uri must be allowed in Keycloak client config.
    const url =
      `${KEYCLOAK_URL}/protocol/openid-connect/logout` +
      `?client_id=${CLIENT_ID}` +
      `&post_logout_redirect_uri=${encodeURIComponent(REDIRECT_URI)}`;

    window.location.href = url;
  }, [clearSession]);

  const callBackend = useCallback(
    async (url: string, init?: RequestInit) => {
      let t = await ensureFreshToken();
      if (!t) throw new Error("No token");

      let res = await fetch(url, {
        ...(init ?? {}),
        headers: {
          ...(init?.headers ?? {}),
          Authorization: `Bearer ${t}`,
        },
      });

      if (res.status !== 401) return res.text();

      t = await refreshAccessToken();
      if (!t) throw new Error("Unauthorized (refresh failed)");

      res = await fetch(url, {
        ...(init ?? {}),
        headers: {
          ...(init?.headers ?? {}),
          Authorization: `Bearer ${t}`,
        },
      });

      if (!res.ok) throw new Error("Unauthorized after refresh attempt");
      return res.text();
    },
    [ensureFreshToken, refreshAccessToken]
  );

  useEffect(() => {
    const init = async () => {
      try {
        const storedToken = sessionStorage.getItem("access_token");
        const storedRefresh = sessionStorage.getItem("refresh_token");

        if (storedToken) setToken(storedToken);
        if (storedRefresh) setRefreshToken(storedRefresh);

        const url = new URL(window.location.href);
        const code = url.searchParams.get("code");
        const verifier = sessionStorage.getItem("pkce_verifier");

        if (code && verifier) {
          await exchangeCode(code, verifier);
          window.history.replaceState({}, document.title, "/mail");
        }
      } finally {
        setIsLoading(false);
      }
    };

    void init();
  }, [exchangeCode]);

  const value = useMemo<AuthState>(() => {
    return {
      token,
      isAuthenticated: !!token,
      isLoading,
      login,
      logout,
      getToken,
      callBackend,
    };
  }, [token, isLoading, login, logout, getToken, callBackend]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
