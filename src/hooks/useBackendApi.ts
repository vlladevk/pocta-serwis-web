"use client";

import { useMemo } from "react";
import { createBackendApi } from "@/api/backendApi";
import { useAuth } from "@/context/AuthContext";

export function useBackendApi() {
  const { getToken } = useAuth();

  return useMemo(() => {
    return createBackendApi({
      baseUrl: process.env.NEXT_PUBLIC_API_BASE_URL,
      getToken,
    });
  }, [getToken]);
}
