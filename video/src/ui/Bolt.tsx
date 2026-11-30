import React from "react";
import { interpolate, random, useCurrentFrame } from "remotion";
import { evolvePath } from "@remotion/paths";
import { C, mono } from "../theme";
import { clamp, expo } from "./motion";

/**
 * The film's motif: the torque stripe. After torquing, a mechanic paints a stripe across the bolt
 * head and the structure, so any later movement shows. Torqra's mark is that bolt and stripe. Here
 * a bolt that is there gets its stripe; a bolt that is missing leaves an empty hole the stripe
 * cannot cross.
 */

const HEX = (cx: number, cy: number, r: number) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  }).join(" ");
const hexPath = (cx: number, cy: number, r: number) => {
  const pts = HEX(cx, cy, r).split(" ");
  return `M ${pts[0]} ${pts.slice(1).map((p) => `L ${p}`).join(" ")} Z`;
};
const circlePath = (cx: number, cy: number, r: number) => `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 ${-r * 2} 0`;

/** Torqra's mark (components/ui/Brand.tsx), drawn: the hex, the washer circle, then the stripe painted across. */
export const BrandMark: React.FC<{ size: number; draw?: number; stripe?: number; color?: string; stripeColor?: string; style?: React.CSSProperties }> = ({ size, draw = 1, stripe = 1, color = C.fg, stripeColor = C.chromate, style }) => {
  const hex = "M 16 2.5 L 27.7 9.25 L 27.7 22.75 L 16 29.5 L 4.3 22.75 L 4.3 9.25 Z";
  const circ = circlePath(16, 16, 5.2);
  const st = "M 7.2 23.6 L 24.8 8.4";
  const e1 = evolvePath(Math.max(0.0001, Math.min(1, draw * 1.4)), hex);
  const e2 = evolvePath(Math.max(0.0001, Math.min(1, (draw - 0.4) / 0.6)), circ);
  const e3 = evolvePath(Math.max(0.0001, stripe), st);
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" style={{ overflow: "visible", ...style }}>
      <path d={hex} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeDasharray={e1.strokeDasharray} strokeDashoffset={e1.strokeDashoffset} />
      <path d={circ} fill="none" stroke={color} strokeWidth={2} strokeDasharray={e2.strokeDasharray} strokeDashoffset={e2.strokeDashoffset} opacity={draw > 0.4 ? 1 : 0} />
      <path d={st} stroke={stripeColor} strokeWidth={3.4} strokeLinecap="butt" strokeDasharray={e3.strokeDasharray} strokeDashoffset={e3.strokeDashoffset} opacity={stripe > 0 ? 1 : 0} />
    </svg>
  );
};

/**
 * One fastener position seen from above, in an SVG already sized in px. `present` 0..1 draws the bolt
 * head; `stripe` 0..1 paints the torque stripe; `empty` shows the bare hole; `flag` rings it red.
 */
export const Fastener: React.FC<{
  x: number; y: number; r: number; present?: number; stripe?: number; empty?: number; flag?: number; ink?: string; label?: string; labelSide?: "left" | "right"; labelColor?: string; hole?: string;
}> = ({ x, y, r, present = 1, stripe = 0, empty = 0, flag = 0, ink = C.fg, label, labelSide = "right", labelColor, hole = "rgb(6,8,10)" }) => {
  const hx = hexPath(x, y, r);
  const e = evolvePath(Math.max(0.0001, present), hx);
  const st = `M ${x - r * 1.5} ${y + r * 1.3} L ${x + r * 1.5} ${y - r * 1.3}`;
  const es = evolvePath(Math.max(0.0001, stripe), st);
  return (
    <g>
      {/* the bore in the structure */}
      <circle cx={x} cy={y} r={r * 0.56} fill={empty > 0 ? hole : "none"} opacity={empty} />
      <circle cx={x} cy={y} r={r * 0.56} fill="none" stroke={ink} strokeWidth={1.6} strokeDasharray="5 5" opacity={empty * 0.9} />
      {/* the bolt head */}
      <path d={hx} fill="none" stroke={ink} strokeWidth={2.4} strokeLinejoin="round" strokeDasharray={e.strokeDasharray} strokeDashoffset={e.strokeDashoffset} opacity={present > 0 ? 1 - empty : 0} />
      <circle cx={x} cy={y} r={r * 0.42} fill="none" stroke={ink} strokeWidth={2.2} opacity={Math.max(0, present * 2 - 1) * (1 - empty)} />
      {stripe > 0 && <path d={st} stroke={C.chromate} strokeWidth={r * 0.32} strokeDasharray={es.strokeDasharray} strokeDashoffset={es.strokeDashoffset} />}
      {flag > 0 && <circle cx={x} cy={y} r={r * (1.55 + (1 - flag) * 0.6)} fill="none" stroke={C.bad} strokeWidth={3} opacity={flag} />}
      {label ? (
        <text x={labelSide === "right" ? x + r * 1.7 : x - r * 1.7} y={y + 6} textAnchor={labelSide === "right" ? "start" : "end"} fontFamily={mono} fontSize={Math.max(16, r * 0.5)} letterSpacing="0.06em" fill={labelColor ?? ink}>{label}</text>
      ) : null}
    </g>
  );
};

