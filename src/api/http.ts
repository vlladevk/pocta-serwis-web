// src/api/http.ts

import type { ApiErrorResponse } from "@/types/mail";

/** Configure your backend base URL here or via env */
const DEFAULT_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8081";

export class ApiError extends Error {
  public readonly status: number;
  public readonly payload?: ApiErrorResponse | unknown;

  constructor(message: string, status: number, payload?: ApiErrorResponse | unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.payload = payload;
  }
}

export type TokenProvider = () => Promise<string | null>;

/**
 * Minimal API client wrapper.
 * - Adds Authorization header when token exists
 * - Parses JSON when possible
 * - Throws ApiError with backend payload if present
 */
export function createApiClient(opts: { baseUrl?: string; getToken: TokenProvider }) {
  const baseUrl = (opts.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");

  async function apiFetch<T>(
    path: string,
    init: RequestInit & { json?: unknown } = {}
  ): Promise<T> {
    const url = path.startsWith("http") ? path : `${baseUrl}${path.startsWith("/") ? "" : "/"}${path}`;

    const token = await opts.getToken();

    const headers = new Headers(init.headers);
    // Default headers
    if (!headers.has("Accept")) headers.set("Accept", "application/json");

    // JSON helper
    let body = init.body;
    if (init.json !== undefined) {
      if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
      body = JSON.stringify(init.json);
    }

    if (token) headers.set("Authorization", `Bearer ${token}`);

    const res = await fetch(url, { ...init, headers, body });

    const contentType = res.headers.get("content-type") ?? "";
    const isJson = contentType.includes("application/json");

    if (!res.ok) {
      let payload: unknown = undefined;
      try {
        payload = isJson ? await res.json() : await res.text();
      } catch {
        // ignore parse errors
      }

      // Try to map backend standard error
      const msg =
        (payload && typeof payload === "object" && "message" in payload && String((payload as any).message)) ||
        `Request failed with status ${res.status}`;

      throw new ApiError(msg, res.status, payload);
    }

    // No content
    if (res.status === 204) return undefined as T;

    if (isJson) return (await res.json()) as T;

    // Fallback for non-json responses
    return (await res.text()) as unknown as T;
  }

  /**
   * Raw fetch, used for presigned URL uploads/downloads.
   * It does not prepend baseUrl unless path is relative.
   */
  async function rawFetch(input: string, init?: RequestInit): Promise<Response> {
    const url = input.startsWith("http") ? input : `${baseUrl}${input.startsWith("/") ? "" : "/"}${input}`;
    return fetch(url, init);
  }

  return { apiFetch, rawFetch, baseUrl };
}
