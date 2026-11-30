"use client";

import { useEffect, useRef } from "react";

/**
 * "The hangar floor": the page background.
 *
 * A faint drafting grid with hex bolt marks scattered on it. A camera scan beam sweeps
 * slowly down the screen; as it crosses a bolt, the bolt is checked: a ring pulses and a
 * reading types itself in (fastener, confidence, torque, where it ran). Now and then a bolt
 * is missing and flags red. Grid points brighten near the pointer.
 *
 * One fixed canvas, at most ~40 fps, paused in hidden tabs, a still grid under
 * prefers-reduced-motion. Decorative only: aria-hidden, no pointer events.
 * `quiet` keeps the grid, the drifting light and the pointer glow, without bolts or beam.
 */

const CODES = ["UL-01", "UR-02", "LL-03", "LR-04", "PAD-05", "J1-BUS", "GND-03", "BNUT-01", "FLG-03", "J2-AUX"];

function rnd(n: number) {
  return Math.floor(Math.random() * n);
}
function hex4() {
  return Math.random().toString(16).slice(2, 6);
}

function okReading(code: string): string {
  const pick = rnd(5);
  if (pick === 0) return `${code} · bolt + pin · ${90 + rnd(9)}%`;
  if (pick === 1) return `${code} · torque ${44 + rnd(4)}.${rnd(10)} ft-lbs`;
  if (pick === 2) return `${code} · on device · ${9 + rnd(30)} ms`;
  if (pick === 3) return `${code} · sha-256 ${hex4()}…${hex4()}`;
  return `${code} · verified`;
}

interface Bolt {
  x: number;
  y: number;
  missing: boolean;
  checked: boolean;
  ring: number; // ring radius after check
  life: number; // from 1 to 0 after the check
  label: string;
  shown: number; // characters typed so far
  born: number;
}

function rgbVar(name: string, fallback: string): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return (v || fallback).split(/\s+/).join(",");
}

