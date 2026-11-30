import React from "react";
import { interpolate } from "remotion";
import { C, mono, sans } from "../theme";
import { clamp } from "../ui/motion";
import { Fastener, PLUG_POINTS, PlugOutline, SheetGrid, Slam, Tag } from "../ui/Bolt";
import { Words } from "../ui/Words";
import { Fill, In, Kicker, NTSB, ease, useCue } from "./common";

/** The finding, on card stock: four bolts, missing; why nobody noticed. Every line is from the NTSB final report. */
export const Bolts: React.FC = () => {
  const { f, rel } = useCue("bolts");
  const tFour = rel("four"), tMissing = rel("missing."), tRework = rel("rework"), tRecord = rel("record"), tInspected = rel("inspected"), tInsulation = rel("Insulation");
  const W = 360, H = 734, X = 220, Y = 160;
  const pts = PLUG_POINTS(W, H);
  const blanket = interpolate(f, [tInsulation, tInsulation + 40], [0, 1], { ...clamp, easing: (t) => 1 - Math.pow(1 - t, 3) });
  const rows: { at: number; text: string; tag: React.ReactNode }[] = [
    { at: tRework - 6, text: "Removed for rivet rework at the factory", tag: <Tag tone="warn" card size={14}>Bolts out</Tag> },
    { at: tRecord - 4, text: "No removal record was made", tag: <Tag tone="bad" card size={14}>No record</Tag> },
    { at: tInspected - 6, text: "So no quality assurance inspection", tag: <Tag tone="bad" card size={14}>Not inspected</Tag> },
    { at: tInsulation - 4, text: "Insulation blankets covered the area", tag: <Tag tone="void" card size={14}>Out of view</Tag> },
  ];
  return (
    <Fill bg={C.card} color={C.cardInk}>
      <SheetGrid color="rgb(199,195,179)" opacity={0.8} />
      <div style={{ position: "absolute", left: X - 40, top: 92 }}><In at={0}><Kicker color={C.cardDim} accent={C.badCard} n="Fig. 1">Mid exit door plug · illustrative</Kicker></In></div>
      <svg width={1920} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        <g transform={`translate(${X} ${Y})`}>
          <PlugOutline w={W} h={H} ink={C.cardInk} draw={ease(f, 0, 40)} />
          {pts.map((p, i) => {
            const present = ease(f, tFour - 6 + i * 4, 14);
            const empty = interpolate(f, [tMissing + i * 3, tMissing + 8 + i * 3], [0, 1], clamp);
            return <Fastener key={p.code} x={p.x} y={p.y} r={30} present={present} empty={empty} flag={empty} ink={C.cardInk} hole={C.cardInk} />;
          })}
          {/* the insulation blanket, drawn over the spot */}
          <rect x={-24} y={-24} width={(W + 48) * blanket} height={H + 48} fill="rgba(160,150,120,0.55)" />
          {blanket > 0 ? Array.from({ length: 22 }, (_, i) => (
            <line key={i} x1={-24} y1={-24 + i * 33} x2={-24 + (W + 48) * blanket} y2={-24 + i * 33 + 26} stroke="rgba(120,110,85,0.5)" strokeWidth={2} />
          )) : null}
        </g>
      </svg>
      <div style={{ position: "absolute", left: 720, top: 150, width: 1060 }}>
        <div style={{ fontFamily: sans, fontWeight: 300, fontSize: 110, letterSpacing: "-0.035em", lineHeight: 1.0 }}>
          <Words text="Four bolts." at={tFour - 4} every={6} />
          <br />
          <Words text="Missing." at={tMissing - 2} every={6} accent={{ "missing.": C.badCard }} serifScale={1.15} />
        </div>
        <div style={{ marginTop: 50, borderTop: `1.5px solid ${C.cardInk}` }}>
          {rows.map((r, i) => (
            <In key={i} at={r.at} y={14} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "20px 0", borderBottom: `1px solid ${C.cardRule}` }}>
              <span style={{ display: "flex", alignItems: "center", gap: 22 }}>
                <span style={{ fontFamily: mono, fontSize: 18, color: C.cardDim }}>{String(i + 1).padStart(2, "0")}</span>
                <span style={{ fontSize: 36, letterSpacing: "-0.01em" }}>{r.text}</span>
              </span>
              <Slam at={r.at + 6} rot={-2}>{r.tag}</Slam>
            </In>
          ))}
        </div>
        <In at={tMissing + 20} style={{ marginTop: 26, fontFamily: mono, fontSize: 15, color: C.cardDim, letterSpacing: "0.04em", lineHeight: 1.6 }}>
          NTSB AVIATION INVESTIGATION REPORT AIR-25-04 · {NTSB.facts.aircraft.toUpperCase()}
        </In>
      </div>
    </Fill>
  );
};
