import { loadFont as loadSans } from "@remotion/google-fonts/IBMPlexSans";
import { loadFont as loadMono } from "@remotion/google-fonts/IBMPlexMono";
import { loadFont as loadSerif } from "@remotion/google-fonts/IBMPlexSerif";
import { loadFont as loadStencil } from "@remotion/google-fonts/BigShouldersStencil";

/** The app's families (app/layout.tsx): IBM Plex Sans and Mono, Big Shoulders Stencil for the one accent word. */
export const sans = loadSans("normal", { weights: ["300", "400", "500", "600"], subsets: ["latin"] }).fontFamily;
export const mono = loadMono("normal", { weights: ["400", "500", "600"], subsets: ["latin"] }).fontFamily;
export const serif = loadSerif("italic", { weights: ["400", "500"], subsets: ["latin"] }).fontFamily;
export const stencil = loadStencil("normal", { weights: ["700", "800"], subsets: ["latin"] }).fontFamily;

/** Torqra's tokens, from app/globals.css ("the task card"). */
export const C = {
  page: "rgb(13,16,19)",
  panel: "rgb(19,23,27)",
  raised: "rgb(25,30,35)",
  rule: "rgb(42,49,56)",
  ruleSoft: "rgb(29,35,40)",
  fg: "rgb(230,233,235)",
  dim: "rgb(164,173,181)",
  faint: "rgb(115,125,134)",
  chromate: "rgb(200,210,91)",
  chromate2: "rgb(215,223,114)",
  onChromate: "rgb(20,23,10)",
  card: "rgb(237,236,228)",
  card2: "rgb(227,225,214)",
  cardRule: "rgb(199,195,179)",
  cardInk: "rgb(21,24,27)",
  cardDim: "rgb(87,92,97)",
  ok: "rgb(111,181,133)",
  warn: "rgb(224,169,59)",
  bad: "rgb(226,85,75)",
  void: "rgb(140,149,157)",
  okCard: "rgb(34,102,58)",
  warnCard: "rgb(138,90,0)",
  badCard: "rgb(163,35,27)",
  stamp: "rgb(44,70,168)",
  stampDark: "rgb(127,151,232)",
};
export const chromateA = (a: number) => `rgba(200,210,91,${a})`;

export type Tone = "dark" | "light" | "brand";
export const TONE: Record<Tone, { bg: string; ink: string; muted: string; line: string; pill: string; accent: string }> = {
  dark: { bg: C.page, ink: C.fg, muted: C.dim, line: "rgba(230,233,235,0.14)", pill: "rgba(13,16,19,0.72)", accent: C.chromate },
  light: { bg: C.card, ink: C.cardInk, muted: C.cardDim, line: "rgba(21,24,27,0.14)", pill: "rgba(237,236,228,0.9)", accent: C.stamp },
  brand: { bg: C.chromate, ink: C.onChromate, muted: "rgba(20,23,10,0.66)", line: "rgba(20,23,10,0.2)", pill: "rgba(20,23,10,0.82)", accent: C.onChromate },
};

export const SCENE_TONE: Record<string, Tone> = {
  open: "dark", bolts: "light", gap: "dark", firebase: "light", turn: "brand", catch: "dark", hybrid: "dark",
  cortex: "dark", policy: "dark", release: "light", board: "dark", everywhere: "dark", unique: "brand", close: "dark",
};
