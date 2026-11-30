import React from "react";
import { interpolate } from "remotion";
import { C, mono, sans } from "../theme";
import { clamp, expo } from "../ui/motion";
import { Browser, markOf } from "../ui/Footage";
import { SheetGrid, Tag } from "../ui/Bolt";
import { Words } from "../ui/Words";
import { Fill, In, Kicker, ease, useCue } from "./common";

/** The app's default mechanic note (lib/blueprints.ts), and the identifiers Stage 0 strips from it on the device. */
const NOTE: [string, boolean][] = [
  ["Inspector ", false], ["A&P-449182", true], [" (SSN ", false], ["412-88-9014", true], [") scanning Tail ", false], ["#N7379A", true], [" (", false], ["ITAR-994810", true], [") aft MED door plug…", false],
];

/** The gap between the record and the hardware, and why the check cannot live in the cloud. */
export const Gap: React.FC = () => {
  const { f, rel } = useCue("gap");
  const tOnly = rel("Only"), tBut = rel("But"), tNo = rel("no"), tBadge = rel("badge");
  const away = interpolate(f, [tBut - 6, tBut + 14], [0, 1], { ...clamp, easing: expo });
  const bars = [0, 1, 2, 3].map((i) => interpolate(f, [tNo - 4 + i * 4, tNo + 6 + i * 4], [1, 0.12], clamp));
  return (
    <Fill bg={C.page}>
      <SheetGrid opacity={0.6} />
      <div style={{ position: "absolute", left: 120, top: 150, width: 760 }}>
        <In at={0}><Kicker n="01">The gap</Kicker></In>
        <div style={{ marginTop: 34, fontFamily: sans, fontWeight: 300, fontSize: 64, letterSpacing: "-0.03em", lineHeight: 1.08, opacity: 1 - away * 0.75 }}>
          <Words text="Paperwork records what someone said was done." at={4} every={4} />
          <div style={{ marginTop: 22 }}><Words text="Only looking confirms the hardware." at={tOnly - 4} every={4} accent={{ "looking": C.chromate }} /></div>
        </div>
      </div>
      {/* the landing page's own task card: signed off on every step, refused by the camera */}
      <div style={{ opacity: 1 - away, transform: `translateX(${away * 120}px)` }}>
        <Browser name="landing" label="torqra-zmsxc.web.app" live width={900} left={940} top={150} startFrom={20} enter={0} stopAt={markOf("landing", "landing.procedure", 190) - 2}
          cams={[{ f: 0, rect: { x: 860, y: 90, w: 640, h: 760 }, z: 1.55 }, { f: tOnly, rect: { x: 900, y: 560, w: 600, h: 300 }, z: 1.75 }]} />
      </div>
      {/* no signal */}
      <div style={{ position: "absolute", left: 960, top: 200, opacity: away }}>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 14, height: 150 }}>
          {bars.map((b, i) => <div key={i} style={{ width: 34, height: 40 + i * 36, background: b > 0.5 ? C.fg : "transparent", border: `2px solid ${b > 0.5 ? C.fg : C.rule}`, opacity: 0.25 + 0.75 * b }} />)}
          <div style={{ marginLeft: 34, paddingBottom: 6 }}>
            <In at={tNo + 10}><Tag tone="bad" size={18}>0-bar bay</Tag></In>
            <In at={tNo + 16} style={{ marginTop: 16, fontFamily: mono, fontSize: 19, color: C.dim, lineHeight: 1.6 }}>Fuselage · avionics bay · engine cell</In>
          </div>
        </div>
      </div>
      {/* sensitive identifiers in every frame, redacted before any model reads them */}
      <div style={{ position: "absolute", left: 960, top: 470, width: 860, opacity: ease(f, tBadge - 20) }}>
        <div style={{ fontFamily: mono, fontSize: 15, letterSpacing: "0.18em", color: C.faint, marginBottom: 16 }}>MECHANIC NOTE · STAGE 0 · ON DEVICE</div>
        <div style={{ fontFamily: mono, fontSize: 25, lineHeight: 1.75, color: C.fg, border: `1px solid ${C.rule}`, padding: "18px 22px", background: C.panel }}>
          {NOTE.map(([t, secret], i) => {
            const k = interpolate(f, [tBadge + 12 + i * 3, tBadge + 24 + i * 3], [0, 1], { ...clamp, easing: expo });
            return secret ? (
              <span key={i} style={{ position: "relative", display: "inline-block" }}>
                <span style={{ color: C.warn }}>{t}</span>
                <span style={{ position: "absolute", left: -2, top: 6, bottom: 6, width: `calc(${k * 100}% + 4px)`, background: C.fg }} />
              </span>
            ) : <span key={i}>{t}</span>;
          })}
        </div>
      </div>
    </Fill>
  );
};
