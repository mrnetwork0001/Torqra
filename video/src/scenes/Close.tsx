import React from "react";
import { interpolate } from "remotion";
import { C, mono, sans } from "../theme";
import { clamp, expo } from "../ui/motion";
import { BrandMark, Dust, Fastener, SheetGrid } from "../ui/Bolt";
import { Words } from "../ui/Words";
import { Fill, In, Logo, useCue } from "./common";

/** Four bolts, all there, each with its torque stripe; the mark, the line, the URL. */
export const Close: React.FC = () => {
  const { f, rel } = useCue("close");
  const tName = rel("Torqra."), tThe = rel("The"), tChecks = rel("checks.");
  const mark = interpolate(f, [tName - 6, tName + 14], [0, 1], { ...clamp, easing: expo });
  return (
    <Fill bg={C.page}>
      <SheetGrid opacity={0.6} />
      <Dust n={18} seed="close" opacity={0.3} />
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {[0, 1, 2, 3].map((i) => (
          <Fastener key={i} x={720 + i * 160} y={190} r={34} present={interpolate(f, [i * 5, i * 5 + 14], [0, 1], clamp)} stripe={interpolate(f, [18 + i * 7, 26 + i * 7], [0, 1], clamp)} ink={C.fg} />
        ))}
      </svg>
      <div style={{ position: "absolute", left: 0, right: 0, top: 330, display: "flex", justifyContent: "center", alignItems: "center", gap: 34, opacity: mark, transform: `translateY(${(1 - mark) * 20}px)` }}>
        <BrandMark size={110} draw={mark} stripe={interpolate(f, [tName + 4, tName + 12], [0, 1], clamp)} />
        <span style={{ fontFamily: sans, fontWeight: 600, fontSize: 104, letterSpacing: "0.22em" }}>TORQRA</span>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 500, textAlign: "center", fontFamily: sans, fontWeight: 300, fontSize: 70, letterSpacing: "-0.03em" }}>
        <Words text="The checklist says it's done." at={tThe - 2} every={4} />{" "}
        <Words text="Torqra checks." at={tChecks - 10} every={8} stamp={{ "checks.": C.chromate }} />
      </div>
      <In at={tChecks + 14} style={{ position: "absolute", left: 0, right: 0, top: 640, textAlign: "center" }}>
        <span style={{ fontFamily: mono, fontSize: 34, color: C.fg, letterSpacing: "0.04em", borderBottom: `3px solid ${C.chromate}`, paddingBottom: 6 }}>torqra-zmsxc.web.app</span>
      </In>
      <In at={tChecks + 24} style={{ position: "absolute", left: 0, right: 0, top: 760, display: "flex", justifyContent: "center", alignItems: "center", gap: 22 }}>
        <Logo src="firebase-mark.png" h={52} />
        <span style={{ fontSize: 28, color: C.dim }}>Firebase AI Logic</span>
        <Logo src="gemini-sparkle.svg" h={38} style={{ marginLeft: 16 }} />
        <span style={{ fontSize: 28, color: C.dim }}>Gemini</span>
        <span style={{ fontFamily: mono, fontSize: 24, color: C.chromate, marginLeft: 30, letterSpacing: "0.06em" }}>#BuildHybridAI 2026</span>
      </In>
      <In at={tChecks + 30} style={{ position: "absolute", left: 0, right: 0, top: 1030, textAlign: "center", fontFamily: sans, fontSize: 13, color: C.faint }}>
        Demo software, not for use on real aircraft. The Android robot is reproduced from work created and shared by Google, used under the Creative Commons 3.0 Attribution License.
      </In>
    </Fill>
  );
};
