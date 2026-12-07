/** Small browser helpers shared by the landing canvases and cards. */

export const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

/** Current root font size in px (the rem scale the CSS is authored against). */
export const rootPx = () =>
  parseFloat(getComputedStyle(document.documentElement).fontSize) || 10;

export const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
