"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CARD_GRASS_URL, CARD_HILL_URL } from "@/lib/assets";
import { clamp, prefersReducedMotion, rootPx } from "@/lib/browser";

function useReveal<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      el.classList.add("in-view");
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            el.classList.add("in-view");
            io.unobserve(el);
          }
        });
      },
      { threshold: 0.12 },
    );
    io.observe(el);
    // Fail-safe: a full-page screenshot or a stalled observer must never leave
    // the section blank. After 2.2s the cards are visible regardless.
    const fallback = window.setTimeout(() => el.classList.add("in-view"), 2200);
    return () => {
      io.disconnect();
      window.clearTimeout(fallback);
    };
  }, []);
  return ref;
}

/** Shared card-grass parallax state (≤1.6rem against the pointer). */
function useGrassShift() {
  const state = useRef({ x: 0, y: 0, tx: 0, ty: 0 });
  const onMove = (e: React.PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const relX = clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1);
    const relY = clamp((e.clientY - r.top) / Math.max(1, r.height), 0, 1);
    state.current.tx = -(relX - 0.5) * 3.2 * rootPx();
    state.current.ty = -(relY - 0.5) * 3.2 * rootPx();
  };
  const onLeave = () => {
    state.current.tx = 0;
    state.current.ty = 0;
  };
  const apply = (el: HTMLElement | null) => {
    if (!el) return;
    const s = state.current;
    const k = prefersReducedMotion() ? 1 : 0.08;
    s.x += (s.tx - s.x) * k;
    s.y += (s.ty - s.y) * k;
    el.style.transform = `translate3d(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px,0)`;
  };
  return { onMove, onLeave, apply };
}

/* ============================ Card 1: blocker discs ============================ */
interface DiscState {
  x: number; y: number; vx: number; vy: number; hx: number; hy: number; r: number;
}

