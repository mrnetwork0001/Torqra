// Renders a VO clip from its untouched take: .cache/raw/<id>.mp3 -> [atempo] -> loudnorm -16 LUFS
// (two-pass, TP -1.5) -> public/audio/vo/<id>.mp3. Shared by voiceover.mjs and timing.mjs.
import { spawnSync, execFileSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(fileURLToPath(import.meta.url), "../..");
export const VO_LUFS = -16;
// Torqra's own spoken readout (the workbench's hands-free voice) plays through a small device speaker.
const BROADCAST = new Set(["catch_1"]);

export function renderVo(id, tempo = 1) {
  const src = join(ROOT, ".cache/raw", `${id}.mp3`);
  const dst = join(ROOT, "public/audio/vo", `${id}.mp3`);
  // The device line: band-limited and pressed, like a tablet speaker in a hangar.
  const tv = BROADCAST.has(id) ? "highpass=f=320,lowpass=f=4800,acompressor=threshold=-22dB:ratio=4:attack=5:release=60,aecho=0.8:0.5:28:0.12," : "";
  const pre = (tempo !== 1 ? `atempo=${tempo},` : "") + tv;
  const ln = `loudnorm=I=${VO_LUFS}:TP=-1.5:LRA=11`;
  const r = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", src, "-af", `${pre}${ln}:print_format=json`, "-f", "null", "-"], { encoding: "utf8" });
  const m = JSON.parse(r.stderr.slice(r.stderr.lastIndexOf("{"), r.stderr.lastIndexOf("}") + 1));
  const af = `${pre}${ln}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", src, "-af", af, "-ar", "44100", "-b:a", "128k", dst]);
}
