"use client";

import { useEffect, useRef } from "react";
import { HILLS_STILL_URL, WIND_VIDEO_URL } from "@/lib/assets";
import { clamp, prefersReducedMotion, rootPx } from "@/lib/browser";

const FRAME_W = 1440;
const FRAME_H = 617;
const SAMPLE_EVERY = 0.12;

const VERT_SRC =
  "attribute vec2 p; varying vec2 vUv;" +
  "void main(){ vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }";
const FRAG_SRC =
  "precision highp float; varying vec2 vUv;" +
  "uniform sampler2D uTex0; uniform sampler2D uTex1; uniform float uBlend;" +
  "vec4 cut(vec4 c){" +
  "  float d = c.b - max(c.r, c.g);" +
  "  float a = 1.0 - smoothstep(0.05, 0.26, d);" +
  "  vec3 col = c.rgb;" +
  "  col.b = min(col.b, max(col.r, col.g) + 0.02);" +
  "  return vec4(col * a, a);" +
  "}" +
  "void main(){" +
  "  vec4 a = cut(texture2D(uTex0, vUv));" +
  "  vec4 b = cut(texture2D(uTex1, vUv));" +
  "  gl_FragColor = mix(a, b, uBlend);" +
  "}";

/**
 * Cursor-driven grass hills (ported from docs/design-reference/flowmead.html).
 * The wind clip plays once, hidden; frames are sampled ~every 0.12s into
 * 1440×617 textures. The shown frame follows the cursor's horizontal
 * position (blended between neighbours) plus a slow two-sine idle sway.
 * The still is drawn through the same shader until frames exist.
 */
