"use client";
import { useEffect } from "react";
import { useAuth } from "@/context/AuthContext";

export default function LoginPage() {
  const { isAuthenticated, isLoading, login } = useAuth();

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      void login();
    }
  }, [isAuthenticated, isLoading, login]);

  return (
    <main style={{ padding: 24 }}>
      Redirecting to Keycloak…
    </main>
  );
}
