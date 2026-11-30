import React from "react";
import { AbsoluteFill } from "remotion";
import { C, mono, sans, stencil } from "./theme";
import { BrandMark, Fastener, PLUG_POINTS, PlugOutline } from "./ui/Bolt";

/** YouTube thumbnail: the line, the door plug with its empty hole, the mark. Readable small. */
export const Poster: React.FC = () => {
  const W = 330, H = 672;
  const pts = PLUG_POINTS(W, H);
  return (
    <AbsoluteFill style={{ background: C.page, fontFamily: sans, color: C.fg, overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(circle at 24px 24px, rgb(42,49,56) 1.6px, transparent 2.2px)", backgroundSize: "48px 48px" }} />
      <div style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: 760, background: C.card }} />
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        <g transform={`translate(${1160 + 215} ${200})`}>
          <PlugOutline w={W} h={H} ink={C.cardInk} />
          {pts.map((p, i) => <Fastener key={p.code} x={p.x} y={p.y} r={34} present={1} stripe={i === 1 ? 0 : 1} empty={i === 1 ? 1 : 0} flag={i === 1 ? 1 : 0} ink={C.cardInk} hole={C.cardInk} />)}
        </g>
      </svg>
      <div style={{ position: "absolute", left: 1400, top: 120, fontFamily: mono, fontSize: 30, fontWeight: 600, color: C.badCard, letterSpacing: "0.12em" }}>NO BOLT</div>
      <div style={{ position: "absolute", left: 100, top: 110, display: "flex", alignItems: "center", gap: 24 }}>
        <BrandMark size={96} />
        <span style={{ fontWeight: 600, fontSize: 64, letterSpacing: "0.22em" }}>TORQRA</span>
      </div>
      <div style={{ position: "absolute", left: 100, top: 300, width: 1040, fontWeight: 400, fontSize: 132, lineHeight: 1.0, letterSpacing: "-0.04em" }}>
        The checklist says it's done.
      </div>
      <div style={{ position: "absolute", left: 100, top: 600, fontFamily: stencil, fontWeight: 800, fontSize: 166, color: C.chromate, lineHeight: 1 }}>Torqra checks.</div>
      <div style={{ position: "absolute", left: 100, top: 880, fontFamily: mono, fontSize: 34, color: C.dim, letterSpacing: "0.06em" }}>ON-DEVICE GEMINI NANO · FIREBASE AI LOGIC</div>
    </AbsoluteFill>
  );
};
