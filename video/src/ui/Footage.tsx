import React from "react";
import { AbsoluteFill, Freeze, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import footage from "../footage.json";
import { C, mono, sans } from "../theme";
import { clamp, soft } from "./motion";

export interface Rect { x: number; y: number; w: number; h: number }
export interface Clip { file: string; width: number; height: number; durationFrames: number; marks?: Record<string, number>; rects?: Record<string, Rect | null>; viewport?: { w: number; h: number } }
const LIB = footage as unknown as Record<string, Clip>;
export const clip = (name: string): Clip | undefined => LIB[name];
export const has = (name: string) => Boolean(LIB[name]);
export const markOf = (name: string, m: string, fallback = 0) => clip(name)?.marks?.[m] ?? fallback;
export const rectOf = (name: string, r: string): Rect | undefined => clip(name)?.rects?.[r] ?? undefined;

/** The page the footage was recorded at, in CSS pixels. */
export const PAGE = { w: 1600, h: 900 };

/** A camera keyframe: at local frame `f`, centre on `rect` (page CSS px) at `z` times the fit. */
export interface Cam { f: number; rect?: Rect | string; z?: number; dx?: number; dy?: number }

function camAt(f: number, cams: Cam[], name: string, page: { w: number; h: number }) {
  const pts = cams.map((c) => {
    const r = typeof c.rect === "string" ? rectOf(name, c.rect) : c.rect;
    return { f: c.f, z: c.z ?? (r ? 1.5 : 1), cx: (r ? r.x + r.w / 2 : page.w / 2) + (c.dx ?? 0), cy: (r ? r.y + r.h / 2 : page.h / 2) + (c.dy ?? 0) };
  });
  if (!pts.length) return { z: 1, cx: page.w / 2, cy: page.h / 2 };
  if (f <= pts[0].f) return pts[0];
  for (let i = 1; i < pts.length; i++) {
    if (f <= pts[i].f) {
      const a = pts[i - 1], b = pts[i];
      const t = interpolate(f, [a.f, b.f], [0, 1], { ...clamp, easing: soft });
      return { z: a.z + (b.z - a.z) * t, cx: a.cx + (b.cx - a.cx) * t, cy: a.cy + (b.cy - a.cy) * t };
    }
  }
  return pts[pts.length - 1];
}

/** The clip itself, playing from `startFrom`, holding its first frame for `hold` frames and its last frame at the end. */
const Player: React.FC<{ c: Clip; startFrom: number; hold: number; stopAt?: number; w: number; h: number; rate?: number }> = ({ c, startFrom, hold, stopAt, w, h, rate = 1 }) => {
  const f = useCurrentFrame();
  const last = Math.min(c.durationFrames - 2, stopAt ?? Infinity);
  const pos = Math.max(0, f - hold) * rate + startFrom;
  const video = <OffthreadVideo src={staticFile(c.file)} startFrom={Math.round(startFrom)} muted playbackRate={rate} style={{ width: w, height: h }} />;
  if (f < hold) return <Freeze frame={0}>{video}</Freeze>;
  if (pos >= last) return <Freeze frame={Math.max(0, Math.floor((last - startFrom) / rate))}>{video}</Freeze>;
  return <Sequence from={hold} layout="none">{video}</Sequence>;
};

/**
 * A browser window playing a recorded clip of the app, with a camera that eases between keyframes.
 * `label` names the page; `url` is shown only for clips recorded on the live production site.
 */
export const Browser: React.FC<{
  name: string; label: string; live?: boolean; width: number; left: number; top: number;
  startFrom?: number; cams?: Cam[]; enter?: number; exit?: number; style?: React.CSSProperties; hold?: number; light?: boolean; stopAt?: number; rate?: number;
}> = ({ name, label, live, width, left, top, startFrom = 0, cams = [], enter = 0, exit, style, hold = 0, light, stopAt, rate }) => {
  const f = useCurrentFrame();
  const c = clip(name);
  const bar = 40;
  const PH = c ? Math.round((PAGE.w * c.height) / c.width) : PAGE.h;
  const vh = (width * PAGE.h) / PAGE.w;
  const k = width / PAGE.w;
  const cam = camAt(f, cams, name, { w: PAGE.w, h: PAGE.h });
  const s = cam.z;
  const tx = Math.min(0, Math.max(width - PAGE.w * k * s, width / 2 - cam.cx * k * s));
  const ty = Math.min(0, Math.max(vh - PH * k * s, vh / 2 - cam.cy * k * s));
  const inP = interpolate(f, [enter, enter + 20], [0, 1], { ...clamp, easing: soft });
  const outP = exit != null ? interpolate(f, [exit, exit + 14], [0, 1], { ...clamp, easing: soft }) : 0;
  return (
    <div style={{
      position: "absolute", left, top, width, height: vh + bar, overflow: "hidden", background: C.page,
      boxShadow: light ? "0 0 0 1px rgba(21,24,27,0.25), 0 40px 90px rgba(21,24,27,0.28)" : "0 0 0 1px rgba(230,233,235,0.14), 0 50px 110px rgba(0,0,0,0.6)",
      opacity: inP * (1 - outP), transform: `translateY(${(1 - inP) * 40 - outP * 30}px) scale(${0.97 + 0.03 * inP})`, ...style,
    }}>
      <div style={{ height: bar, display: "flex", alignItems: "center", gap: 9, padding: "0 16px", background: "rgb(19,23,27)", borderBottom: "1px solid rgba(230,233,235,0.08)" }}>
        {[0, 1, 2].map((i) => <span key={i} style={{ width: 10, height: 10, borderRadius: 5, background: "rgba(230,233,235,0.16)" }} />)}
        <div style={{ marginLeft: 14, flex: 1, height: 24, background: "rgba(230,233,235,0.05)", display: "flex", alignItems: "center", padding: "0 12px", fontFamily: mono, fontSize: 13, color: "rgba(230,233,235,0.62)", letterSpacing: "0.02em" }}>
          <span style={{ width: 7, height: 7, background: live ? C.ok : C.chromate, marginRight: 10 }} />{label}
        </div>
      </div>
      <div style={{ position: "relative", width, height: vh, overflow: "hidden", background: C.page }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: PAGE.w, height: PH, transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${k * s})` }}>
          {c ? <Player c={c} startFrom={startFrom} hold={hold} stopAt={stopAt} w={PAGE.w} h={PH} rate={rate} /> : (
            <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", fontFamily: sans, color: C.faint, fontSize: 30, background: C.panel }}>recording “{name}” not captured yet</AbsoluteFill>
          )}
        </div>
      </div>
    </div>
  );
};

/** A phone playing a recorded clip (390x844 CSS px). */
export const Phone: React.FC<{ name: string; height: number; left: number; top: number; startFrom?: number; enter?: number; hold?: number; scrollY?: number }> = ({ name, height, left, top, startFrom = 0, enter = 0, hold = 0 }) => {
  // Every phone clip is 390x844 CSS px at 2x (780x1688), so one frame size fits all.
  const f = useCurrentFrame();
  const c = clip(name);
  const w = (height * 390) / 844;
  const inP = interpolate(f, [enter, enter + 22], [0, 1], { ...clamp, easing: soft });
  const pad = 14;
  return (
    <div style={{ position: "absolute", left, top, width: w + pad * 2, height: height + pad * 2, borderRadius: 54, background: "rgb(8,10,12)", padding: pad,
      boxShadow: "0 0 0 2px rgba(230,233,235,0.16), 0 50px 100px rgba(0,0,0,0.6)", opacity: inP, transform: `translateY(${(1 - inP) * 60}px)` }}>
      <div style={{ width: w, height, borderRadius: 42, overflow: "hidden", background: C.page, position: "relative" }}>
        {c ? <Player c={c} startFrom={startFrom} hold={hold} w={w} h={height} /> : null}
      </div>
    </div>
  );
};

/** A tablet (landscape) playing a native-app recording at its own aspect. */
export const Tablet: React.FC<{ name: string; width: number; left: number; top: number; startFrom?: number; stopAt?: number; enter?: number; hold?: number; label?: string; visible?: number; exit?: number }> = ({ name, width, left, top, startFrom = 0, stopAt, enter = 0, hold = 0, visible = 1, exit }) => {
  const f = useCurrentFrame();
  const c = clip(name);
  const h = c ? Math.round((width * c.height) / c.width) : Math.round(width * 0.625);
  const inP = interpolate(f, [enter, enter + 20], [0, 1], { ...clamp, easing: soft }) * (exit != null ? interpolate(f, [exit, exit + 12], [1, 0], clamp) : 1);
  const pad = 16;
  const vh = Math.round(h * visible);
  return (
    <div style={{ position: "absolute", left, top, width: width + pad * 2, height: vh + pad * 2, borderRadius: 34, background: "rgb(8,10,12)", padding: pad,
      boxShadow: "0 0 0 2px rgba(230,233,235,0.16), 0 50px 100px rgba(0,0,0,0.6)", opacity: inP, transform: `translateY(${(1 - inP) * 50}px) scale(${0.97 + 0.03 * inP})` }}>
      <div style={{ width, height: vh, borderRadius: 18, overflow: "hidden", background: C.page, position: "relative" }}>
        {c ? <Player c={c} startFrom={startFrom} hold={hold} stopAt={stopAt} w={width} h={h} /> : null}
      </div>
    </div>
  );
};
