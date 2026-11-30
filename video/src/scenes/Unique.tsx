import React from "react";
import { interpolate } from "remotion";
import { C, mono, sans } from "../theme";
import { clamp, expo } from "../ui/motion";
import { Words } from "../ui/Words";
import { Fill, In, useCue } from "./common";

/** What sets it apart: three lines on full-bleed chromate, each struck through with a painted stripe as it lands. */
export const Unique: React.FC = () => {
  const { f, rel } = useCue("unique");
  const ROWS: { at: number; n: string; text: string; accent: Record<string, string> }[] = [
    { at: rel("checks"), n: "01", text: "Hardware checked against the paperwork.", accent: { "paperwork.": C.onChromate } },
    { at: rel("calls"), n: "02", text: "The cloud only on a defect or a doubt.", accent: { "doubt.": C.onChromate } },
    { at: rel("models"), n: "03", text: "Models observe. Rules decide.", accent: { "decide.": C.onChromate } },
  ];
  return (
    <Fill bg={C.chromate} color={C.onChromate}>
      <div style={{ position: "absolute", left: 150, top: 120 }}>
        <In at={0} style={{ fontFamily: mono, fontSize: 19, letterSpacing: "0.2em" }}>WHAT SETS IT APART</In>
      </div>
      <div style={{ position: "absolute", left: 150, top: 200, width: 1640 }}>
        {ROWS.map((r) => {
          const s = interpolate(f, [r.at + 14, r.at + 30], [0, 1], { ...clamp, easing: expo });
          return (
            <div key={r.n} style={{ position: "relative", display: "flex", alignItems: "baseline", gap: 40, padding: "54px 0", borderTop: "2px solid rgba(20,23,10,0.85)" }}>
              <In at={r.at - 6} style={{ fontFamily: mono, fontSize: 26, fontWeight: 500 }}>{r.n}</In>
              <div style={{ fontFamily: sans, fontWeight: 300, fontSize: 80, letterSpacing: "-0.03em", lineHeight: 1.05 }}>
                <Words text={r.text} at={r.at - 4} every={3} accent={r.accent} />
              </div>
              {/* the torque stripe: painted once the line is in place */}
              <div style={{ position: "absolute", left: -18, top: 84, width: 76, height: 14, background: C.onChromate, transform: `rotate(-32deg) scaleX(${s})`, transformOrigin: "0 50%" }} />
            </div>
          );
        })}
      </div>
    </Fill>
  );
};
