/**
 * Client-side session handling.
 *
 * The access token lives in memory only and the refresh token in
 * localStorage. `authFetch` attaches the access token and, on a 401,
 * rotates the session once and replays the request.
 *
 * The API is the security boundary - this module is convenience, not
 * enforcement. A user who clears localStorage simply has to sign in again.
 */

import { API_BASE } from "./api";

export interface AuthUser {
  id: string;
  email: string;
  email_verified: boolean;
  display_name: string | null;
  provider: string;
}

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user: AuthUser;
}

export interface AuthProviders {
  magic_link: boolean;
  oauth: Record<string, boolean>;
}

export interface MagicLinkResult {
  status: string;
  expires_in: number;
  /** Only present outside production, where no mail provider is wired up. */
  debug_link?: string | null;
}

/** Where a signed-in user lands. */
export const DASHBOARD_PATH = "/app/dashboard";

const REFRESH_KEY = "scopelens.refresh_token";

let accessToken: string | null = null;
let refreshInFlight: Promise<TokenPair | null> | null = null;

function storage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    // Private browsing can refuse storage entirely.
    return null;
  }
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function getRefreshToken(): string | null {
  return storage()?.getItem(REFRESH_KEY) ?? null;
}

export function setSession(access: string, refresh: string): void {
  accessToken = access;
  storage()?.setItem(REFRESH_KEY, refresh);
}

export function clearSession(): void {
  accessToken = null;
  storage()?.removeItem(REFRESH_KEY);
}

/** True when a refresh token is stored, i.e. the user can be signed in. */
export function hasStoredSession(): boolean {
  return getRefreshToken() !== null;
}

async function readError(response: Response, fallback: string): Promise<string> {
  const body = await response.json().catch(() => null);
  if (body && typeof body.detail === "string") return body.detail;
  return fallback;
}

export async function fetchProviders(): Promise<AuthProviders> {
  const response = await fetch(`${API_BASE}/auth/providers`);
  if (!response.ok) throw new Error(await readError(response, "Could not load sign-in options"));
  return (await response.json()) as AuthProviders;
}

export async function requestMagicLink(email: string): Promise<MagicLinkResult> {
  const response = await fetch(`${API_BASE}/auth/magic-link/request`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  if (!response.ok) throw new Error(await readError(response, "Could not send the sign-in link"));
  return (await response.json()) as MagicLinkResult;
}

export async function verifyMagicLink(token: string): Promise<TokenPair> {
  const response = await fetch(`${API_BASE}/auth/magic-link/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
  if (!response.ok) throw new Error(await readError(response, "That sign-in link is invalid or has expired"));
  const pair = (await response.json()) as TokenPair;
  setSession(pair.access_token, pair.refresh_token);
  return pair;
}

/**
 * Trade the stored refresh token for a new session.
 *
 * Concurrent callers share one request, so a burst of 401s cannot rotate
 * the token several times and strand the client.
 */
export async function refreshSession(): Promise<TokenPair | null> {
  const stored = getRefreshToken();
  if (!stored) return null;
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const response = await fetch(`${API_BASE}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: stored }),
      });
      if (!response.ok) {
        clearSession();
        return null;
      }
      const pair = (await response.json()) as TokenPair;
      setSession(pair.access_token, pair.refresh_token);
      return pair;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

export async function fetchMe(): Promise<AuthUser | null> {
  const response = await authFetch(`${API_BASE}/auth/me`);
  if (!response.ok) return null;
  return (await response.json()) as AuthUser;
}

export async function signOut(): Promise<void> {
  const stored = getRefreshToken();
  if (stored) {
    try {
      await fetch(`${API_BASE}/auth/logout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: stored }),
      });
    } catch {
      // The local session is cleared either way.
    }
  }
  clearSession();
}

function withAuth(init: RequestInit, token: string | null): RequestInit {
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return { ...init, headers };
}

/**
 * Fetch with the access token attached.
 *
 * A 401 triggers one refresh-and-retry; a second 401 is handed back to the
 * caller so the UI can send the user to sign in.
 */
export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const first = await fetch(input, withAuth(init, accessToken));
  if (first.status !== 401) return first;

  const refreshed = await refreshSession();
  if (!refreshed) return first;
  return fetch(input, withAuth(init, refreshed.access_token));
}

/** The URL that starts the OAuth round trip for a provider. */
export function oauthStartUrl(provider: string): string {
  return `${API_BASE}/auth/oauth/${encodeURIComponent(provider)}`;
}
