import React from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { scene, wordAt } from "../timing";
import { C, mono, sans } from "../theme";
import { clamp, expo, pop } from "../ui/motion";
import live from "../../data/live.json";
import ntsb from "../../data/ntsb.json";

/** Scene-local frame and word cues: rel("word", n) is when the nth "word" is spoken, scene-local. */
export function useCue(id: string) {
  const s = scene(id);
  const f = useCurrentFrame();
  const rel = (w: string, n = 0) => wordAt(id, w, n) - s.from;
  return { s, f, rel, dur: s.durationInFrames };
}
export const lineStartLocal = (s: { from: number; lines: { startFrame: number }[] }, i: number) => s.lines[i].startFrame - s.from;
export const lineEndLocal = (s: { from: number; lines: { words: { end: number }[] }[] }, i: number) => s.lines[i].words[s.lines[i].words.length - 1].end - s.from;

export const Fill: React.FC<{ bg: string; children: React.ReactNode; color?: string }> = ({ bg, children, color = C.fg }) => (
  <AbsoluteFill style={{ background: bg, fontFamily: sans, color, overflow: "hidden" }}>{children}</AbsoluteFill>
);

/** The app's kicker: mono caps, a number in chromate. */
export const Kicker: React.FC<{ n?: string; children: React.ReactNode; color?: string; accent?: string; size?: number; style?: React.CSSProperties }> = ({ n, children, color = C.faint, accent = C.chromate, size = 17, style }) => (
  <div style={{ fontFamily: mono, fontSize: size, letterSpacing: "0.18em", textTransform: "uppercase", color, display: "flex", alignItems: "center", gap: 14, ...style }}>
    {n ? <span style={{ color: accent, fontWeight: 500 }}>{n}</span> : null}{n ? <span>·</span> : null}{children}
  </div>
);

/** Fade, rise and un-blur for any block. */
export const In: React.FC<{ at: number; dur?: number; y?: number; x?: number; children: React.ReactNode; style?: React.CSSProperties; out?: number }> = ({ at, dur = 16, y = 26, x = 0, children, style, out }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [at, at + dur], [0, 1], { ...clamp, easing: expo });
  const o = out != null ? interpolate(f, [out, out + 10], [1, 0], clamp) : 1;
  return <div style={{ opacity: p * o, transform: `translate(${(1 - p) * x}px, ${(1 - p) * y}px)`, filter: p < 1 ? `blur(${(1 - p) * 7}px)` : undefined, ...style }}>{children}</div>;
};

/** A task card (card stock, binder holes down the left) that pops in at `at`. */
export const TaskCard: React.FC<{ at: number; left: number; top: number; width: number; height?: number; children: React.ReactNode; style?: React.CSSProperties; out?: number; holes?: boolean }> = ({ at, left, top, width, height, children, style, out, holes = true }) => {
  const f = useCurrentFrame();
  const p = pop(f, at);
  const o = interpolate(f, [at, at + 8], [0, 1], clamp) * (out != null ? interpolate(f, [out, out + 10], [1, 0], clamp) : 1);
  return (
    <div style={{
      position: "absolute", left, top, width, height, opacity: o, transform: `translateY(${(1 - p) * 30}px) rotate(${(1 - p) * -1.2}deg)`, transformOrigin: "50% 100%",
      background: C.card, color: C.cardInk, boxShadow: "0 0 0 1px rgba(199,195,179,0.9), 0 30px 70px rgba(0,0,0,0.42)", fontFamily: sans, paddingLeft: holes ? 46 : 0, ...style,
    }}>
      {holes ? [0.18, 0.5, 0.82].map((y) => <span key={y} style={{ position: "absolute", left: 16, top: `${y * 100}%`, width: 14, height: 14, borderRadius: 7, background: C.page, transform: "translateY(-7px)" }} />) : null}
      {children}
    </div>
  );
};

