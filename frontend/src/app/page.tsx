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

function LayersIcon({ stroke }: { stroke: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3.2 21 8l-9 4.8L3 8l9-4.8Z" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="m3.8 12.4 8.2 4.4 8.2-4.4M3.8 16.4 12 20.8l8.2-4.4" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Landing page. The product itself lives at /app — exactly one button
 * on this page leads there (the hero CTA). Everything else is display,
 * internal anchors, or play (grass, marquee, demo cards).
 */
export default function Home() {
  const [marqueePaused, setMarqueePaused] = useState(false);

  // Warm the free-tier API while the visitor reads the landing page, so the
  // first Analyze on /app is less likely to hit a cold start.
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
      <a className="skip-link" href="#main">
        Skip to content
      </a>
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
            <a href="#audit">Audit</a>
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
            <span className="serif-line">Vague requests,</span>
            <span className="serif-line">verified briefs.</span>
          </h1>
          <p className="hero-sub rise rise-3">
            Paste what the client actually said. ScopeLens separates what&apos;s confirmed,
            unclear, and missing — then drafts the brief and the questions that unblock it.
          </p>
          <div className="hero-ctas rise rise-4">
            <a className="btn-explore pressable" href="/app?run=first">
              Open the analyzer <ArrowRightIcon size={16} />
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
        <div className="logos" aria-label="Example client requests">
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
              <span className="serif-line">From vague words</span>
              <span className="serif-line">to a verified brief</span>
            </h2>
            <p>ScopeLens helps coordinate the follow-up questions across every department while keeping every claim tied to evidence.</p>
          </div>
          <div className="uc-grid">
            <BlockerDiscsCard />
            <VerifyStepsCard />
            <CompletenessChartCard live={null} />
          </div>
        </section>
      </main>

      <footer className="site-footer" id="audit">
        <img className="foot-grass" alt="" src={CARD_HILL_URL} width={1600} height={686} loading="lazy" decoding="async" aria-hidden="true" />
        <div className="foot-inner">
          <div>
            <div className="foot-brand">ScopeLens</div>
            <p className="foot-note">
              Vague request in, verified brief out. No login, no saved history — every quote is checked
              against the original request before it is shown.
            </p>
          </div>
          <p className="foot-note">
            <strong>How it is built.</strong> Extraction uses Groq&apos;s OpenAI-compatible API
            (<code>openai/gpt-oss-120b</code>, JSON mode, temperature 0; the Llama 3.3 70B named in the
            plan was retired by Groq, and the model id is env-configurable);
            the brief, checklist, and questions are assembled by deterministic code, never by the model.
            Every analysis is written to an append-only SQLite (WAL) log chained with HMAC-SHA256 - readable
            request text is never stored. Code was written with AI assistance; the builder can explain every part.
          </p>
        </div>
      </footer>
    </>
  );
}