export function BlockerDiscsCard() {
  const cardRef = useReveal<HTMLElement>();
  const sceneRef = useRef<HTMLDivElement | null>(null);
  const rodRef = useRef<HTMLDivElement | null>(null);
  const discARef = useRef<HTMLDivElement | null>(null);
  const discBRef = useRef<HTMLDivElement | null>(null);
  const grassRef = useRef<HTMLImageElement | null>(null);
  const grass = useGrassShift();
  const discs = useRef<{ a: DiscState; b: DiscState }>({
    a: { x: 0, y: 0, vx: 0, vy: 0, hx: 0, hy: 0, r: 48 },
    b: { x: 0, y: 0, vx: 0, vy: 0, hx: 0, hy: 0, r: 37 },
  });
  const pointer = useRef({ x: -9999, y: -9999, inside: false });
  const drag = useRef<{ key: "a" | "b"; offX: number; offY: number } | null>(null);
  const prevSize = useRef({ w: 0, h: 0 });

  useEffect(() => {
    const scene = sceneRef.current;
    const rod = rodRef.current;
    const elA = discARef.current;
    const elB = discBRef.current;
    if (!scene || !rod || !elA || !elB) return;

    const layout = (scaleFromPrev: boolean) => {
      const w = scene.clientWidth;
      const h = scene.clientHeight;
      if (!w || !h) return;
      const D = 12.3 * rootPx();
      const ux = 0.62 / Math.hypot(0.62, 0.78);
      const uy = 0.78 / Math.hypot(0.62, 0.78);
      const midX = w * 0.48;
      const midY = h * 0.5;
      const { a, b } = discs.current;
      a.hx = midX - (ux * D) / 2;
      a.hy = midY - (uy * D) / 2;
      b.hx = midX + (ux * D) / 2;
      b.hy = midY + (uy * D) / 2;
      a.r = elA.offsetWidth / 2;
      b.r = elB.offsetWidth / 2;
      if (!scaleFromPrev || !prevSize.current.w || !prevSize.current.h) {
        a.x = a.hx; a.y = a.hy; b.x = b.hx; b.y = b.hy;
      } else {
        a.x = clamp(a.x * (w / prevSize.current.w), a.r, w - a.r);
        a.y = clamp(a.y * (h / prevSize.current.h), a.r, h - a.r);
        b.x = clamp(b.x * (w / prevSize.current.w), b.r, w - b.r);
        b.y = clamp(b.y * (h / prevSize.current.h), b.r, h - b.r);
      }
      prevSize.current = { w, h };
    };
    layout(false);
    const ro = new ResizeObserver(() => layout(true));
    ro.observe(scene);

    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const w = scene.clientWidth;
      const h = scene.clientHeight;
      if (!w || !h) return;
      const D = 12.3 * rootPx();
      const attractR = 20 * rootPx();
      const { a, b } = discs.current;
      (["a", "b"] as const).forEach((key) => {
        const d = discs.current[key];
        if (drag.current && drag.current.key === key) return;
        d.vx += (d.hx - d.x) * 0.015;
        d.vy += (d.hy - d.y) * 0.015;
        if (pointer.current.inside) {
          const dx = pointer.current.x - d.x;
          const dy = pointer.current.y - d.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 1 && dist < attractR) {
            const pull = (1 - dist / attractR) * 0.055;
            d.vx += (dx / dist) * pull;
            d.vy += (dy / dist) * pull;
          }
        }
        d.vx *= 0.88;
        d.vy *= 0.88;
        d.x += d.vx;
        d.y += d.vy;
        d.x = clamp(d.x, d.r, w - d.r);
        d.y = clamp(d.y, d.r, h - d.r);
      });
      for (let i = 0; i < 2; i++) {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const diff = (dist - D) / dist;
        const aDrag = drag.current?.key === "a";
        const bDrag = drag.current?.key === "b";
        if (aDrag && !bDrag) {
          b.x -= dx * diff; b.y -= dy * diff;
        } else if (bDrag && !aDrag) {
          a.x += dx * diff; a.y += dy * diff;
        } else {
          a.x += (dx * diff) / 2; a.y += (dy * diff) / 2;
          b.x -= (dx * diff) / 2; b.y -= (dy * diff) / 2;
        }
        a.x = clamp(a.x, a.r, w - a.r); a.y = clamp(a.y, a.r, h - a.r);
        b.x = clamp(b.x, b.r, w - b.r); b.y = clamp(b.y, b.r, h - b.r);
      }
      const ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      rod.style.width = D + "px";
      rod.style.transform = `translate(${a.x}px,${a.y}px) rotate(${ang}deg)`;
      elA.style.transform = `translate(${a.x}px,${a.y}px) translate(-50%,-50%)`;
      elB.style.transform = `translate(${b.x}px,${b.y}px) translate(-50%,-50%)`;
      grass.apply(grassRef.current);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [grass]);

  const scenePoint = (e: React.PointerEvent) => {
    const r = sceneRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onCardMove = (e: React.PointerEvent<HTMLElement>) => {
    grass.onMove(e);
    const p = scenePoint(e);
    pointer.current = { x: p.x, y: p.y, inside: true };
  };
  const discHandlers = (key: "a" | "b") => ({
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      const p = scenePoint(e);
      const d = discs.current[key];
      drag.current = { key, offX: d.x - p.x, offY: d.y - p.y };
      e.currentTarget.classList.add("held");
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      if (!drag.current || drag.current.key !== key) return;
      const scene = sceneRef.current!;
      const p = scenePoint(e);
      const d = discs.current[key];
      const nx = clamp(p.x + drag.current.offX, d.r, scene.clientWidth - d.r);
      const ny = clamp(p.y + drag.current.offY, d.r, scene.clientHeight - d.r);
      d.vx = nx - d.x;
      d.vy = ny - d.y;
      d.x = nx;
      d.y = ny;
    },
    onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => {
      e.currentTarget.classList.remove("held");
      if (drag.current?.key === key) drag.current = null;
    },
    onPointerCancel: (e: React.PointerEvent<HTMLDivElement>) => {
      e.currentTarget.classList.remove("held");
      if (drag.current?.key === key) drag.current = null;
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => {
      const d = discs.current[key];
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        const other = discs.current[key === "a" ? "b" : "a"];
        const dx = d.x - other.x;
        const dy = d.y - other.y;
        const dist = Math.hypot(dx, dy) || 1;
        d.vx += (dx / dist) * 9;
        d.vy += (dy / dist) * 9 - 4;
        return;
      }
      const step = 14;
      if (e.key === "ArrowLeft") d.x -= step;
      else if (e.key === "ArrowRight") d.x += step;
      else if (e.key === "ArrowUp") d.y -= step;
      else if (e.key === "ArrowDown") d.y += step;
      else return;
      e.preventDefault();
    },
  });

  return (
    <article
      className="uc-card"
      ref={cardRef}
      onPointerMove={onCardMove}
      onPointerLeave={() => {
        grass.onLeave();
        pointer.current.inside = false;
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- decorative parallax layer animated via rAF ref */}
      <img className="card-grass" ref={grassRef} alt="" src={CARD_HILL_URL} width={1600} height={686} loading="lazy" decoding="async" />
      <span className="card-arc" style={{ width: "34rem", height: "34rem", right: "-12rem", top: "-16rem" }} aria-hidden="true" />
      <span className="card-ringbox" style={{ width: "16rem", height: "10rem", left: "3rem", bottom: "9rem" }} aria-hidden="true" />
      <div className="card-copy copy-center">
        <h3>Blockers, linked</h3>
        <p>A clear scope with an unclear deadline is still blocked. Touch one disc — the other swings with it.</p>
      </div>
      <div className="ops-scene" ref={sceneRef} aria-label="Interactive connected discs. Drag a disc to fling it, or focus it and use the arrow keys.">
        <div className="ops-rod" ref={rodRef} aria-hidden="true" />
        <div
          className="ops-disc"
          ref={discARef}
          style={{ width: "9.6rem", height: "9.6rem" }}
          role="button"
          tabIndex={0}
          aria-label="Scope disc, draggable"
          {...discHandlers("a")}
        >
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M12 3.2 21 8l-9 4.8L3 8l9-4.8Z" stroke="#0B0B0F" strokeWidth="1.8" strokeLinejoin="round" />
            <path d="m3.8 12.4 8.2 4.4 8.2-4.4M3.8 16.4 12 20.8l8.2-4.4" stroke="#0B0B0F" strokeWidth="1.8" strokeLinejoin="round" />
          </svg>
          <span className="ops-disc-label">Scope</span>
        </div>
        <div
          className="ops-disc"
          ref={discBRef}
          style={{ width: "7.4rem", height: "7.4rem" }}
          role="button"
          tabIndex={0}
          aria-label="Deadline disc, draggable"
          {...discHandlers("b")}
        >
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="8.5" stroke="#0B0B0F" strokeWidth="1.9" />
            <path d="M12 7.5V12l3.2 2" stroke="#0B0B0F" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="ops-disc-label">Deadline</span>
        </div>
      </div>
    </article>
  );
}

/* ============================ Card 2: verify steps ============================ */
const FIN_STEPS = [
  { head: "Extract", body: "Paste the client's words, exactly as sent", label: "copied, not invented", tags: [] as string[] },
  { head: "Verify", body: "Every quote must exist verbatim in the request", label: "quote-or-reject", tags: ["verbatim", "span", "slot", "status"] },
  { head: "Slot-check", body: "12 slots get a verdict: confirmed, unclear, missing", label: "1 of 12 confirmed", tags: [] as string[] },
];

export function VerifyStepsCard() {
  const cardRef = useReveal<HTMLElement>();
  const grassRef = useRef<HTMLImageElement | null>(null);
  const grass = useGrassShift();
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const stepRefs = useRef<Array<HTMLDivElement | null>>([]);
  const lineRefs = useRef<Array<HTMLDivElement | null>>([]);
  const pos = useRef({ x: 0, y: 0 });
  const target = useRef({ x: 0, y: 0 });
  const activeStep = useRef(-1);
  const [cursorLabel, setCursorLabel] = useState("quote-or-reject");

  const restPos = () => {
    const card = cardRef.current;
    const step2 = stepRefs.current[1];
    if (!card || !step2) return { x: 0, y: 0 };
    const cr = card.getBoundingClientRect();
    const sr = step2.getBoundingClientRect();
    return { x: sr.right - cr.left - 5 * rootPx(), y: sr.top - cr.top - 3.4 * rootPx() };
  };
  const pulseLine = (i: number) => {
    const line = lineRefs.current[i];
    if (!line) return;
    line.classList.remove("pulse");
    void line.offsetWidth;
    line.classList.add("pulse");
  };

  useEffect(() => {
    const init = () => {
      pos.current = restPos();
      target.current = restPos();
    };
    const rafInit = requestAnimationFrame(init);
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const k = prefersReducedMotion() ? 1 : 0.18;
      pos.current.x += (target.current.x - pos.current.x) * k;
      pos.current.y += (target.current.y - pos.current.y) * k;
      if (cursorRef.current) {
        cursorRef.current.style.transform = `translate3d(${pos.current.x.toFixed(1)}px,${pos.current.y.toFixed(1)}px,0)`;
      }
      grass.apply(grassRef.current);
    };
    raf = requestAnimationFrame(loop);
    const idle = window.setInterval(() => {
      if (activeStep.current >= 0 || prefersReducedMotion()) return;
      pulseLine(Math.floor(Math.random() * 2));
    }, 1400);
    const onResize = () => {
      if (activeStep.current < 0) target.current = restPos();
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(rafInit);
      window.clearInterval(idle);
      window.removeEventListener("resize", onResize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <article
      className="uc-card"
      ref={cardRef}
      onPointerMove={(e) => {
        grass.onMove(e);
        const card = cardRef.current;
        const cursor = cursorRef.current;
        if (!card) return;
        const r = card.getBoundingClientRect();
        const maxX = Math.max(0, r.width - (cursor?.offsetWidth ?? 160) - 8);
        target.current.x = clamp(e.clientX - r.left, 0, maxX);
        target.current.y = clamp(e.clientY - r.top, 0, r.height - 40);
      }}
      onPointerLeave={() => {
        grass.onLeave();
        activeStep.current = -1;
        setCursorLabel("quote-or-reject");
        target.current = restPos();
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- decorative parallax layer animated via rAF ref */}
      <img className="card-grass" ref={grassRef} alt="" src={CARD_HILL_URL} width={1600} height={686} loading="lazy" decoding="async" />
      <span className="card-arc" style={{ width: "38rem", height: "38rem", right: "-14rem", bottom: "-20rem" }} aria-hidden="true" />
      <span className="card-ringbox" style={{ width: "15rem", height: "15rem", right: "5rem", top: "3rem" }} aria-hidden="true" />
      <div className="card-copy copy-topleft">
        <h3>Quote-or-reject</h3>
        <p>The model proposes points; deterministic code checks every quote against the original request before anything is shown.</p>
      </div>
      <div className="fin-scene" aria-label="How ScopeLens verifies a request">
        {FIN_STEPS.map((step, i) => (
          <div key={step.head} style={{ display: "contents" }}>
            {i > 0 && (
              <div
                className="flow-line"
                aria-hidden="true"
                ref={(el) => {
                  lineRefs.current[i - 1] = el;
                }}
              />
            )}
            <div
              className="fin-step"
              tabIndex={0}
              onFocus={() => { activeStep.current = i; setCursorLabel(step.label); if (i > 0) pulseLine(i - 1); }}
              onBlur={() => { activeStep.current = -1; }}
              ref={(el) => {
                stepRefs.current[i] = el;
              }}
              onPointerEnter={() => {
                activeStep.current = i;
                setCursorLabel(step.label);
                if (i > 0) pulseLine(i - 1);
              }}
              onPointerLeave={() => {
                activeStep.current = -1;
              }}
            >
              <div className="fin-head"><span>{step.head}</span><span className="dots">⋮</span></div>
              <div className="fin-body">{step.body}</div>
              {step.tags.length > 0 && (
                <div className="fin-tags">
                  {step.tags.map((tag) => (
                    <span className="fin-tag" key={tag}>{tag}</span>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
      <div className="card-cursor" ref={cursorRef} aria-hidden="true">
        <svg className="cursor-arrow" viewBox="0 0 24 24"><path d="M5 3.5 19 12l-6.2 1.2L9.5 19 5 3.5Z" fill="#fff" stroke="#0B0B0F" strokeWidth="1.4" strokeLinejoin="round" /></svg>
        <span className="cursor-pill"><span className="avatar av-4" /><span>{cursorLabel}</span></span>
      </div>
    </article>
  );
}

/* ============================ Card 3: completeness chart ============================ */
const ANCHORS: Array<[number, number]> = [
  [0, 192], [0.25, 178], [0.5, 148], [0.75, 98], [1, 32],
];
const CHART_W = 600;
const CHART_H = 220;
const REST_F = 0.5;
// Measured on the Round 2 follow-up run: 13.0% (1/12) -> 56.5% after four
// client answers. Only these measured numbers are shown as statistics.
const MEASURED_BEFORE = 13.0;
const MEASURED_AFTER = 56.5;
const MEASURED_ANSWERS = 4;

function catmullY(p0: number, p1: number, p2: number, p3: number, t: number) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}
function curveY(f: number) {
  const seg = Math.min(ANCHORS.length - 2, Math.floor(f * (ANCHORS.length - 1)));
  const t = clamp(f * (ANCHORS.length - 1) - seg, 0, 1);
  const p = (i: number) => ANCHORS[clamp(i, 0, ANCHORS.length - 1)][1];
  return catmullY(p(seg - 1), p(seg), p(seg + 1), p(seg + 2), t);
}
function buildCurvePath() {
  const pts = ANCHORS.map(([fx, y]) => [fx * CHART_W, y] as [number, number]);
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2[0]} ${p2[1]}`;
  }
  return d;
}
function piecewise(f: number, left0: number, left1: number, right1: number) {
  return f <= REST_F
    ? left0 + (left1 - left0) * (f / REST_F)
    : left1 + (right1 - left1) * ((f - REST_F) / (1 - REST_F));
}

export function CompletenessChartCard({
  live,
}: {
  live: { score: number; confirmed: number } | null;
}) {
  const cardRef = useReveal<HTMLElement>();
  const grassRef = useRef<HTMLImageElement | null>(null);
  const grass = useGrassShift();
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const dotRef = useRef<SVGCircleElement | null>(null);
  const haloRef = useRef<SVGCircleElement | null>(null);
  const dropRef = useRef<SVGLineElement | null>(null);
  const pillRef = useRef<HTMLSpanElement | null>(null);
  const pctRef = useRef<HTMLSpanElement | null>(null);
  const fRef = useRef(REST_F);
  const targetRef = useRef(REST_F);
  const hoveringRef = useRef(false);
  const liveRef = useRef(live);
  liveRef.current = live;

  const { linePath, areaPath } = useMemo(() => {
    const d = buildCurvePath();
    return { linePath: d, areaPath: `${d} L ${CHART_W} ${CHART_H} L 0 ${CHART_H} Z` };
  }, []);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      const f = fRef.current;
      const x = f * CHART_W;
      const y = curveY(f);
      dotRef.current?.setAttribute("cx", String(x));
      dotRef.current?.setAttribute("cy", String(y));
      haloRef.current?.setAttribute("cx", String(x));
      haloRef.current?.setAttribute("cy", String(y));
      dropRef.current?.setAttribute("x1", String(x));
      dropRef.current?.setAttribute("x2", String(x));
      dropRef.current?.setAttribute("y1", String(y));
      const liveNow = liveRef.current;
      const atLiveRest =
        !!liveNow && !hoveringRef.current && Math.abs(f - liveNow.score / 100) < 0.005;
      if (pillRef.current) {
        pillRef.current.textContent = atLiveRest
          ? `${liveNow!.confirmed} of 12 slots · ${liveNow!.score.toFixed(1)}%`
          : `${Math.round(piecewise(f, 0, 1, 12))} of 12 slots covered`;
        pillRef.current.style.left = `${f * 100}%`;
        pillRef.current.style.top = `${(y / CHART_H) * 100}%`;
        pillRef.current.classList.toggle("flip", f > 0.82);
      }
      if (pctRef.current) {
        pctRef.current.textContent = atLiveRest
          ? `${liveNow!.score.toFixed(1)}%`
          : `${MEASURED_BEFORE.toFixed(1)}% → ${MEASURED_AFTER.toFixed(1)}%`;
      }
    };
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const liveNow = liveRef.current;
      const rest = liveNow ? liveNow.score / 100 : REST_F;
      if (!hoveringRef.current) targetRef.current = rest;
      const k = prefersReducedMotion() ? 1 : 0.14;
      const next = fRef.current + (targetRef.current - fRef.current) * k;
      if (Math.abs(next - fRef.current) > 0.0004) {
        fRef.current = next;
        update();
      }
      grass.apply(grassRef.current);
    };
    update();
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <article
      className="uc-card wide"
      ref={cardRef}
      onPointerMove={(e) => {
        grass.onMove(e);
        const wrap = wrapRef.current;
        if (!wrap) return;
        const r = wrap.getBoundingClientRect();
        hoveringRef.current = true;
        targetRef.current = clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1);
      }}
      onPointerLeave={() => {
        grass.onLeave();
        hoveringRef.current = false;
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- decorative parallax layer animated via rAF ref */}
      <img className="card-grass" ref={grassRef} alt="" src={CARD_GRASS_URL} width={1800} height={771} loading="lazy" decoding="async" style={{ height: "78%" }} />
      <span className="card-arc" style={{ width: "42rem", height: "42rem", left: "-16rem", top: "-22rem" }} aria-hidden="true" />
      <span className="card-ringbox" style={{ width: "18rem", height: "12rem", right: "6rem", bottom: "5rem" }} aria-hidden="true" />

      <div className="chart-scene" aria-label="Completeness curve demo">
        <div className="chart-title">Completeness Trend</div>
        <div className="chart-stats">
          <span className="chart-pct" ref={pctRef}>{MEASURED_BEFORE.toFixed(1)}% → {MEASURED_AFTER.toFixed(1)}%</span>
          <span className="chart-label">Measured on the Round 2 test set · {MEASURED_ANSWERS} answers</span>
        </div>
        <div className="chart-wrap" ref={wrapRef}>
          <svg viewBox={`0 0 ${CHART_W} ${CHART_H}`} preserveAspectRatio="none" aria-hidden="true">
            <path className="chart-area" d={areaPath} />
            <line className="chart-drop" ref={dropRef} x1="300" y1="148" x2="300" y2={CHART_H} />
            <path className="chart-line" d={linePath} />
            <circle className="chart-halo" ref={haloRef} cx="300" cy="148" r="15" />
            <circle className="chart-dot" ref={dotRef} cx="300" cy="148" r="7" />
          </svg>
          <span className="leads-pill" ref={pillRef}>1 of 12 slots covered</span>
        </div>
      </div>

      <div className="card-copy copy-bottomleft">
        <h3>Completeness, at a glance</h3>
        <p>
          Answer the top questions and watch a vague ask become buildable — measured
          13.0% → 56.5% after four answers.
        </p>
      </div>
    </article>
  );
}
