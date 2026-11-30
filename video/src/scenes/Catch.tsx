import React from "react";
import { Sequence, interpolate } from "remotion";
import { C, mono, sans } from "../theme";
import { clamp } from "../ui/motion";
import { Browser, markOf } from "../ui/Footage";
import { SheetGrid, Slam, Tag } from "../ui/Bolt";
import { Fill, In, Kicker, LIVE, Panel, lineStartLocal, useCue } from "./common";

/** The catch, recorded: the door plug scanned, the checklist signed off, the camera disagreeing. */
export const Catch: React.FC = () => {
  const { f, rel, s } = useCue("catch");
  const tSim = rel("simulated"), tEvery = rel("Every"), tEmpty = rel("empty"), tCotter = rel("cotter"), l1 = lineStartLocal(s, 1);
  const reading = markOf("catch", "catch.reading", 30);
  const decision = markOf("catch", "catch.decision", 200);
  const W = 1200, L = 70, TOP = 96;
  const cut = Math.min(tSim + 24, 84); // the read in progress, then a cut to its result
  const d = LIVE.flow?.decision?.decision;
  const red = interpolate(f, [l1 - 4, l1 + 6, l1 + 50], [0, 0.32, 0.12], clamp);
  return (
    <Fill bg={C.page}>
      <SheetGrid opacity={0.5} />
      <div style={{ position: "absolute", inset: 0, background: `radial-gradient(55% 60% at 30% 45%, rgba(226,85,75,${red}), transparent 70%)` }} />
      <Sequence from={0} durationInFrames={cut + 6} layout="none">
        <Browser name="catch" label="torqra-zmsxc.web.app/workbench" live width={W} left={L} top={TOP} startFrom={Math.max(0, reading - 12)}
          cams={[{ f: 0, rect: "decision", z: 1.25 }]} />
      </Sequence>
      <Sequence from={cut} durationInFrames={tCotter - 6 - cut + 6} layout="none">
        <Browser name="catch" label="torqra-zmsxc.web.app/workbench" live width={W} left={L} top={TOP} startFrom={decision + 4} enter={-30} stopAt={markOf("catch", "catch.ur02", decision + 120)}
          cams={[
            { f: 0, rect: "decision", z: 1.25 },
            { f: tEvery - cut + 20, rect: "figure", z: 1.25 },
            { f: tEmpty - cut, rect: "ur02", z: 3.2, dx: -60 },
          ]} />
      </Sequence>
      {/* the model's own words, per fastener */}
      <Sequence from={tCotter - 6} layout="none">
        <Browser name="catch" label="torqra-zmsxc.web.app/workbench" live width={W} left={L} top={TOP} startFrom={markOf("catch", "catch.findings", 780) + 50} enter={-30}
          cams={[{ f: 0, rect: "findings", z: 1.55, dy: -40 }, { f: l1 - tCotter, rect: "findings", z: 1.4 }]} />
      </Sequence>
      <div style={{ position: "absolute", left: L, top: TOP + 40 + (W * 9) / 16 + 22, display: "flex", gap: 14, alignItems: "center" }}>
        <In at={tSim}><Tag tone="chromate" size={15}>Simulated assembly · real model</Tag></In>
        <In at={tSim + 8}><span style={{ fontFamily: mono, fontSize: 16, color: C.faint, letterSpacing: "0.04em" }}>a drawn frame of the door plug, read by Gemini through Firebase AI Logic</span></In>
      </div>
      <div style={{ position: "absolute", left: 1310, top: 96, width: 540 }}>
        <In at={2}><Kicker n="03">Inspect</Kicker></In>
        <Panel at={tEvery - 4} left={0} top={50} width={540} accent={C.fg}>
          <div style={{ fontFamily: mono, fontSize: 15, letterSpacing: "0.16em", color: C.faint }}>THE RECORD</div>
          <div style={{ marginTop: 10, fontSize: 34, fontWeight: 300 }}>Checklist: signed off</div>
          <div style={{ marginTop: 6, fontFamily: mono, fontSize: 17, color: C.dim }}>every step, every fastener</div>
        </Panel>
        <Panel at={tEmpty - 6} left={0} top={250} width={540} accent={C.bad}>
          <div style={{ fontFamily: mono, fontSize: 15, letterSpacing: "0.16em", color: C.faint }}>THE CAMERA</div>
          <div style={{ marginTop: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 30, fontWeight: 300 }}><span style={{ fontFamily: mono, fontWeight: 500 }}>UR-02</span> empty hole</span><Tag tone="bad" size={13}>No bolt</Tag>
          </div>
          <div style={{ marginTop: 14, display: "flex", justifyContent: "space-between", alignItems: "center", opacity: interpolate(f, [tCotter - 6, tCotter + 4], [0, 1], clamp) }}>
            <span style={{ fontSize: 30, fontWeight: 300 }}><span style={{ fontFamily: mono, fontWeight: 500 }}>LL-03</span> no cotter pin</span><Tag tone="warn" size={13}>No pin</Tag>
          </div>
        </Panel>
        <div style={{ position: "absolute", left: 0, top: 500 }}>
          <Slam at={l1 - 2} rot={-4}><Tag tone="bad" size={30}>Record mismatch</Tag></Slam>
          <In at={l1 + 8} style={{ marginTop: 22, fontFamily: sans, fontSize: 30, fontWeight: 300, color: C.fg }}>
            {d?.label ?? "Do not dispatch"} · {d?.recordMismatch ?? "2"} mismatches
          </In>
          <In at={l1 + 14} style={{ marginTop: 10, fontFamily: mono, fontSize: 17, color: C.dim }}>
            {d?.readBy ? `read by: ${d.readBy.toLowerCase()} · Gemini Nano, then a cloud second opinion` : "the release interlock locks"}
          </In>
        </div>
      </div>
    </Fill>
  );
};
