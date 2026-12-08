"use client";

import { useEffect, useState } from "react";
import { CARD_HILL_URL } from "@/lib/assets";
import { API_BASE } from "@/lib/api";
import { EXAMPLE_LABELS } from "@/lib/examples";
import { ArrowRightIcon } from "@/components/icons";
import { DemoDashboard } from "@/components/DemoDashboard";
import { GrassCanvas } from "@/components/GrassCanvas";
import { LensLogo } from "@/components/LensLogo";
import {
  BlockerDiscsCard,
  CompletenessChartCard,
  VerifyStepsCard,
} from "@/components/UseCaseCards";

/**
 * Landing page. The product lives at /app; this page sells it and sends
 * people to /login. One rule holds: every claim on the page is something the
 * product actually does - there are no invented testimonials, no invented
 * client logos and no invented prices.
 *
 * Analytics placeholder: the links that matter carry a `data-analytics`
 * attribute. Drop the provider's script into the layout and read those
 * attributes; nothing else has to change.
 */

function LayersIcon({ stroke }: { stroke: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3.2 21 8l-9 4.8L3 8l9-4.8Z" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="m3.8 12.4 8.2 4.4 8.2-4.4M3.8 16.4 12 20.8l8.2-4.4" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

function BookmarkIcon({ stroke }: { stroke: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6.5 4h11v16l-5.5-4-5.5 4V4Z" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

function HistoryIcon({ stroke }: { stroke: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4.5 12a7.5 7.5 0 1 0 2.3-5.4" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M4 4.5V9h4.5" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 8v4.4l3 1.8" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function ShieldIcon({ stroke }: { stroke: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3.2 19 6v6c0 4.2-2.9 7.4-7 8.8-4.1-1.4-7-4.6-7-8.8V6l7-2.8Z" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="m9 12 2.2 2.2L15.2 10" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const SAVE_CARDS = [
  {
    icon: BookmarkIcon,
    title: "Saved, not lost",
    body: "Save the brief you edited - not the raw response - into a named project. It waits for you in the dashboard.",
  },
  {
    icon: HistoryIcon,
    title: "Every version, diffable",
    body: "Each save is a numbered version. Put any two side by side and see exactly what moved between them.",
  },
  {
    icon: ShieldIcon,
    title: "Restore without erasing",
    body: "Restoring an old version creates a new head. The history stays intact, and the audit chain still verifies.",
  },
];

const PROOF_CHIPS = [
  { icon: ShieldIcon, title: "Quote-verified", body: "Every point quotes the words it came from." },
  { icon: LayersIcon, title: "Deterministic briefs", body: "The brief, checklist and questions are assembled by code, never by the model." },
  { icon: HistoryIcon, title: "Tamper-evident log", body: "Analyses are chained with HMAC-SHA256; one changed character breaks verification." },
];

export default function Home() {
  const [marqueePaused, setMarqueePaused] = useState(false);

  // Warm the API while the visitor reads the landing page, so the first
  // analysis is less likely to hit a cold container.
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);
    fetch(`${API_BASE}/health`, { signal: controller.signal })
      .catch(() => undefined)
      .finally(() => window.clearTimeout(timer));
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, []);
  return (
    <>
      <header className="hero" id="top">
        <nav className="nav" aria-label="Main">
          <a className="brand" href="#top" aria-label="ScopeLens home">
            <span className="brand-disc" aria-hidden="true">
              <LensLogo />
            </span>
            <span className="brand-name">ScopeLens</span>
          </a>
          <div className="nav-links">
            <a href="#how-it-works">How it works</a>
            <a href="#proof">Proof</a>
          </div>
          <div className="nav-actions">
            <a className="btn-login pressable" href="/login" data-analytics="nav_log_in">
              Log in
            </a>
            <a className="btn-started pressable" href="/app" data-analytics="nav_open_analyzer">
              Open analyzer
            </a>
          </div>
        </nav>

        <div className="hero-copy">
          <div className="rise rise-1">
            <span className="badge">
              <span className="badge-disc" aria-hidden="true">
                <LayersIcon stroke="#1B48E8" />
              </span>
              <span className="badge-text">100% QUOTE-VERIFIED · NO INVENTED DETAILS</span>
            </span>
          </div>
          <h1 className="rise rise-2">
            <span className="serif-line">Vague client requests,</span>
            <span className="serif-line">verified briefs you can send.</span>
          </h1>
          <p className="hero-sub rise rise-3">
            Paste what the client actually said. ScopeLens separates what&apos;s confirmed, unclear and
            missing — then drafts the brief, the checklist and the questions that unblock it. Save the
            project and come back to it: versions, diffs and restores included.
          </p>
          <div className="hero-ctas rise rise-4">
            <a className="btn-explore pressable" href="/app" data-analytics="hero_open_analyzer">
              Open analyzer <ArrowRightIcon size={16} />
            </a>
            <a className="btn-tour" href="#how-it-works">
              <span aria-hidden="true">▷</span> See how it works
            </a>
          </div>
        </div>

        <DemoDashboard />

        <GrassCanvas />

        <button
          type="button"
          className="marquee-toggle pressable"
          aria-pressed={marqueePaused}
          onClick={() => setMarqueePaused((p) => !p)}
        >
          {marqueePaused ? "Play motion" : "Pause motion"}
        </button>
        <div className="logos" role="group" aria-label="Example client requests">
          <div className="logos-track" style={marqueePaused ? { animationPlayState: "paused" } : undefined}>
            {[0, 1].map((group) => (
              <div className="logos-group" key={group} aria-hidden={group === 1}>
                {EXAMPLE_LABELS.map((label) => (
                  <span key={label} className="logo-chip static">
                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M5 4h11l4 4v12H5V4Z" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" />
                      <path d="M8.5 10h7M8.5 14h7" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
                    </svg>
                    {label}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </header>

      <main id="main">
        <section className="usecases" id="how-it-works">
          <span className="tag-pill">
            <span className="tag-disc" aria-hidden="true">
              <LayersIcon stroke="#fff" />
            </span>
            HOW IT WORKS
          </span>
          <div className="uc-head">
            <h2>
              <span className="serif-line">From client words</span>
              <span className="serif-line">to a brief both sides agree on</span>
            </h2>
            <p>ScopeLens coordinates the follow-up questions across every department while keeping every claim tied to the words it came from.</p>
          </div>
          <div className="uc-grid">
            <BlockerDiscsCard />
            <VerifyStepsCard />
            <CompletenessChartCard live={null} />
          </div>
        </section>

        <section className="saveband" id="projects">
          <div className="saveband-inner">
            <span className="tag-pill">
              <span className="tag-disc" aria-hidden="true">
                <BookmarkIcon stroke="#fff" />
              </span>
              SAVE IT. COME BACK TO IT.
            </span>
            <div className="uc-head">
              <h2>
                <span className="serif-line">Projects that keep</span>
                <span className="serif-line">their history</span>
              </h2>
              <p>Sign in and every analysis can be filed into a project. The dashboard lists them, searches them, and keeps every version you saved.</p>
            </div>
            <div className="save-grid">
              {SAVE_CARDS.map((card) => {
                const Icon = card.icon;
                return (
                  <article className="save-card" key={card.title}>
                    <span className="save-disc" aria-hidden="true">
                      <Icon stroke="#fff" />
                    </span>
                    <h3>{card.title}</h3>
                    <p>{card.body}</p>
                  </article>
                );
              })}
            </div>
            <div className="save-cta">
              <a className="btn-explore pressable" href="/login" data-analytics="save_start_project">
                Sign in to start a project <ArrowRightIcon size={16} />
              </a>
            </div>
          </div>
        </section>

        <section className="proofband" id="proof">
          <div className="proofband-inner">
            <span className="tag-pill">
              <span className="tag-disc" aria-hidden="true">
                <ShieldIcon stroke="#fff" />
              </span>
              WHY IT HOLDS UP
            </span>
            <div className="uc-head">
              <h2>
                <span className="serif-line">Proof,</span>
                <span className="serif-line">not promises</span>
              </h2>
              <p>Nothing on a ScopeLens brief is invented. Every point quotes the request it came from, the brief itself is assembled by deterministic code, and the whole run is written to an audit log that shows tampering.</p>
            </div>
            <ul className="proof-list">
              {PROOF_CHIPS.map((chip) => {
                const Icon = chip.icon;
                return (
                  <li className="proof-item" key={chip.title}>
                    <span className="proof-disc" aria-hidden="true">
                      <Icon stroke="#1B48E8" />
                    </span>
                    <div>
                      <h3>{chip.title}</h3>
                      <p>{chip.body}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="pricing-note">
              <strong>Pricing.</strong> ScopeLens is free while it is in beta: there is nothing to pay
              today and no card to enter. Team and agency plans are coming later, and we will say so
              before they exist.
            </p>
          </div>
        </section>
      </main>

      <footer className="site-footer" id="audit">
        {/* eslint-disable-next-line @next/next/no-img-element -- decorative parallax layer animated via CSS/DOM */}
        <img className="foot-grass" alt="" src={CARD_HILL_URL} width={1600} height={686} loading="lazy" decoding="async" aria-hidden="true" />
        <div className="foot-inner">
          <div>
            <div className="foot-brand">ScopeLens</div>
            <p className="foot-note">
              Vague request in, verified brief out. Analyze immediately with no sign-in, or sign in to
              save projects, compare versions and come back to them later — every quote is checked
              against the original request before it is shown.
            </p>
          </div>
          <p className="foot-note">
            <strong>How it is built.</strong> Extraction uses Groq&apos;s OpenAI-compatible API
            (<code>openai/gpt-oss-120b</code>, JSON mode, temperature 0; the Llama 3.3 70B named in the
            plan was retired by Groq, and the model id is env-configurable);
            the brief, checklist, and questions are assembled by deterministic code, never by the model.
            Every analysis is written to an append-only audit log in the application database — SQLite
            locally, Postgres in production — chained with HMAC-SHA256, and readable request text is
            never stored. Code was written with AI assistance; the builder can explain every part.
          </p>
        </div>
      </footer>
    </>
  );
}