export function HangarField({ quiet = false }: { quiet?: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const C = {
      chromate: rgbVar("--chromate-rgb", "200 210 91"),
      fg: rgbVar("--fg-rgb", "230 233 235"),
      bad: rgbVar("--bad-rgb", "226 85 75"),
      ok: rgbVar("--ok-rgb", "111 181 133"),
    };

    let W = 0;
    let H = 0;
    let STEP = 48;
    let cols = 0;
    let rows = 0;
    let bolts: Bolt[] = [];
    const mouse = { x: -9999, y: -9999 };
    let last = 0;
    let raf = 0;
    let running = true;
    let beamY = -120;
    let spawnAt = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      STEP = W < 700 ? 40 : 48;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(W / STEP) + 1;
      rows = Math.ceil(H / STEP) + 1;
      if (reduce) draw(0, 0);
    };

    const spawnBolt = (now: number) => {
      // place it below the beam so it gets scanned on this pass
      const minRow = Math.max(1, Math.ceil((beamY + 60) / STEP));
      if (minRow >= rows - 1) return;
      const gx = 1 + rnd(cols - 2);
      const gy = minRow + rnd(Math.max(1, rows - 1 - minRow));
      const x = gx * STEP;
      const y = gy * STEP;
      if (bolts.some((b) => Math.abs(b.x - x) < STEP * 3 && Math.abs(b.y - y) < STEP * 2)) return;
      const missing = Math.random() < 0.14;
      const code = CODES[rnd(CODES.length)];
      bolts.push({
        x,
        y,
        missing,
        checked: false,
        ring: 0,
        life: 1,
        label: missing ? (Math.random() < 0.5 ? `${code} · NO BOLT` : `${code} · RECORD MISMATCH`) : okReading(code),
        shown: 0,
        born: now,
      });
    };

    const drawHex = (x: number, y: number, r: number) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 6;
        const px = x + r * Math.cos(a);
        const py = y + r * Math.sin(a);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };

    function draw(dt: number, now: number) {
      ctx!.clearRect(0, 0, W, H);

      // light drifting across the floor
      const gx = W * (0.5 + 0.36 * Math.sin(now / 9500));
      const gy = H * (0.42 + 0.3 * Math.cos(now / 12000));
      const glow = ctx!.createRadialGradient(gx, gy, 0, gx, gy, Math.max(W, H) * 0.6);
      glow.addColorStop(0, `rgba(${C.chromate},0.045)`);
      glow.addColorStop(1, `rgba(${C.chromate},0)`);
      ctx!.fillStyle = glow;
      ctx!.fillRect(0, 0, W, H);

      // drafting points; brighter and chromate near the pointer
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const px = i * STEP;
          const py = j * STEP;
          const dx = px - mouse.x;
          const dy = py - mouse.y;
          const near = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / 200);
          if (near > 0.04) {
            ctx!.fillStyle = `rgba(${C.chromate},${0.18 + near * 0.55})`;
            const s = 1.4 + near * 1.6;
            ctx!.fillRect(px - s / 2, py - s / 2, s, s);
          } else {
            ctx!.fillStyle = `rgba(${C.fg},0.1)`;
            ctx!.fillRect(px - 0.7, py - 0.7, 1.4, 1.4);
          }
        }
      }
      if (reduce || quiet) return;

      // the scan beam
      beamY += 54 * dt;
      if (beamY > H + 140) beamY = -140;
      const band = ctx!.createLinearGradient(0, beamY - 70, 0, beamY + 4);
      band.addColorStop(0, `rgba(${C.chromate},0)`);
      band.addColorStop(1, `rgba(${C.chromate},0.07)`);
      ctx!.fillStyle = band;
      ctx!.fillRect(0, beamY - 70, W, 74);
      ctx!.fillStyle = `rgba(${C.chromate},0.32)`;
      ctx!.fillRect(0, beamY, W, 1);

      // bolts
      ctx!.font = '500 10px "IBM Plex Mono", ui-monospace, Menlo, monospace';
      ctx!.textBaseline = "middle";
      for (let k = bolts.length - 1; k >= 0; k--) {
        const b = bolts[k];
        const fadeIn = Math.min(1, (now - b.born) / 900);
        if (!b.checked && beamY >= b.y) b.checked = true;

        const col = b.checked ? (b.missing ? C.bad : C.chromate) : C.fg;
        const a = (b.checked ? 0.75 * b.life : 0.22) * fadeIn;
        ctx!.lineWidth = 1;
        if (b.missing) {
          ctx!.setLineDash([3, 3]);
          ctx!.strokeStyle = `rgba(${col},${a})`;
          ctx!.beginPath();
          ctx!.arc(b.x, b.y, 6, 0, Math.PI * 2);
          ctx!.stroke();
          ctx!.setLineDash([]);
        } else {
          ctx!.strokeStyle = `rgba(${col},${a})`;
          drawHex(b.x, b.y, 6);
          ctx!.stroke();
          ctx!.beginPath();
          ctx!.arc(b.x, b.y, 2, 0, Math.PI * 2);
          ctx!.stroke();
        }

        if (b.checked) {
          // check ring
          b.ring += 30 * dt;
          if (b.ring < 26) {
            ctx!.strokeStyle = `rgba(${b.missing ? C.bad : C.chromate},${Math.max(0, 0.5 - b.ring / 52)})`;
            ctx!.beginPath();
            ctx!.arc(b.x, b.y, 6 + b.ring, 0, Math.PI * 2);
            ctx!.stroke();
          }
          // the reading types in, holds, fades
          b.shown = Math.min(b.label.length, b.shown + 30 * dt);
          if (b.shown >= b.label.length) b.life -= 0.22 * dt;
          ctx!.fillStyle = `rgba(${b.missing ? C.bad : C.fg},${Math.max(0, b.life) * (b.missing ? 0.75 : 0.45)})`;
          ctx!.fillText(b.label.slice(0, Math.floor(b.shown)), b.x + 13, b.y);
          if (b.life <= 0) bolts.splice(k, 1);
        }
      }
    }

    const frame = (now: number) => {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      if (now - last < 24) return;
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      if (!reduce && !quiet && now > spawnAt && bolts.length < (W < 700 ? 6 : 14)) {
        spawnBolt(now);
        spawnAt = now + 260 + Math.random() * 520;
      }
      draw(dt, now);
    };

    const onMove = (e: PointerEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };
    const onLeave = () => {
      mouse.x = -9999;
      mouse.y = -9999;
    };
    const onVis = () => {
      running = !document.hidden;
      if (running && !reduce) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      } else cancelAnimationFrame(raf);
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", onVis);
    if (!reduce) raf = requestAnimationFrame(frame);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      bolts = [];
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [quiet]);

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-0 h-full w-full print:hidden" />;
}