export function GrassCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fallbackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    const fallback = fallbackRef.current;
    if (!canvas || !video) return;

    const reduced = prefersReducedMotion();

    let gl: WebGLRenderingContext | null = null;
    try {
      gl = canvas.getContext("webgl", {
        alpha: true,
        antialias: true,
        premultipliedAlpha: true,
      });
    } catch {
      gl = null;
    }
    if (!gl) {
      canvas.style.display = "none";
      if (fallback) fallback.style.display = "block";
      return;
    }

    function shader(type: number, src: string): WebGLShader {
      const s = gl!.createShader(type)!;
      gl!.shaderSource(s, src);
      gl!.compileShader(s);
      return s;
    }
    const prog = gl.createProgram()!;
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT_SRC));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG_SRC));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      canvas.style.display = "none";
      if (fallback) fallback.style.display = "block";
      return;
    }
    gl.useProgram(prog);
    const uTex0 = gl.getUniformLocation(prog, "uTex0");
    const uTex1 = gl.getUniformLocation(prog, "uTex1");
    const uBlend = gl.getUniformLocation(prog, "uBlend");
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);

    function makeTexture(source: TexImageSource): WebGLTexture {
      const tex = gl!.createTexture()!;
      gl!.bindTexture(gl!.TEXTURE_2D, tex);
      gl!.pixelStorei(gl!.UNPACK_FLIP_Y_WEBGL, true);
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, source);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
      return tex;
    }

    function makeFallbackTexture(): WebGLTexture {
      const c = document.createElement("canvas");
      c.width = FRAME_W;
      c.height = FRAME_H;
      const x = c.getContext("2d")!;
      x.fillStyle = "#1B48E8";
      x.fillRect(0, 0, FRAME_W, FRAME_H);
      const hill = (base: number, amp: number, colA: string, colB: string) => {
        const g = x.createLinearGradient(0, base - amp, 0, FRAME_H);
        g.addColorStop(0, colA);
        g.addColorStop(1, colB);
        x.fillStyle = g;
        x.beginPath();
        x.moveTo(0, FRAME_H);
        for (let i = 0; i <= FRAME_W; i += 24) {
          const y =
            base + Math.sin(i * 0.006) * amp * 0.4 + Math.sin(i * 0.017 + 2) * amp * 0.18;
          x.lineTo(i, y);
        }
        x.lineTo(FRAME_W, FRAME_H);
        x.closePath();
        x.fill();
      };
      hill(430, 60, "#57ab5b", "#2e7d32");
      hill(480, 50, "#3f9142", "#27682b");
      return makeTexture(c);
    }

    let stillTex: WebGLTexture | null = null;
    let fallbackTex: WebGLTexture | null = null;
    const frameTexs: WebGLTexture[] = [];
    let videoDone = false;
    let videoFailed = false;
    let lastSampleTime = -1;
    let visible = true;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        stillTex = makeTexture(img);
      } catch {
        stillTex = null;
      }
    };
    img.onerror = () => {
      stillTex = null;
    };
    img.src = HILLS_STILL_URL;

    if (!reduced) {
      video.addEventListener("ended", () => {
        videoDone = true;
      });
      video.addEventListener("error", () => {
        videoFailed = true;
      });
      const p = video.play();
      if (p && p.catch) {
        p.catch(() => {
          videoFailed = true;
        });
      }
    }

    const captureCanvas = document.createElement("canvas");
    captureCanvas.width = FRAME_W;
    captureCanvas.height = FRAME_H;
    const captureCtx = captureCanvas.getContext("2d")!;

    let mx = window.innerWidth / 2;
    let my = window.innerHeight / 2;
    let gustTarget = 0.5;
    let gust = 0.5;
    let parX = 0;
    let parY = 0;

    const onPointer = (e: PointerEvent) => {
      mx = e.clientX;
      my = e.clientY;
      gustTarget = clamp(e.clientX / Math.max(1, window.innerWidth), 0, 1);
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0 },
    );
    io.observe(canvas);

    function sizeCanvas() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(canvas!.clientWidth * dpr);
      const h = Math.round(canvas!.clientHeight * dpr);
      if (w > 0 && (canvas!.width !== w || canvas!.height !== h)) {
        canvas!.width = w;
        canvas!.height = h;
      }
    }

    let raf = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible || document.hidden) return;

      if (!reduced && !videoFailed && !videoDone && video.readyState >= 2 && !video.paused) {
        const t = video.currentTime;
        if (lastSampleTime < 0 || Math.abs(t - lastSampleTime) >= SAMPLE_EVERY) {
          try {
            captureCtx.drawImage(video, 0, 0, FRAME_W, FRAME_H);
            frameTexs.push(makeTexture(captureCanvas));
            lastSampleTime = t;
          } catch {
            videoFailed = true;
            try {
              video.pause();
            } catch {
              /* ignore */
            }
          }
        }
      }
      if (!reduced && video.ended) videoDone = true;

      let tX = 0;
      let tY = 0;
      if (!reduced) {
        const nx = mx / Math.max(1, window.innerWidth);
        const ny = my / Math.max(1, window.innerHeight);
        tX = (0.5 - nx) * 2 * 1.2 * rootPx();
        tY = (0.5 - ny) * 2 * 0.5 * rootPx();
      }
      parX += (tX - parX) * 0.06;
      parY += (tY - parY) * 0.06;
      canvas!.style.transform = `translate3d(${parX.toFixed(1)}px,${parY.toFixed(1)}px,0)`;

      let gustX = 0;
      if (!reduced) {
        gust += (gustTarget - gust) * 0.07;
        const idle =
          ((Math.sin(now * 0.0009) + 0.55 * Math.sin(now * 0.0017 + 1.3)) / 1.55) * 0.09;
        gustX = clamp(gust + idle, 0, 1);
      }

      let tex0: WebGLTexture | null = null;
      let tex1: WebGLTexture | null = null;
      let blend = 0;
      if (frameTexs.length > 1) {
        const f = gustX * (frameTexs.length - 1);
        const i0 = Math.min(frameTexs.length - 2, Math.floor(f));
        tex0 = frameTexs[i0];
        tex1 = frameTexs[i0 + 1];
        blend = clamp(f - i0, 0, 1);
      } else if (frameTexs.length === 1) {
        tex0 = tex1 = frameTexs[0];
      } else if (stillTex) {
        tex0 = tex1 = stillTex;
      } else {
        if (!fallbackTex) {
          try {
            fallbackTex = makeFallbackTexture();
          } catch {
            return;
          }
        }
        tex0 = tex1 = fallbackTex;
      }

      sizeCanvas();
      gl!.viewport(0, 0, canvas!.width, canvas!.height);
      gl!.clear(gl!.COLOR_BUFFER_BIT);
      gl!.useProgram(prog);
      gl!.activeTexture(gl!.TEXTURE0);
      gl!.bindTexture(gl!.TEXTURE_2D, tex0);
      gl!.uniform1i(uTex0, 0);
      gl!.activeTexture(gl!.TEXTURE1);
      gl!.bindTexture(gl!.TEXTURE_2D, tex1);
      gl!.uniform1i(uTex1, 1);
      gl!.uniform1f(uBlend, blend);
      gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("pointermove", onPointer);
      try {
        video.pause();
      } catch {
        /* ignore */
      }
    };
  }, []);

  return (
    <>
      <video
        ref={videoRef}
        className="wind-video"
        muted
        playsInline
        preload="auto"
        crossOrigin="anonymous"
        aria-hidden="true"
        tabIndex={-1}
        src={WIND_VIDEO_URL}
      />
      <canvas ref={canvasRef} id="grassCanvas" aria-hidden="true" />
      <div ref={fallbackRef} className="grass-fallback" aria-hidden="true" />
    </>
  );
}
