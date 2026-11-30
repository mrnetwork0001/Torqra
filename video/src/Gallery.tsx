import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { C, mono, sans, serif, stencil } from "./theme";
import { BrandMark, Tag } from "./ui/Bolt";
import mobile from "../data/mobile.json";
import live from "../data/live.json";

/**
 * Devpost gallery slides, 3000x2000. Every image region is a crop of a full-resolution source frame from the
 * live-site recordings (public/stills/gallery, picked by scripts/gallery-frames.mjs); every figure is from
 * data/live.json or data/mobile.json.
 */
type Src = { file: string; w: number; h: number };
const S = (file: string, w = 3200, h = 1800): Src => ({ file: `stills/gallery/${file}`, w, h });
const L = live as unknown as { flow: Record<string, { decision?: Record<string, string>; attempts?: string[]; primaryLatencyMs?: number; secondLatencyMs?: number; headline?: string; measured?: string; toolCallCount?: number }>; extension: { route: string }; records: { count: number; chainsVerified: number; chainsTotal: number } };

/** A crop of a source frame, scaled to `width`. */
const Crop: React.FC<{ src: Src; x: number; y: number; w: number; h: number; width: number }> = ({ src, x, y, w, h, width }) => {
  const k = width / w;
  return (
    <div style={{ position: "relative", width, height: Math.round(h * k), overflow: "hidden", background: C.page }}>
      <Img src={staticFile(src.file)} style={{ position: "absolute", left: -x * k, top: -y * k, width: src.w * k, height: src.h * k, maxWidth: "none" }} />
    </div>
  );
};

/** A browser window with its real URL. */
const Window: React.FC<{ url: string; children: React.ReactNode; style?: React.CSSProperties; light?: boolean }> = ({ url, children, style }) => (
  <div style={{ background: C.page, boxShadow: "0 0 0 2px rgba(230,233,235,0.14), 0 60px 140px rgba(0,0,0,0.6)", overflow: "hidden", ...style }}>
    <div style={{ height: 62, display: "flex", alignItems: "center", gap: 14, padding: "0 24px", background: "rgb(19,23,27)", borderBottom: "1px solid rgba(230,233,235,0.08)" }}>
      {[0, 1, 2].map((i) => <span key={i} style={{ width: 16, height: 16, borderRadius: 8, background: "rgba(230,233,235,0.18)" }} />)}
      <div style={{ marginLeft: 20, flex: 1, height: 38, background: "rgba(230,233,235,0.06)", display: "flex", alignItems: "center", padding: "0 18px", fontFamily: mono, fontSize: 22, color: "rgba(230,233,235,0.72)", letterSpacing: "0.01em", whiteSpace: "nowrap", overflow: "hidden" }}>
        <span style={{ width: 10, height: 10, background: C.ok, marginRight: 14, flex: "none" }} />{url}
      </div>
    </div>
    {children}
  </div>
);

/** A device bezel around a native-app capture. */
const Device: React.FC<{ children: React.ReactNode; radius?: number; style?: React.CSSProperties }> = ({ children, radius = 46, style }) => (
  <div style={{ padding: 22, borderRadius: radius, background: "rgb(8,10,12)", boxShadow: "0 0 0 3px rgba(230,233,235,0.16), 0 60px 120px rgba(0,0,0,0.6)", ...style }}>
    <div style={{ borderRadius: radius - 18, overflow: "hidden" }}>{children}</div>
  </div>
);

const Slide: React.FC<{ n: string; kicker: string; children: React.ReactNode; light?: boolean }> = ({ n, kicker, children, light }) => (
  <AbsoluteFill style={{ background: light ? C.card : C.page, color: light ? C.cardInk : C.fg, fontFamily: sans, overflow: "hidden" }}>
    <div style={{ position: "absolute", inset: -60, backgroundImage: `radial-gradient(circle at 30px 30px, ${light ? "rgb(199,195,179)" : "rgb(42,49,56)"} 2px, transparent 2.8px)`, backgroundSize: "60px 60px", opacity: 0.8 }} />
    <div style={{ position: "absolute", left: 150, top: 120, fontFamily: mono, fontSize: 26, letterSpacing: "0.2em", textTransform: "uppercase", color: light ? C.cardDim : C.faint, display: "flex", gap: 18 }}>
      <span style={{ color: light ? C.stamp : C.chromate, fontWeight: 500 }}>{n}</span><span>·</span><span>{kicker}</span>
    </div>
    {children}
    <div style={{ position: "absolute", left: 150, bottom: 96, display: "flex", alignItems: "center", gap: 20, color: light ? C.cardInk : C.fg }}>
      <BrandMark size={52} color={light ? C.cardInk : C.fg} />
      <span style={{ fontWeight: 600, fontSize: 32, letterSpacing: "0.22em" }}>TORQRA</span>
      <span style={{ fontFamily: mono, fontSize: 24, color: light ? C.cardDim : C.dim, marginLeft: 22 }}>torqra-zmsxc.web.app</span>
    </div>
  </AbsoluteFill>
);

