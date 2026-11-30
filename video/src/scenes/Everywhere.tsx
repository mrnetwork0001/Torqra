import React from "react";
import { Sequence, interpolate } from "remotion";
import { C, mono, sans } from "../theme";
import { clamp } from "../ui/motion";
import { Browser, Tablet, has, markOf } from "../ui/Footage";
import { SheetGrid, Tag } from "../ui/Bolt";
import { wordAt } from "../timing";
import { Fill, In, Kicker, Logo, LIVE, useCue } from "./common";
import mobile from "../../data/mobile.json";

/** One SDK family across the surfaces: the Chrome extension on device, then the native apps on an emulator and a simulator. */
export const Everywhere: React.FC = () => {
  const { f, s } = useCue("everywhere");
  const cue = (w: string, fallback: number) => { try { return wordAt("everywhere", w) - s.from; } catch { return fallback; } };
  const tChrome = cue("Chrome", 64), tHere = cue("here", 100), tAndroid = cue("Android", 181), tIpad = cue("iPad", 226), tEach = cue("each", 266);
  const ext = has("extension");
  const ex = LIVE.extension;
  const route = ex?.route ?? "";
  const phase2 = tAndroid - 10;
  const fade1 = interpolate(f, [phase2 - 8, phase2 + 6], [1, 0], clamp);
  const extract = markOf("extension", "extension.extract", 128), result = markOf("extension", "extension.result", 742);
  return (
    <Fill bg={C.page}>
      <SheetGrid opacity={0.5} />
      <div style={{ position: "absolute", left: 110, top: 96 }}><In at={0}><Kicker n="09">Every surface · one SDK family</Kicker></In></div>
      {/* 1. The Chrome extension on a real Federal Register AD: select the required action, extract, on device. */}
      {ext ? (
        <div style={{ opacity: fade1 }}>
          <Sequence from={0} durationInFrames={tHere + 6} layout="none">
            <Browser name="extension" label="www.federalregister.gov/documents/2024/02/12/2024-02930/airworthiness-directives-the-boeing-company-airplanes" live width={1200} left={110} top={150} startFrom={Math.max(0, extract - 70)} stopAt={extract + 40}
              cams={[{ f: 0, rect: "hud", z: 1.1, dx: -300 }]} />
          </Sequence>
          <Sequence from={tHere} durationInFrames={phase2 - tHere + 10} layout="none">
            <Browser name="extension" label="www.federalregister.gov/documents/2024/02/12/2024-02930/airworthiness-directives-the-boeing-company-airplanes" live width={1200} left={110} top={150} startFrom={result - 4} enter={-30}
              cams={[{ f: 0, rect: "hud", z: 1.75 }]} />
          </Sequence>
          <div style={{ position: "absolute", left: 1360, top: 170, width: 460 }}>
            <In at={tChrome - 6} style={{ display: "flex", alignItems: "center", gap: 16 }}><Logo src="chrome.svg" h={46} /><span style={{ fontSize: 36 }}>Chrome extension</span></In>
            <In at={tChrome + 4} style={{ marginTop: 18, fontSize: 22, color: C.dim, lineHeight: 1.45 }}>Select an airworthiness directive, get the hardware checklist. Identifiers are redacted first.</In>
            <In at={tHere} style={{ marginTop: 26 }}><Tag tone="ok" size={15}>{/ON_DEVICE/.test(route) ? "On device · Gemini Nano" : "Extracted"}</Tag></In>
            <In at={tHere + 6} style={{ marginTop: 14, fontFamily: mono, fontSize: 17, color: C.fg, lineHeight: 1.6 }}>{route}</In>
            <In at={tHere + 10} style={{ marginTop: 6, fontFamily: mono, fontSize: 15, color: C.faint }}>AD 2024-03-04 · 737-8, -8200, -9 aft rudder quadrant</In>
          </div>
        </div>
      ) : null}
      {/* 2. The native apps: real scans of the app's sample frame, read through Firebase AI Logic in the cloud. */}
      {f >= phase2 - 8 ? (
        <>
          <Sequence from={phase2} durationInFrames={tIpad - phase2 + 30} layout="none">
            <Tablet name="mobile_android" width={1060} left={110} top={170} startFrom={15} stopAt={90} />
          </Sequence>
          <Sequence from={tIpad + 30} layout="none">
            <Tablet name="mobile_android" width={1060} left={110} top={170} startFrom={225} enter={-30} />
          </Sequence>
          <Tablet name="mobile_ios" width={560} left={1250} top={240} startFrom={70} enter={tIpad - 6} hold={tIpad - 6} visible={0.36} exit={tIpad + 96} />
          <In at={tAndroid} style={{ position: "absolute", left: 126, top: 870, display: "flex", gap: 14, alignItems: "center" }}>
            <Logo src="android-head.svg" h={30} />
            <span style={{ fontSize: 24 }}>Android emulator</span>
            <span style={{ fontFamily: mono, fontSize: 16, color: C.dim }}>{mobile.android.route} · {mobile.android.model} · {mobile.android.latencyMs.toLocaleString("en-US")} ms</span>
          </In>
          <In at={tIpad} style={{ position: "absolute", left: 1266, top: 440, width: 560 }}>
            <div style={{ fontSize: 24 }}>iPad simulator</div>
            <div style={{ marginTop: 6, fontFamily: mono, fontSize: 15, color: C.dim }}>{mobile.ios.route} · {mobile.ios.model} · {mobile.ios.latencyMs.toLocaleString("en-US")} ms</div>
          </In>
          <In at={tEach + 6} style={{ position: "absolute", left: 1266, top: 550, width: 560, fontFamily: sans, fontSize: 18, color: C.faint, lineHeight: 1.45 }}>
            Simulated sample frame, real model. Gemini Nano through AICore and Apple's on-device model are not yet tested on real hardware.
          </In>
        </>
      ) : null}
    </Fill>
  );
};
