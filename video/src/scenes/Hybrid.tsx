import React from "react";
import { Sequence, interpolate } from "remotion";
import { C, mono, sans } from "../theme";
import { clamp, expo } from "../ui/motion";
import { Browser, has, markOf } from "../ui/Footage";
import { SheetGrid, Tag } from "../ui/Bolt";
import { Fill, In, Kicker, LIVE, Logo, Panel, useCue } from "./common";

/** One routing step: a ruled node that lights when its word is spoken. */
const Node: React.FC<{ y: number; at: number; f: number; k: string; title: string; sub: string; tone?: string; logo?: string }> = ({ y, at, f, k, title, sub, tone = C.chromate, logo }) => {
  const p = interpolate(f, [at - 6, at + 10], [0, 1], { ...clamp, easing: expo });
  return (
    <div style={{ position: "absolute", left: 0, top: y, width: 760, height: 112, border: `1.5px solid ${p > 0.5 ? tone : C.rule}`, background: `rgba(19,23,27,${0.5 + 0.45 * p})`, padding: "18px 24px", opacity: 0.35 + 0.65 * p, transform: `translateX(${(1 - p) * -16}px)` }}>
      <div style={{ fontFamily: mono, fontSize: 15, letterSpacing: "0.18em", color: p > 0.5 ? tone : C.faint }}>{k}</div>
      <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 14 }}>
        {logo ? <Logo src={logo} h={34} /> : null}
        <span style={{ fontSize: 34, fontWeight: 400, letterSpacing: "-0.015em" }}>{title}</span>
        <span style={{ fontFamily: mono, fontSize: 17, color: C.dim, marginLeft: "auto" }}>{sub}</span>
      </div>
    </div>
  );
};
const Arrow: React.FC<{ y: number; p: number; label?: string }> = ({ y, p, label }) => (
  <div style={{ position: "absolute", left: 60, top: y, height: 52, display: "flex", alignItems: "center", gap: 18 }}>
    <div style={{ width: 2, height: 52 * p, background: C.chromate, alignSelf: "flex-start" }} />
    {label ? <span style={{ fontFamily: mono, fontSize: 16, color: C.chromate, letterSpacing: "0.1em", opacity: p, whiteSpace: "nowrap" }}>{label}</span> : null}
  </div>
);

/** Hybrid routing: device first, the cloud on a defect or a doubt, the cloud as referee. */
export const Hybrid: React.FC = () => {
  const { f, rel } = useCue("hybrid");
  const tDevice = rel("device"), tDefect = rel("defect"), tCloud = rel("cloud"), tReferee = rel("referee."), tEvery = rel("Every");
  // The live take ran in Chrome with real Gemini Nano: its readout says "ran ON_DEVICE".
  const LIVE_NANO = has("catch") && /ON_DEVICE/.test(LIVE.flow?.readout?.attempts?.[0] ?? "");
  const r = LIVE.flow?.readout;
  const a = (k: number) => interpolate(f, [k, k + 14], [0, 1], clamp);
  return (
    <Fill bg={C.page}>
      <SheetGrid opacity={0.5} />
      <div style={{ position: "absolute", left: 110, top: 96 }}><In at={0}><Kicker n="04">Hybrid inference · each frame</Kicker></In></div>
      <div style={{ position: "absolute", left: 110, top: 150 }}>
        <Node y={0} at={4} f={f} k="Frame" title="Camera or simulated frame" sub="+ redacted note" tone={C.fg} />
        <Arrow y={112} p={a(tDevice - 10)} />
        <Node y={164} at={tDevice} f={f} k="Step 1 · on this device" title="Gemini Nano" sub="PREFER_ON_DEVICE" logo="gemini-sparkle.svg" />
        <Arrow y={276} p={a(tDefect - 4)} label="ON A DEFECT OR A DOUBT" />
        <Node y={328} at={tCloud} f={f} k="Step 2 · cloud second opinion" title="Gemini in the cloud" sub="ONLY_IN_CLOUD" logo="gemini-sparkle.svg" />
        <Arrow y={440} p={a(tReferee - 10)} label="THE CLOUD IS REFEREE" />
        <Node y={492} at={tReferee + 4} f={f} k="Then" title="Deterministic rules decide" sub="unit-tested" tone={C.ok} />
      </div>
      {LIVE_NANO ? (
        <>
          {/* one real scan on the live site, in Chrome with Gemini Nano: reading on the device, the cloud second opinion, the readout */}
          <Sequence from={0} durationInFrames={tDefect + 4} layout="none">
            <Browser name="catch" label="torqra-zmsxc.web.app/workbench" live width={940} left={910} top={150} startFrom={Math.max(0, markOf("catch", "catch.device", 48) + 60)} cams={[{ f: 0, rect: "decision", z: 1.35 }]} />
          </Sequence>
          <Sequence from={tDefect} durationInFrames={tEvery - tDefect + 4} layout="none">
            <Browser name="catch" label="torqra-zmsxc.web.app/workbench" live width={940} left={910} top={150} startFrom={Math.max(0, markOf("catch", "catch.second", 400) + 20)} enter={-30} cams={[{ f: 0, rect: "decision", z: 1.35 }]} />
          </Sequence>
          <Sequence from={tEvery} layout="none">
            <Browser name="catch" label="torqra-zmsxc.web.app/workbench" live width={940} left={910} top={150} startFrom={markOf("catch", "catch.readout", 1370) + 20} enter={-30} cams={[{ f: 0, rect: "readout", z: 1.7 }]} />
          </Sequence>
          <Panel at={tEvery - 6} left={910} top={742} width={940} accent={C.ok} style={{ padding: "16px 24px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
              <Tag tone="ok" size={13}>Gemini Nano · on device</Tag>
              <span style={{ fontFamily: mono, fontSize: 17, color: C.fg }}>{r?.attempts?.[0]}{r?.primaryLatencyMs ? ` · ${r.primaryLatencyMs.toLocaleString("en-US")} ms` : ""}</span>
            </div>
            <div style={{ marginTop: 8, fontFamily: mono, fontSize: 16, color: C.dim, lineHeight: 1.45 }}>{r?.attempts?.[1]}{r?.secondLatencyMs ? ` · ${r.secondLatencyMs.toLocaleString("en-US")} ms` : ""}</div>
          </Panel>
        </>
      ) : null}
    </Fill>
  );
};