const Head: React.FC<{ children: React.ReactNode; size?: number; style?: React.CSSProperties }> = ({ children, size = 112, style }) => (
  <div style={{ fontWeight: 300, fontSize: size, letterSpacing: "-0.035em", lineHeight: 1.04, ...style }}>{children}</div>
);
const Sub: React.FC<{ children: React.ReactNode; light?: boolean; style?: React.CSSProperties }> = ({ children, light, style }) => (
  <div style={{ marginTop: 36, fontSize: 40, lineHeight: 1.4, color: light ? C.cardDim : C.dim, ...style }}>{children}</div>
);
const Acc: React.FC<{ children: React.ReactNode; color?: string }> = ({ children, color = C.chromate }) => <span style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 400, color }}>{children}</span>;
const Sten: React.FC<{ children: React.ReactNode; color?: string }> = ({ children, color = C.chromate }) => <span style={{ fontFamily: stencil, fontWeight: 800, color, letterSpacing: "0.005em" }}>{children}</span>;
const Fact: React.FC<{ k: string; v: React.ReactNode; light?: boolean }> = ({ k, v, light }) => (
  <div style={{ padding: "22px 0", borderTop: `1.5px solid ${light ? C.cardRule : C.rule}` }}>
    <div style={{ fontFamily: mono, fontSize: 22, letterSpacing: "0.16em", textTransform: "uppercase", color: light ? C.cardDim : C.faint }}>{k}</div>
    <div style={{ marginTop: 10, fontSize: 36 }}>{v}</div>
  </div>
);

const fmt = (n?: number) => (n == null ? "" : n.toLocaleString("en-US"));

/** 1. Hero: the record mismatch, read on the device. */
export const G1: React.FC = () => {
  const d = L.flow.decision?.decision ?? {};
  return (
    <Slide n="01" kicker="Visual fastener verification · Firebase AI Logic">
      <div style={{ position: "absolute", left: 150, top: 250, width: 2700 }}>
        <Head size={116}>The checklist says it's done. Torqra <Sten>checks.</Sten></Head>
        <Sub>A camera confirms every bolt and cotter pin is there before a release is signed.</Sub>
      </div>
      <div style={{ position: "absolute", left: 150, top: 640, width: 820 }}>
        <Fact k="Decision" v={<Tag tone="bad" size={26}>{d.label ?? "Do not dispatch"}</Tag>} />
        <Fact k="Record mismatch" v={<span><span style={{ fontFamily: mono }}>UR-02</span> is signed off. The camera sees an empty hole.</span>} />
        <Fact k="Read by" v={<span>{d.readBy} · Gemini Nano<br /><span style={{ fontFamily: mono }}>{d.latency}</span></span>} />
        <div style={{ marginTop: 26, fontFamily: mono, fontSize: 21, color: C.faint, lineHeight: 1.6 }}>Simulated assembly, real model: a drawn frame of the 737-9 door plug, read by Gemini Nano in Chrome.</div>
      </div>
      <Window url="torqra-zmsxc.web.app/workbench" style={{ position: "absolute", left: 1060, top: 640, width: 1790 }}>
        <Crop src={S("hero.jpg")} x={540} y={300} w={2660} h={1500} width={1790} />
      </Window>
    </Slide>
  );
};

const MODES: [string, string, string][] = [
  ["PREFER_ON_DEVICE", "Every frame", "Gemini Nano first; the cloud only if the device has no model."],
  ["ONLY_ON_DEVICE", "ITAR lock and offline", "Nothing leaves the device. No model, no release."],
  ["ONLY_IN_CLOUD", "Second opinion", "On a defect or a doubt; also auto-locate and grounding."],
  ["PREFER_IN_CLOUD", "The cortex", "Function calling; falls back to the device offline."],
];

