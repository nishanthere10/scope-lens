"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DASHBOARD_PATH, setSession } from "@/lib/auth";

/**
 * Landing point for the OAuth round trip.
 *
 * The API hands the tokens back in the URL fragment, which browsers never
 * send to a server, so they stay out of request logs and referrers. They
 * are moved into the session store and the fragment is wiped from the URL.
 */
export function AuthCallbackPanel() {
  const router = useRouter();
  const [error, setError] = useState("");

  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const accessToken = fragment.get("access_token");
    const refreshToken = fragment.get("refresh_token");

    if (!accessToken || !refreshToken) {
      setError("The sign-in response was incomplete. Please try again.");
      return;
    }

    setSession(accessToken, refreshToken);
    // Drop the tokens from the address bar and the history entry.
    window.history.replaceState(null, "", window.location.pathname);
    router.replace(DASHBOARD_PATH);
  }, [router]);

  return (
    <main className="auth-shell" id="main">
      <section className="auth-card" aria-labelledby="auth-callback-title">
        <h1 className="auth-title" id="auth-callback-title">
          Signing you in
        </h1>
        {error ? (
          <p className="auth-alert" role="alert">
            {error}
          </p>
        ) : (
          <p className="auth-status" role="status">
            One moment…
          </p>
        )}
        {error ? (
          <p className="auth-note">
            <a href="/login">Back to sign in</a>
          </p>
        ) : null}
      </section>
    </main>
  );
}
