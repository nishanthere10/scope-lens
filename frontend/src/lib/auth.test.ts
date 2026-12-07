import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  authFetch,
  clearSession,
  getAccessToken,
  getRefreshToken,
  refreshSession,
  setSession,
  signOut,
} from "./auth";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("auth session", () => {
  beforeEach(() => {
    clearSession();
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it("keeps the access token in memory and the refresh token in storage", () => {
    setSession("access-1", "refresh-1");
    expect(getAccessToken()).toBe("access-1");
    expect(getRefreshToken()).toBe("refresh-1");
  });

  it("attaches the access token to requests", async () => {
    setSession("access-1", "refresh-1");
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    await authFetch(`${API_BASE}/projects`);

    const headers = fetchMock.mock.calls[0][1].headers as Headers;
    expect(headers.get("Authorization")).toBe("Bearer access-1");
  });

  it("refreshes once on a 401 and replays the request", async () => {
    setSession("access-1", "refresh-1");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ detail: "expired" }, 401))
      .mockResolvedValueOnce(jsonResponse({ access_token: "access-2", refresh_token: "refresh-2" }))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await authFetch(`${API_BASE}/projects`);

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    const retryHeaders = fetchMock.mock.calls[2][1].headers as Headers;
    expect(retryHeaders.get("Authorization")).toBe("Bearer access-2");
    expect(getRefreshToken()).toBe("refresh-2");
  });

  it("does not retry when there is no session to refresh", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ detail: "expired" }, 401));
    vi.stubGlobal("fetch", fetchMock);

    const response = await authFetch(`${API_BASE}/projects`);

    expect(response.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("shares one refresh between concurrent requests", async () => {
    setSession("access-1", "refresh-1");
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.endsWith("/auth/refresh")) {
        return Promise.resolve(jsonResponse({ access_token: "access-2", refresh_token: "refresh-2" }));
      }
      return Promise.resolve(jsonResponse({ detail: "expired" }, 401));
    });
    vi.stubGlobal("fetch", fetchMock);

    await Promise.all([authFetch(`${API_BASE}/projects`), authFetch(`${API_BASE}/other`)]);

    const refreshCalls = fetchMock.mock.calls.filter((call) => String(call[0]).endsWith("/auth/refresh"));
    expect(refreshCalls).toHaveLength(1);
  });

  it("clears the session when the refresh is rejected", async () => {
    setSession("access-1", "refresh-1");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ detail: "revoked" }, 401)),
    );

    const pair = await refreshSession();

    expect(pair).toBeNull();
    expect(getRefreshToken()).toBeNull();
    expect(getAccessToken()).toBeNull();
  });

  it("revokes the refresh token on sign out", async () => {
    setSession("access-1", "refresh-1");
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    await signOut();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(getRefreshToken()).toBeNull();
    expect(getAccessToken()).toBeNull();
  });

  it("clears the local session even when the sign-out call fails", async () => {
    setSession("access-1", "refresh-1");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("offline")),
    );

    await signOut();

    expect(getRefreshToken()).toBeNull();
  });
});