/** 2. Hybrid: the real readout, and the four modes. */
export const G2: React.FC = () => {
  const r = L.flow.readout ?? {};
  return (
    <Slide n="02" kicker="Hybrid inference">
      <div style={{ position: "absolute", left: 150, top: 250, width: 2700 }}>
        <Head>On the device first. The cloud only on a <Acc>defect or a doubt.</Acc></Head>
        <Sub>Every answer says where it ran, which model, and how long it took.</Sub>
      </div>
      <Window url="torqra-zmsxc.web.app/workbench" style={{ position: "absolute", left: 150, top: 720, width: 1520 }}>
        <Crop src={S("readout.jpg")} x={1985} y={405} w={1200} h={530} width={1520} />
      </Window>
      <div style={{ position: "absolute", left: 150, top: 1490, width: 1520, fontFamily: mono, fontSize: 24, lineHeight: 1.7, color: C.dim }}>
        <div><span style={{ color: C.ok }}>■</span> {r.attempts?.[0]} · {fmt(r.primaryLatencyMs)} ms</div>
        <div><span style={{ color: C.chromate }}>■</span> {r.attempts?.[1]} · {fmt(r.secondLatencyMs)} ms</div>
      </div>
      <div style={{ position: "absolute", left: 1760, top: 720, width: 1090, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
        {MODES.map(([m, job, body], i) => (
          <div key={m} style={{ background: C.card, color: C.cardInk, padding: "30px 30px 34px", borderTop: `6px solid ${i < 2 ? C.chromate : C.stamp}`, minHeight: 330 }}>
            <div style={{ fontFamily: mono, fontSize: 22, fontWeight: 600, letterSpacing: "0.06em", color: i < 2 ? C.cardInk : C.stamp }}>{m}</div>
            <div style={{ marginTop: 22, fontSize: 40, letterSpacing: "-0.02em" }}>{job}</div>
            <div style={{ marginTop: 14, fontSize: 26, lineHeight: 1.4, color: C.cardDim }}>{body}</div>
          </div>
        ))}
        <div style={{ gridColumn: "1 / 3", fontFamily: mono, fontSize: 22, color: C.faint, letterSpacing: "0.08em" }}>FIREBASE AI LOGIC · ONE SDK · FOUR INFERENCE MODES</div>
      </div>
    </Slide>
  );
};

/** 3. Cortex: the real tool-call transcript. */
export const G3: React.FC = () => {
  const c = L.flow.cortex ?? {};
  return (
    <Slide n="03" kicker="Cloud cortex · PREFER_IN_CLOUD">
      <div style={{ position: "absolute", left: 150, top: 250, width: 2700 }}>
        <Head>Gemini calls the app's own <Acc>tools.</Acc></Head>
        <Sub>A model can lock a release. It can never unlock one.</Sub>
      </div>
      <div style={{ position: "absolute", left: 150, top: 640, width: 820 }}>
        <Fact k="This run" v={<span style={{ fontFamily: mono, fontSize: 30, lineHeight: 1.5 }}>{c.toolCallCount} tool calls · 0 refused<br />{c.measured?.replace("IN_CLOUD · ", "")}</span>} />
        <Fact k="The guard, in code" v={<span style={{ fontFamily: mono, fontSize: 25, lineHeight: 1.5, color: C.dim }}>"Unlock refused: the deterministic airworthiness rules still block release. A model cannot unlock the interlock."</span>} />
        <div style={{ fontFamily: mono, fontSize: 20, color: C.faint }}>lib/inspection-core.ts · executeTorqraTool</div>
      </div>
      <Window url="torqra-zmsxc.web.app/workbench" style={{ position: "absolute", left: 1060, top: 640, width: 1790 }}>
        <Crop src={S("cortex.jpg")} x={560} y={0} w={2640} h={1400} width={1790} />
      </Window>
    </Slide>
  );
};

/** 4. Release and record: the live board, the two-inspector rule, the chain check. */
export const G4: React.FC = () => {
  const rec = L.records;
  return (
    <Slide n="04" kicker="Release and record">
      <div style={{ position: "absolute", left: 150, top: 250, width: 2700 }}>
        <Head>Two inspectors. A <Acc>hash-chained</Acc> record.</Head>
        <Sub>Release needs two different signed-in people, and each record carries the SHA-256 of the one before.</Sub>
      </div>
      <Window url="torqra-zmsxc.web.app/board" style={{ position: "absolute", left: 150, top: 700, width: 1500 }}>
        <Crop src={S("board.jpg")} x={540} y={0} w={2660} h={1500} width={1500} />
      </Window>
      <div style={{ position: "absolute", left: 1740, top: 700, width: 1110 }}>
        <Window url="torqra-zmsxc.web.app/workbench · sign release">
          <Crop src={S("sign_dialog.png")} x={1020} y={505} w={1160} h={640} width={1110} />
        </Window>
        <div style={{ marginTop: 34 }}>
          <Window url="torqra-zmsxc.web.app/records">
            <Crop src={S("records_top.jpg")} x={570} y={360} w={1700} h={230} width={1110} />
          </Window>
        </div>
        <div style={{ marginTop: 30, fontFamily: mono, fontSize: 24, lineHeight: 1.6, color: C.dim }}>
          Latest {rec.count} records re-checked: {rec.chainsVerified} / {rec.chainsTotal} hash chains intact.
        </div>
        <div style={{ marginTop: 10, fontFamily: mono, fontSize: 22, color: C.faint }}>Signing needs Google sign-in; shown here unsigned.</div>
      </div>
    </Slide>
  );
};

/** 5. Everywhere: the extension on device, the native apps on an emulator and a simulator, the web app. */
export const G5: React.FC = () => (
  <Slide n="05" kicker="One SDK family">
    <div style={{ position: "absolute", left: 150, top: 250, width: 2700 }}>
      <Head>One SDK, <Acc>four surfaces.</Acc></Head>
      <Sub>Firebase AI Logic in the web app, the Chrome extension, Android and iOS.</Sub>
    </div>
    <div style={{ position: "absolute", left: 150, top: 690 }}>
      <Window url="www.federalregister.gov/documents/2024/02/12/2024-02930/airworthiness-directives-the-boeing-company-airplanes" style={{ width: 1220 }}>
        <Crop src={S("extension.jpg")} x={950} y={430} w={2250} h={1370} width={1220} />
      </Window>
      <div style={{ marginTop: 24, fontSize: 30 }}>Chrome extension</div>
      <div style={{ marginTop: 6, fontFamily: mono, fontSize: 22, color: C.dim }}>{L.extension.route.replace(/ · redacted \d+/, "")} · real AD 2024-03-04</div>
    </div>
    <div style={{ position: "absolute", left: 1450, top: 690 }}>
      <Device radius={40}><Crop src={S("android-result.png", 2560, 1600)} x={0} y={0} w={2560} h={1600} width={900} /></Device>
      <div style={{ marginTop: 22, fontSize: 30 }}>Android emulator</div>
      <div style={{ marginTop: 6, fontFamily: mono, fontSize: 22, color: C.dim }}>ran IN_CLOUD · {mobile.android.model} · {fmt(mobile.android.latencyMs)} ms</div>
    </div>
    <div style={{ position: "absolute", left: 1450, top: 1420 }}>
      <Device radius={36}><Crop src={S("ios-result.png", 2420, 1668)} x={0} y={0} w={2420} h={278} width={900} /></Device>
      <div style={{ marginTop: 18, fontSize: 30 }}>iPad simulator <span style={{ fontFamily: mono, fontSize: 22, color: C.dim, marginLeft: 12 }}>ran IN_CLOUD · {mobile.ios.model} · {fmt(mobile.ios.latencyMs)} ms</span></div>
    </div>
    <div style={{ position: "absolute", left: 2470, top: 690 }}>
      <Device radius={56}><Crop src={S("phone_today.jpg", 780, 1688)} x={0} y={0} w={780} h={1500} width={340} /></Device>
      <div style={{ marginTop: 22, fontSize: 30 }}>Web app</div>
      <div style={{ marginTop: 6, fontFamily: mono, fontSize: 22, color: C.dim }}>live · phone layout</div>
    </div>
    <div style={{ position: "absolute", right: 150, bottom: 104, fontFamily: sans, fontSize: 24, color: C.faint, textAlign: "right", width: 1500 }}>
      Native apps scan the app's simulated sample frame with a real model. On-device models on Android and iPad hardware are not yet tested.
    </div>
  </Slide>
);
