"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { LensLogo } from "@/components/LensLogo";
import { signOut } from "@/lib/auth";

interface WorkspaceShellProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

/** Shared chrome for the signed-in workspace: brand, way out, page heading. */
export function WorkspaceShell({ title, subtitle, actions, children }: WorkspaceShellProps) {
  const router = useRouter();

  const onSignOut = async () => {
    await signOut();
    router.replace("/login");
  };

  return (
    <main className="proj-shell" id="main">
      <header className="proj-topbar">
        <Link className="proj-brand" href="/app/dashboard" aria-label="ScopeLens workspace">
          <span className="proj-brand-disc" aria-hidden="true">
            <LensLogo />
          </span>
          <span className="proj-brand-name">ScopeLens</span>
        </Link>
        <div className="proj-topbar-actions">
          <Link className="proj-link" href="/app">
            Analyzer
          </Link>
          <button className="proj-btn ghost pressable" type="button" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      </header>

      <div className="proj-head">
        <div>
          <h1 className="proj-title">{title}</h1>
          {subtitle ? <p className="proj-sub">{subtitle}</p> : null}
        </div>
        {actions ? <div className="proj-head-actions">{actions}</div> : null}
      </div>

      {children}
    </main>
  );
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * Format an ISO timestamp as a fixed, locale-independent date.
 *
 * A fixed format keeps the server-rendered markup and the hydrated markup
 * identical; `toLocaleDateString` would not.
 */
export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}
