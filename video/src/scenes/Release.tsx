import React from "react";
import { Sequence, interpolate } from "remotion";
import { C, mono, sans } from "../theme";
import { clamp, expo } from "../ui/motion";
import { Browser, has, markOf } from "../ui/Footage";
import { InkStamp, SheetGrid, Tag } from "../ui/Bolt";
import { Fill, In, Kicker, LIVE, useCue } from "./common";

/** Release: install and torque, the rescan passes the rules, two inspectors must sign, every record is chained. */
export const Release: React.FC = () => {
  const { f, rel } = useCue("release");
  const tInstall = rel("Install"), tEvery = rel("Every"), tNow = rel("Now"), tEach = rel("each");
  const press = markOf("clear", "clear.press", 40);
  const pass = markOf("clear", "clear.pass", 200);
  const sign = markOf("clear", "clear.sign", 320);
  const chainMark = markOf("report", "report.chain", 200);
  const owner = has("owner_signoff");
  const W = 1140, L = 110, TOP = 150;
  const link = (i: number) => interpolate(f, [tEach + 10 + i * 10, tEach + 26 + i * 10], [0, 1], { ...clamp, easing: expo });
  return (
    <Fill bg={C.card} color={C.cardInk}>
      <SheetGrid color="rgb(199,195,179)" opacity={0.8} />
      <div style={{ position: "absolute", left: L, top: 96 }}><In at={0}><Kicker n="07" color={C.cardDim} accent={C.stamp}>Release · two inspectors</Kicker></In></div>
      {/* install and torque all, the rescan, rules pass */}
      <Sequence from={0} durationInFrames={tEvery + 16} layout="none">
        <Browser light name="clear" label="torqra-zmsxc.web.app/workbench" live width={W} left={L} top={TOP} startFrom={Math.max(0, press - tInstall - 14)} stopAt={pass + 60}
          cams={[{ f: 0, rect: "decision", z: 1.25 }]} />
      </Sequence>
      <Sequence from={tEvery + 10} durationInFrames={tNow - tEvery + 6} layout="none">
        <Browser light name="clear" label="torqra-zmsxc.web.app/workbench" live width={W} left={L} top={TOP} startFrom={pass} enter={-30} stopAt={sign - 10}
          cams={[{ f: 0, rect: "decisionAfter", z: 1.2 }, { f: 40, rect: "figure", z: 1.15 }]} />
      </Sequence>
      {/* the sign-off: the owner's real two-account recording (sign-off, then the report) if present; else the dialog as the app shows it, then the report */}
      {owner ? (
        <Sequence from={tNow} layout="none">
          <Browser light live name="owner_signoff" label="torqra-zmsxc.web.app/workbench · two Google accounts" width={W} left={L} top={TOP} startFrom={0} enter={-30} />
        </Sequence>
      ) : (
        <>
          <Sequence from={tNow} durationInFrames={tEach - tNow + 4} layout="none">
            <Browser light name="clear" label="torqra-zmsxc.web.app/workbench" live width={W} left={L} top={TOP} startFrom={sign + 20} enter={-30} cams={[{ f: 0, rect: "dialog", z: 1.4 }]} />
          </Sequence>
          <Sequence from={tEach - 2} layout="none">
            <Browser light name="report" label="torqra-zmsxc.web.app/workbench" live width={W} left={L} top={TOP} startFrom={Math.max(0, chainMark - 30)} enter={-30} cams={[{ f: 0, z: 1.2 }]} />
          </Sequence>
        </>
      )}
      <div style={{ position: "absolute", left: 1320, top: 150, width: 500 }}>
        <In at={tEvery - 4}><Tag tone="ok" card size={20}>Rules pass</Tag></In>
        <In at={tEvery + 4} style={{ marginTop: 14, fontSize: 34, fontWeight: 300 }}>{LIVE.flow?.clear?.decision?.visuallyVerified ?? "5/5"} visually verified</In>
        <div style={{ marginTop: 40, display: "flex", gap: 30, alignItems: "center", opacity: interpolate(f, [tNow, tNow + 12], [0, 1], clamp) }}>
          {[["INSP", 0], ["RII", 12]].map(([lab, d]) => {
            const p = interpolate(f, [tNow + 6 + Number(d), tNow + 14 + Number(d)], [1.8, 1], { ...clamp, easing: expo });
            return <div key={String(lab)} style={{ transform: `scale(${p})`, opacity: interpolate(f, [tNow + 6 + Number(d), tNow + 10 + Number(d)], [0, 1], clamp) }}><InkStamp label={String(lab)} initials="" date="SIGNATURE" size={130} /></div>;
          })}
          <div style={{ fontFamily: sans, fontSize: 22, color: C.cardDim, lineHeight: 1.4, width: 200 }}>required: two different people, each signed in with Google</div>
        </div>
        <div style={{ marginTop: 44, opacity: interpolate(f, [tEach, tEach + 10], [0, 1], clamp) }}>
          <div style={{ fontFamily: mono, fontSize: 15, letterSpacing: "0.16em", color: C.cardDim }}>SHA-256 RECORD CHAIN</div>
          {[
            ["This inspection", LIVE.flow?.report?.decision?.recordChain ?? "linked"],
            ["Latest records re-checked", LIVE.records ? String(LIVE.records.count) : "…"],
            ["Hash chains intact", LIVE.records ? `${LIVE.records.chainsVerified} / ${LIVE.records.chainsTotal}` : "…"],
          ].map(([k, v], i) => (
            <div key={k} style={{ marginTop: 12, display: "flex", justifyContent: "space-between", border: `1.5px solid ${C.cardInk}`, padding: "10px 14px", fontFamily: mono, fontSize: 19, background: "rgba(255,255,255,0.4)", opacity: link(i), transform: `translateY(${(1 - link(i)) * 14}px)` }}>
              <span style={{ color: C.cardDim }}>{k}</span><span>{v}</span>
            </div>
          ))}
          <In at={tEach + 44} style={{ marginTop: 10, fontFamily: mono, fontSize: 15, color: C.okCard }}>every hash link intact · re-checked by the app</In>
        </div>
      </div>
    </Fill>
  );
};
