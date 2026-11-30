// Brings one of the owner's own screen recordings into the film: muted, trimmed, scaled to the
// footage size (3200 px wide, 16:9, cropped from the top) and registered in src/footage.json.
//   node scripts/owner.mjs <slot> <input.mov> [ranges]
// ranges: seconds to keep, joined with hard cuts, e.g. "2-9,31-40" (default: the whole recording).
// Slots: owner_ondevice (scene "hybrid"), owner_signoff (scene "release"), owner_extension, owner_android and
// owner_ios (scene "everywhere"; the last two are portrait phone footage, about 5 to 6 s each).
// A scene shows the owner's clip when its slot exists, and the headless recording otherwise.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const SLOTS = ["owner_ondevice", "owner_signoff", "owner_extension", "owner_android", "owner_ios"];
// Phone slots are portrait: fitted into 780x1688 (390x844 at 2x), like the phone-layout clip.
const PORTRAIT = new Set(["owner_android", "owner_ios"]);
const [slot, input, ranges] = process.argv.slice(2);
if (!SLOTS.includes(slot) || !input || !existsSync(input)) {
  console.error(`usage: node scripts/owner.mjs <${SLOTS.join("|")}> <input> [a-b,c-d]`);
  process.exit(1);
}
mkdirSync(join(ROOT, "public/footage/owner"), { recursive: true });
const file = `footage/owner/${slot}.mp4`;
const look = PORTRAIT.has(slot)
  ? "fps=30,scale=780:1688:force_original_aspect_ratio=decrease:flags=lanczos,pad=780:1688:(ow-iw)/2:(oh-ih)/2:color=0x0d1013,format=yuv420p"
  : "fps=30,scale=3200:-2:flags=lanczos,crop=3200:'min(ih,1800)':0:0,pad=3200:1800:0:0:color=0x0d1013,format=yuv420p";
const parts = (ranges || "").split(",").filter(Boolean).map((r) => r.split("-").map(Number));
const fc = parts.length
  ? parts.map(([a, b], i) => `[0:v]trim=${a}:${b},setpts=PTS-STARTPTS[p${i}]`).join(";") + ";" + parts.map((_, i) => `[p${i}]`).join("") + `concat=n=${parts.length}:v=1:a=0,${look}[v]`
  : `[0:v]${look}[v]`;
const args = ["-y", "-loglevel", "error", "-i", input, "-an", "-filter_complex", fc, "-map", "[v]",
  "-c:v", "libx264", "-crf", "16", "-preset", "medium", "-movflags", "+faststart", join(ROOT, "public", file)];
execFileSync("ffmpeg", args);
const dur = parseFloat(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", join(ROOT, "public", file)]).toString());
const fj = join(ROOT, "src/footage.json");
const lib = existsSync(fj) ? JSON.parse(readFileSync(fj, "utf8")) : {};
lib[slot] = { file, width: PORTRAIT.has(slot) ? 780 : 3200, height: PORTRAIT.has(slot) ? 1688 : 1800, durationFrames: Math.floor(dur * 30), marks: {}, owner: true, source: input.split("/").pop() };
writeFileSync(fj, JSON.stringify(lib, null, 1));
console.log(`${slot}: ${dur.toFixed(1)}s, muted, -> public/${file}`);
