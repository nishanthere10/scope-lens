"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LensLogo } from "@/components/LensLogo";
import {
  AuthProviders,
  DASHBOARD_PATH,
  fetchProviders,
  oauthStartUrl,
  requestMagicLink,
  verifyMagicLink,
} from "@/lib/auth";

type Phase = "idle" | "sending" | "sent" | "verifying";

/**
 * Sign-in surface: a magic link by email, or an OAuth provider.
 *
 * The link in the email opens this page with `?token=...`; the token is
 * redeemed automatically and the user is moved on to their projects.
 */
export function LoginPanel() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [debugLink, setDebugLink] = useState<string | null>(null);
  const [providers, setProviders] = useState<AuthProviders | null>(null);

  // A magic link lands back here with ?token=... - redeem it straight away.
  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) return;

    setPhase("verifying");
    setError("");
    verifyMagicLink(token)
      .then(() => router.replace(DASHBOARD_PATH))
      .catch(() => {
        setPhase("idle");
        setError("That sign-in link is invalid or has expired. Request a new one below.");
      });
  }, [router]);

  useEffect(() => {
    fetchProviders()
      .then(setProviders)
      .catch(() => undefined);
  }, []);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setStatus("");
    setDebugLink(null);
    setPhase("sending");
    try {
      const result = await requestMagicLink(email.trim());
      setPhase("sent");
      setStatus(
        `Check ${email.trim()} for a sign-in link. It expires in ${Math.max(1, Math.round(result.expires_in / 60))} minutes.`,
      );
      setDebugLink(result.debug_link ?? null);
    } catch (err) {
      setPhase("idle");
      setError(err instanceof Error ? err.message : "Could not send the sign-in link.");
    }
  };

  const startOAuth = (provider: string) => {
    window.location.href = oauthStartUrl(provider);
  };

  const busy = phase === "sending" || phase === "verifying";
  const oauthReady = providers?.oauth ?? {};

  return (
    <main className="auth-shell" id="main">
      <section className="auth-card" aria-labelledby="auth-title">
        <div className="auth-brand">
          <span className="auth-brand-disc" aria-hidden="true">
            <LensLogo />
          </span>
          <span className="auth-brand-name">ScopeLens</span>
        </div>

        <h1 className="auth-title" id="auth-title">
          Sign in
        </h1>
        <p className="auth-sub">
          One account for your briefs, your projects and every version you have saved.
        </p>

        {error ? (
          <p className="auth-alert" role="alert">
            {error}
          </p>
        ) : null}

        {phase === "verifying" ? (
          <p className="auth-status" role="status">
            Signing you in…
          </p>
        ) : null}

        {status ? (
          <p className="auth-status" role="status">
            {status}
          </p>
        ) : null}

        {debugLink ? (
          <p className="auth-debug">
            <span>No mail provider configured on this deployment, so here is the link directly:</span>{" "}
            <a href={debugLink}>Open the sign-in link</a>
          </p>
        ) : null}

        <form className="auth-form" onSubmit={onSubmit}>
          <label className="auth-label" htmlFor="auth-email">
            Work email
          </label>
          <input
            className="auth-input"
            id="auth-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@agency.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={busy}
          />
          <button className="auth-submit pressable" type="submit" disabled={busy}>
            {phase === "sending" ? "Sending…" : "Email me a sign-in link"}
          </button>
        </form>

        {providers && (oauthReady.google || oauthReady.github) ? (
          <>
            <div className="auth-divider">
              <span>or</span>
            </div>
            <div className="auth-oauth">
              {oauthReady.google ? (
                <button className="auth-oauth-btn pressable" type="button" onClick={() => startOAuth("google")}>
                  Continue with Google
                </button>
              ) : null}
              {oauthReady.github ? (
                <button className="auth-oauth-btn pressable" type="button" onClick={() => startOAuth("github")}>
                  Continue with GitHub
                </button>
              ) : null}
            </div>
          </>
        ) : null}

        {providers && !providers.magic_link && !oauthReady.google && !oauthReady.github ? (
          <p className="auth-note">
            No sign-in method is configured on this deployment yet. Set a mail provider or an OAuth
            client to enable sign-in.
          </p>
        ) : null}

        <p className="auth-note">
          No password. The link signs you in once and expires in 15 minutes.
        </p>
      </section>
    </main>
  );
}
