import React from "react";
import { interpolate } from "remotion";
import { C, mono, sans } from "../theme";
import { clamp, expo } from "../ui/motion";
import { Browser } from "../ui/Footage";
import { SheetGrid, Slam, Tag } from "../ui/Bolt";
import { Words } from "../ui/Words";
import { Fill, In, Kicker, LIVE, TOOLS, UNLOCK_REFUSED, useCue } from "./common";

const SPOKEN = ["look", "lock", "highlight", "draw"];
const WHAT = ["look up the spec", "lock the release", "highlight the bolt", "draw the repair"];

/** Stage 2: the function-calling cortex, its real tool calls, and the one thing it can never do. */
export const Cortex: React.FC = () => {
  const { f, rel } = useCue("cortex");
  const tGemini = rel("Gemini"), tA = rel("A"), tNever = rel("never");
  const flip = interpolate(f, [tA - 8, tA + 8], [0, 1], { ...clamp, easing: expo });
  const c = LIVE.flow?.cortex;
  return (
    <Fill bg={C.page}>
      <SheetGrid opacity={0.5} />
      <div style={{ position: "absolute", left: 110, top: 96 }}><In at={0}><Kicker n="05">Cloud cortex · PREFER_IN_CLOUD</Kicker></In></div>
      <Browser name="cortex" label="torqra-zmsxc.web.app/workbench" live width={1060} left={800} top={150} startFrom={0}
        cams={[{ f: 0, rect: "panel", z: 1.15 }, { f: rel("look") - 10, rect: "tools", z: 1.5 }]} />
      <div style={{ position: "absolute", left: 110, top: 160, width: 640, opacity: 1 - flip }}>
        <div style={{ fontFamily: sans, fontWeight: 300, fontSize: 50, letterSpacing: "-0.025em", lineHeight: 1.1 }}>
          <Words text="Gemini calls the app's own tools." at={tGemini - 4} every={4} accent={{ "tools.": C.chromate }} />
        </div>
        <div style={{ marginTop: 34 }}>
          {TOOLS.map((t, i) => {
            const at = rel(SPOKEN[i]) - 4;
            const p = interpolate(f, [at, at + 10], [0, 1], { ...clamp, easing: expo });
            return (
              <div key={t} style={{ display: "flex", alignItems: "center", gap: 16, padding: "14px 0", borderTop: `1px solid ${C.rule}`, opacity: 0.25 + 0.75 * p }}>
                <span style={{ fontFamily: mono, fontSize: 21, color: p > 0.5 ? C.chromate : C.dim }}>{t}()</span>
                <span style={{ marginLeft: "auto", fontSize: 20, color: C.dim }}>{WHAT[i]}</span>
              </div>
            );
          })}
        </div>
        <In at={rel("repair.") + 4} style={{ marginTop: 18, fontFamily: mono, fontSize: 17, color: C.faint }}>
          {c?.headline ?? "requested by the model, run by the app, results sent back"}{c?.measured ? ` · ${c.measured.replace("IN_CLOUD · ", "")}` : ""}
        </In>
      </div>
      <div style={{ position: "absolute", left: 110, top: 170, width: 650, opacity: flip }}>
        <div style={{ fontFamily: sans, fontWeight: 300, fontSize: 76, letterSpacing: "-0.035em", lineHeight: 1.05 }}>
          <Words text="A model can lock." at={tA} every={4} />
          <br />
          <Words text="It can never unlock." at={tNever - 10} every={4} accent={{ "unlock.": C.bad }} />
        </div>
        <div style={{ marginTop: 40 }}><Slam at={tNever + 6} rot={-3}><Tag tone="bad" size={24}>Unlock refused</Tag></Slam></div>
        <In at={tNever + 16} style={{ marginTop: 24, fontFamily: mono, fontSize: 18, lineHeight: 1.6, color: C.dim, borderLeft: `2px solid ${C.bad}`, paddingLeft: 18 }}>
          “{UNLOCK_REFUSED}”
          <div style={{ marginTop: 8, color: C.faint, fontSize: 15 }}>lib/inspection-core.ts · executeTorqraTool</div>
        </In>
      </div>
    </Fill>
  );
};
