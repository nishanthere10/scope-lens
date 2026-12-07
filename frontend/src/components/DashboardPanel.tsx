"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthUser, fetchMe, signOut } from "@/lib/auth";

/**
 * The signed-in landing surface.
 *
 * It confirms who is signed in and offers the way out. The project grid
 * lives here too once the projects API is in place.
 */
export function DashboardPanel() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchMe()
      .then((me) => {
        if (cancelled) return;
        if (!me) {
          router.replace("/login");
          return;
        }
        setUser(me);
      })
      .finally(() => {
        if (!cancelled) setChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  const onSignOut = async () => {
    await signOut();
    router.replace("/login");
  };

  if (!checked) {
    return (
      <main className="auth-shell" id="main">
        <section className="auth-card">
          <p className="auth-status" role="status">
            Loading your account…
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="auth-shell" id="main">
      <section className="auth-card" aria-labelledby="dashboard-title">
        <h1 className="auth-title" id="dashboard-title">
          Your workspace
        </h1>
        {user ? (
          <p className="auth-sub">
            Signed in as <strong>{user.email}</strong>
            {user.display_name ? ` (${user.display_name})` : ""}.
          </p>
        ) : null}
        <p className="auth-note">
          Projects and version history land here next. The analyzer is still{" "}
          <a href="/app">available at /app</a>.
        </p>
        <p className="auth-note">
          <button className="auth-oauth-btn pressable" type="button" onClick={onSignOut}>
            Sign out
          </button>
        </p>
      </section>
    </main>
  );
}
