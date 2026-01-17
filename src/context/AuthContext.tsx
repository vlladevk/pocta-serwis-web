"use client";
import { TokenResponse } from "@/type/types";
import React, { createContext, useContext, useEffect, useState, useCallback } from "react";

const KEYCLOAK_URL = "http://localhost:9080/realms/pocta-serwis";
const CLIENT_ID = "pocta-serwis";
const REDIRECT_URI = "http://localhost:3000";

type AuthState = {
  token: string | null;
  login: () => void;
  logout: () => void;
  callBackend: (url: string) => Promise<string>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);

  const logout = useCallback(() => {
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
    if (!refreshToken) {
      logout();
      return;
    }

    try {
      const body = new URLSearchParams({
        grant_type: "refresh_token",
        client_id: CLIENT_ID,
        refresh_token: refreshToken,
      });

      const r = await fetch(`${KEYCLOAK_URL}/protocol/openid-connect/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
      });

      const data = await r.json();
      if (!r.ok) {
        logout();
        return;
      }

      applyTokenResponse(data);
    } catch {
      logout();
    }
  }, [refreshToken, logout, applyTokenResponse]);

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
      if (!r.ok) {
        throw new Error("PKCE code exchange failed");
      }
      sessionStorage.removeItem("pkce_verifier");
      sessionStorage.removeItem("pkce_challenge");
      applyTokenResponse(data);
    },
    [applyTokenResponse]
  );
  const ensureFreshToken = useCallback(async () => {
    if (!token) return null;

    const payload = JSON.parse(atob(token.split(".")[1]));
    const expMs = payload.exp * 1000;
    const now = Date.now();

    if (expMs < now) {
      await refreshAccessToken();
      return sessionStorage.getItem("access_token");
    }

    if (expMs - now < 15000) {
      await refreshAccessToken();
      return sessionStorage.getItem("access_token");
    }

    return token;
  }, [token, refreshAccessToken]);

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

  const callBackend = useCallback(
    async (url: string) => {

      let tokenToUse = await ensureFreshToken();
      if (!tokenToUse) throw new Error("Нет токена");


      let res;
      try {
        res = await fetch(url, {
          headers: { Authorization: `Bearer ${tokenToUse}` },
        });
      } catch {
        throw new Error("Network error");
      }
      if (res.status !== 401) {
        return res.text();
      }

      await refreshAccessToken();

      tokenToUse = sessionStorage.getItem("access_token");
      if (!tokenToUse) throw new Error("Token lost after refresh");
      try {
        res = await fetch(url, {
          headers: { Authorization: `Bearer ${tokenToUse}` },
        });
      } catch {
        throw new Error("Network error after refresh");
      }

      if (res.ok) {
        return res.text();
      }
      throw new Error("Unauthorized after refresh attempt");
    },
    [ensureFreshToken, refreshAccessToken]
  );

  useEffect(() => {
    const init = async () => {
      const storedToken = sessionStorage.getItem("access_token");
      const storedRefresh = sessionStorage.getItem("refresh_token");

      if (storedToken) setToken(storedToken);
      if (storedRefresh) setRefreshToken(storedRefresh);

      const url = new URL(window.location.href);
      const code = url.searchParams.get("code");
      const verifier = sessionStorage.getItem("pkce_verifier");

      if (code && verifier) {
        await exchangeCode(code, verifier);
        window.history.replaceState({}, document.title, "/");
      }
    };

    void init();
  }, [exchangeCode]);

  return (
    <AuthContext.Provider value={{ token, login, logout, callBackend }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
