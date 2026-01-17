"use client";

import { useEffect } from "react";
import { useAuth } from "@/context/AuthContext";

export default function LoginPage() {
  const { isAuthenticated, login } = useAuth();

  useEffect(() => {
    if (isAuthenticated) window.location.href = "/mail";
  }, [isAuthenticated]);

  return (
    <main style={{ padding: 24 }}>
      <h1>Login</h1>
      <button onClick={() => login()} type="button">
        Sign in with Keycloak
      </button>
    </main>
  );
}
