import React from "react";
import { AbsoluteFill, Audio, Freeze, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { T, scene, wordAt } from "./timing";
import { C } from "./theme";
import { Captions } from "./ui/Captions";
import { Grain } from "./ui/Grain";
import { clamp } from "./ui/motion";
import { Open } from "./scenes/Open";
import { Bolts } from "./scenes/Bolts";
import { Gap } from "./scenes/Gap";
import { Firebase } from "./scenes/Firebase";
import { Turn } from "./scenes/Turn";
import { Catch } from "./scenes/Catch";
import { Hybrid } from "./scenes/Hybrid";
import { Cortex } from "./scenes/Cortex";
import { Policy } from "./scenes/Policy";
import { Release } from "./scenes/Release";
import { Board } from "./scenes/Board";
import { Everywhere } from "./scenes/Everywhere";
import { Unique } from "./scenes/Unique";
import { Close } from "./scenes/Close";

const SCENES: Record<string, React.FC> = {
  open: Open, bolts: Bolts, gap: Gap, firebase: Firebase, turn: Turn, catch: Catch, hybrid: Hybrid,
  cortex: Cortex, policy: Policy, release: Release, board: Board, everywhere: Everywhere, unique: Unique, close: Close,
};
const OVERLAP = 12; // frames each scene starts early, to dissolve over the last

/** Each scene eases in (a short rise, un-blur and settle) over the tail of the previous one, holding its first frame. */
const SceneIn: React.FC<{ S: React.FC; first: boolean }> = ({ S, first }) => {
  const f = useCurrentFrame();
  if (first) return <S />;
  const p = interpolate(f, [0, OVERLAP], [0, 1], { ...clamp, easing: (t) => 1 - Math.pow(1 - t, 3) });
  const body = f < OVERLAP ? <Freeze frame={0}><S /></Freeze> : <Sequence from={OVERLAP} layout="none"><S /></Sequence>;
  return <AbsoluteFill style={{ opacity: p, transform: `scale(${1.04 - 0.04 * p})`, filter: p < 1 ? `blur(${(1 - p) * 12}px)` : undefined }}>{body}</AbsoluteFill>;
};

// --- Music, ducked under every spoken line.
const LINES = T.scenes.flatMap((s) => s.lines.map((l) => [l.startFrame, l.words[l.words.length - 1].end] as const));
const DUCK: number[] = (() => {
  const v = new Array<number>(T.totalFrames + 1).fill(0);
  for (let f = 0; f <= T.totalFrames; f++) {
    let d = 0;
    for (const [a, b] of LINES) d = Math.max(d, interpolate(f, [a - 10, a, b, b + 14], [0, 1, 1, 0], clamp));
    v[f] = d;
  }
  return v;
})();
const musicVolume = (f: number) => {
  const end = T.totalFrames;
  const fadeIn = interpolate(f, [0, 20], [0, 1], clamp);
  const fadeOut = interpolate(f, [end - 50, end], [1, 0], clamp);
  return (0.6 - 0.42 * DUCK[Math.min(end, Math.max(0, f))]) * fadeIn * fadeOut;
};

interface Fx { file: string; at: number; vol: number; dur?: number }
function effects(): Fx[] {
  const sc = (id: string) => scene(id).from;
  const w = (id: string, word: string, n = 0) => wordAt(id, word, n);
  const fx: Fx[] = [
    ...[0, 1, 2, 3, 4, 5].map((i) => ({ file: "tick", at: w("open", "14,830") + i * 9, vol: 0.18 })),
    { file: "wind", at: w("open", "leaves") - 6, vol: 0.5, dur: 90 },
    { file: "impact", at: w("open", "leaves") - 2, vol: 0.35 },
    { file: "paper", at: sc("bolts") - 6, vol: 0.4 },
    ...[0, 1, 2, 3].map((i) => ({ file: "pop", at: w("bolts", "four") - 6 + i * 4, vol: 0.25 })),
    { file: "denied", at: w("bolts", "missing.") - 2, vol: 0.35 },
    ...["rework", "record", "inspected", "Insulation"].map((x) => ({ file: "stamp", at: w("bolts", x) + 2, vol: 0.4 })),
    { file: "whoosh", at: sc("gap") - 8, vol: 0.3 },
    { file: "denied", at: w("gap", "no") - 2, vol: 0.22 },
    ...[0, 1, 2, 3].map((i) => ({ file: "tick", at: w("gap", "badge") + 12 + i * 6, vol: 0.25 })),
    { file: "swoosh_up", at: sc("firebase") - 8, vol: 0.3 },
    ...[0, 1, 2, 3].map((i) => ({ file: "pop", at: w("firebase", "four") - 6 + i * 7, vol: 0.32 })),
    { file: "riser", at: sc("turn") - 84, vol: 0.4 },
    { file: "impact", at: w("turn", "Torqra.") - 2, vol: 0.5 },
    { file: "wrench", at: w("turn", "Torqra.") + 1, vol: 0.6 },
    { file: "whoosh", at: sc("catch") - 8, vol: 0.3 },
    { file: "scan", at: sc("catch") + 6, vol: 0.3 },
    ...["Every", "empty"].map((x) => ({ file: "pop", at: w("catch", x) - 6, vol: 0.3 })),
    { file: "lock", at: w("catch", "Interlock") - 3, vol: 0.5 },
    { file: "stamp", at: w("catch", "Interlock") - 1, vol: 0.45 },
    { file: "whoosh", at: sc("hybrid") - 8, vol: 0.3 },
    ...["device", "cloud", "referee."].map((x) => ({ file: "click", at: w("hybrid", x) - 4, vol: 0.35 })),
    { file: "whoosh", at: sc("cortex") - 8, vol: 0.3 },
    ...["look", "lock", "highlight", "draw"].map((x) => ({ file: "tick", at: w("cortex", x) - 4, vol: 0.4 })),
    { file: "denied", at: w("cortex", "never") + 4, vol: 0.45 },
    { file: "stamp", at: w("cortex", "never") + 6, vol: 0.4 },
    { file: "whoosh", at: sc("policy") - 8, vol: 0.3 },
    { file: "click", at: w("policy", "Raise") + 4, vol: 0.4 },
    { file: "click", at: w("policy", "Turn"), vol: 0.4 },
    { file: "lock", at: w("policy", "nothing"), vol: 0.3 },
    { file: "paper", at: sc("release") - 6, vol: 0.4 },
    { file: "click", at: w("release", "Install") + 6, vol: 0.4 },
    { file: "chime", at: w("release", "Every") - 2, vol: 0.35 },
    { file: "stamp", at: w("release", "Now") + 6, vol: 0.45 },
    { file: "stamp", at: w("release", "Now") + 18, vol: 0.45 },
    { file: "whoosh", at: sc("board") - 8, vol: 0.3 },
    { file: "alarm", at: w("board", "updates,") - 6, vol: 0.4 },
    { file: "whoosh", at: sc("everywhere") - 8, vol: 0.3 },
    ...["Chrome", "here", "Android", "iPad"].map((x) => ({ file: "pop", at: w("everywhere", x) - 4, vol: 0.3 })),
    { file: "swoosh_up", at: sc("unique") - 8, vol: 0.35 },
    ...["checks", "calls", "models"].map((x) => ({ file: "wrench", at: w("unique", x) + 14, vol: 0.45 })),
    { file: "whoosh", at: sc("close") - 8, vol: 0.3 },
    ...[0, 1, 2, 3].map((i) => ({ file: "wrench", at: sc("close") + 18 + i * 7, vol: 0.4 })),
    { file: "chime", at: w("close", "Torqra.") - 2, vol: 0.4 },
  ];
  return fx.filter((x) => x.at >= 0 && x.at < T.totalFrames);
}

export const Film: React.FC = () => {
  // Captions sit out where big type already carries the words.
  const hideCaptions = (f: number) => {
    const s = T.scenes.find((x) => f >= x.from && f < x.from + x.durationInFrames);
    return !s || ["open", "turn", "unique", "close"].includes(s.id);
  };
  return (
    <AbsoluteFill style={{ background: C.page }}>
      {T.scenes.map((s, i) => {
        const S = SCENES[s.id];
        const from = i === 0 ? s.from : s.from - OVERLAP;
        const dur = s.durationInFrames + (i === 0 ? 0 : OVERLAP);
        return S ? (
          <Sequence key={s.id} from={from} durationInFrames={dur} name={s.id}>
            <SceneIn S={S} first={i === 0} />
          </Sequence>
        ) : null;
      })}
      <Grain opacity={0.05} />
      <Captions hidden={hideCaptions} />
      <Audio src={staticFile("audio/music.mp3")} volume={musicVolume} />
      {T.scenes.flatMap((s) => s.lines).map((l, i) => (
        <Sequence key={`vo${i}`} from={l.startFrame} durationInFrames={l.durationFrames} name={`vo ${l.text.slice(0, 18)}`}>
          <Audio src={staticFile(l.file)} volume={1} />
        </Sequence>
      ))}
      {effects().map((x, i) => (
        <Sequence key={`fx${i}`} from={x.at} durationInFrames={x.dur ?? 150} name={`fx ${x.file}`}>
          <Audio src={staticFile(`audio/sfx/${x.file}.mp3`)} volume={(f) => x.vol * (x.dur ? interpolate(f, [0, 8, x.dur - 20, x.dur], [0, 1, 1, 0], clamp) : 1)} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