/** The mid exit door plug, as a line drawing (illustrative, not to scale), with its four fastener positions. */
export const PLUG_POINTS = (w: number, h: number) => [
  { code: "UL-01", x: w * 0.2, y: h * 0.16 },
  { code: "UR-02", x: w * 0.8, y: h * 0.16 },
  { code: "LL-03", x: w * 0.2, y: h * 0.84 },
  { code: "LR-04", x: w * 0.8, y: h * 0.84 },
];
export const PlugOutline: React.FC<{ w: number; h: number; ink: string; draw?: number; fill?: string }> = ({ w, h, ink, draw = 1, fill = "none" }) => {
  const outer = `M ${w * 0.14} 0 L ${w * 0.86} 0 Q ${w} 0 ${w} ${h * 0.08} L ${w} ${h * 0.92} Q ${w} ${h} ${w * 0.86} ${h} L ${w * 0.14} ${h} Q 0 ${h} 0 ${h * 0.92} L 0 ${h * 0.08} Q 0 0 ${w * 0.14} 0 Z`;
  const win = `M ${w * 0.5} ${h * 0.33} m ${-w * 0.17} 0 a ${w * 0.17} ${w * 0.17} 0 0 1 ${w * 0.34} 0 l 0 ${h * 0.34 - w * 0.34} a ${w * 0.17} ${w * 0.17} 0 0 1 ${-w * 0.34} 0 Z`;
  const e1 = evolvePath(Math.max(0.0001, draw), outer);
  const e2 = evolvePath(Math.max(0.0001, Math.min(1, draw * 1.3 - 0.3)), win);
  return (
    <g>
      <path d={outer} fill={fill} stroke={ink} strokeWidth={2.4} strokeDasharray={e1.strokeDasharray} strokeDashoffset={e1.strokeDashoffset} />
      <rect x={w * 0.07} y={h * 0.05} width={w * 0.86} height={h * 0.9} rx={w * 0.08} fill="none" stroke={ink} strokeWidth={1.2} strokeDasharray="8 8" opacity={draw * 0.55} />
      <path d={win} fill="none" stroke={ink} strokeWidth={2.2} strokeDasharray={e2.strokeDasharray} strokeDashoffset={e2.strokeDashoffset} />
    </g>
  );
};

/** A chromate torque stripe that sweeps across the frame between frames a and b (a transition accent). */
export const StripeSweep: React.FC<{ a: number; b: number; color?: string; width?: number; angle?: number }> = ({ a, b, color = C.chromate, width = 120, angle = -40 }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [a, b], [0, 1], { ...clamp, easing: expo });
  if (f < a || f > b + 2) return null;
  return (
    <div style={{ position: "absolute", left: -400 + p * 2800, top: -300, width, height: 1700, background: color, transform: `rotate(${angle}deg)`, opacity: 1 - Math.max(0, p - 0.85) / 0.15 }} />
  );
};