/** A dark panel card (the app's .panel), popping in. */
export const Panel: React.FC<{ at: number; left: number; top: number; width: number; children: React.ReactNode; style?: React.CSSProperties; out?: number; accent?: string }> = ({ at, left, top, width, children, style, out, accent }) => {
  const f = useCurrentFrame();
  const p = pop(f, at);
  const o = interpolate(f, [at, at + 8], [0, 1], clamp) * (out != null ? interpolate(f, [out, out + 10], [1, 0], clamp) : 1);
  return (
    <div style={{
      position: "absolute", left, top, width, opacity: o, transform: `translateY(${(1 - p) * 26}px) scale(${0.95 + 0.05 * p})`,
      background: "rgba(19,23,27,0.94)", border: `1px solid ${C.rule}`, borderTop: accent ? `3px solid ${accent}` : undefined, padding: "22px 26px", fontFamily: sans, color: C.fg,
      boxShadow: "0 30px 70px rgba(0,0,0,0.45)", ...style,
    }}>{children}</div>
  );
};

/** A drawing title block row (the app's figure footer): ruled cells of key and value. */
export const TitleBlock: React.FC<{ cells: [string, string][]; ink?: string; faint?: string; size?: number; style?: React.CSSProperties }> = ({ cells, ink = C.dim, faint = C.faint, size = 14, style }) => (
  <div style={{ display: "flex", borderLeft: `1px solid ${C.rule}`, borderTop: `1px solid ${C.rule}`, fontFamily: mono, fontSize: size, ...style }}>
    {cells.map(([k, v]) => (
      <div key={k} style={{ flex: "1 1 auto", borderRight: `1px solid ${C.rule}`, borderBottom: `1px solid ${C.rule}`, padding: "8px 12px", whiteSpace: "nowrap" }}>
        <span style={{ textTransform: "uppercase", letterSpacing: "0.14em", color: faint }}>{k}</span>
        <span style={{ marginLeft: 10, color: ink }}>{v}</span>
      </div>
    ))}
  </div>
);

export const Logo: React.FC<{ src: string; h: number; style?: React.CSSProperties }> = ({ src, h, style }) => <Img src={staticFile(`logos/${src}`)} style={{ height: h, width: "auto", ...style }} />;

/** Every figure from the live app (data/live.json) and the NTSB report (data/ntsb.json). */
export type Live = {
  records?: { count: number; chainsVerified: number; chainsTotal: number; readUtc: string };
  remoteConfig?: { torqueSpecFtLbs: number; escalationThreshold: number; minVisionConfidence: number; cloudModel: string };
  flow?: Record<string, { readUtc: string; decision?: Record<string, string | null>; attempts?: string[]; models?: string[]; latenciesMs?: number[]; primaryLatencyMs?: number | null; secondLatencyMs?: number | null; fallbackLine?: string | null; tools?: string[]; toolCallCount?: number | null; headline?: string | null; measured?: string | null; frameHashes?: string[]; headHash?: string | null; chainLine?: string | null; panel?: string | null; refusedLine?: string | null }>;
  aiLogic?: { calls: number; withAppCheckHeader: number; models: string[]; statuses: Record<string, number> };
  ondevice?: { readout?: { attempts?: string[]; primaryLatencyMs?: number | null; readUtc?: string }; decision?: Record<string, string | null> };
  extension?: { route?: string | null; status?: string | null; items?: number | null };
};
export const LIVE = live as unknown as Live;
export const NTSB = ntsb as unknown as { facts: { altitudeFt: number; bolts: number; date: string; aircraft: string; blanketsDate: string }; investigation: string };

/** The code's own refusal text (lib/inspection-core.ts executeTorqraTool) and the tool names (TORQRA_FUNCTION_DECLARATIONS). */
export const UNLOCK_REFUSED = "Unlock refused: the deterministic airworthiness rules still block release. A model cannot unlock the interlock.";
export const TOOLS = ["lookupFastenerSpec", "lockFlightReleaseInterlock", "highlightLaserReticle", "synthesizeRepairOverlaySchematic"];
export const short = (h: string, a = 10, b = 8) => `${h.slice(0, a)}…${h.slice(-b)}`;
export const Mono: React.FC<{ children: React.ReactNode; size?: number; color?: string; style?: React.CSSProperties }> = ({ children, size = 18, color = C.dim, style }) => (
  <span style={{ fontFamily: mono, fontSize: size, color, letterSpacing: "0.02em", ...style }}>{children}</span>
);
export const ease = (f: number, a: number, d = 18) => interpolate(f, [a, a + d], [0, 1], { ...clamp, easing: expo });