/** The drawing sheet's registration grid: faint points every 48 px (app/globals.css .sheet-grid). */
export const SheetGrid: React.FC<{ color?: string; opacity?: number; drift?: number }> = ({ color = "rgb(42,49,56)", opacity = 1, drift = 0 }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ position: "absolute", inset: -48, opacity, backgroundImage: `radial-gradient(circle at 24px 24px, ${color} 1.3px, transparent 1.9px)`, backgroundSize: "48px 48px", transform: `translateY(${(f * drift) % 48}px)` }} />
  );
};

/** Sparse drifting dust for dark scenes. */
export const Dust: React.FC<{ n?: number; color?: string; seed?: string; opacity?: number }> = ({ n = 24, color = C.chromate, seed = "d", opacity = 0.35 }) => {
  const f = useCurrentFrame();
  return (
    <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none", opacity }}>
      {Array.from({ length: n }, (_, i) => {
        const x0 = random(`${seed}x${i}`) * 1920, y0 = random(`${seed}y${i}`) * 1080;
        const sp = 0.12 + random(`${seed}s${i}`) * 0.3;
        const y = (y0 - f * sp + 1080 * 4) % 1080;
        const x = x0 + Math.sin((f + i * 40) / 70) * 12;
        const r = 0.8 + random(`${seed}r${i}`) * 1.6;
        return <circle key={i} cx={x} cy={y} r={r} fill={color} opacity={0.3 + 0.7 * Math.abs(Math.sin((f + i * 17) / 34))} />;
      })}
    </svg>
  );
};

/** A condition tag, as the app prints them (.tag): mono caps in a ruled box with a small ring. */
export const Tag: React.FC<{ tone: "ok" | "warn" | "bad" | "void" | "chromate"; children: React.ReactNode; size?: number; card?: boolean; style?: React.CSSProperties }> = ({ tone, children, size = 15, card, style }) => {
  const col = { ok: card ? C.okCard : C.ok, warn: card ? C.warnCard : C.warn, bad: card ? C.badCard : C.bad, void: C.void, chromate: C.chromate }[tone];
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: size * 0.5, border: `1.5px solid ${col}`, color: col, fontFamily: mono, fontWeight: 600, fontSize: size, letterSpacing: "0.16em", textTransform: "uppercase", padding: `${size * 0.3}px ${size * 0.6}px`, whiteSpace: "nowrap", ...style }}>
      <span style={{ width: size * 0.5, height: size * 0.5, borderRadius: "50%", border: `1.5px solid ${col}` }} />{children}
    </span>
  );
};

/** A rubber stamp that slams in at `at` (local frame). */
export const Slam: React.FC<{ at: number; children: React.ReactNode; rot?: number; style?: React.CSSProperties }> = ({ at, children, rot = -5, style }) => {
  const f = useCurrentFrame();
  const s = interpolate(f, [at, at + 7], [2.2, 1], { ...clamp, easing: expo });
  const o = interpolate(f, [at, at + 3], [0, 1], clamp);
  return <div style={{ display: "inline-block", opacity: o, transform: `scale(${s}) rotate(${rot}deg)`, ...style }}>{children}</div>;
};

/** An inspector's round ink stamp (the app's InspectorStamp): label, initials, date. */
export const InkStamp: React.FC<{ label: string; initials: string; date: string; size?: number; color?: string }> = ({ label, initials, date, size = 120, color = C.stamp }) => (
  <div style={{ width: size, height: size, borderRadius: "50%", border: `${size * 0.035}px solid ${color}`, boxShadow: `inset 0 0 0 ${size * 0.05}px transparent, inset 0 0 0 ${size * 0.075}px ${color}`, color, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: mono, transform: "rotate(-8deg)" }}>
    <div style={{ fontSize: size * 0.12, letterSpacing: "0.2em" }}>{label}</div>
    <div style={{ fontSize: size * 0.3, fontWeight: 600, lineHeight: 1.05 }}>{initials}</div>
    <div style={{ fontSize: size * 0.1, letterSpacing: "0.12em" }}>{date}</div>
  </div>
);
