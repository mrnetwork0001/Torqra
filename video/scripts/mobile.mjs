// Registers the mobile recordings (Android emulator and iPad simulator, made by the mobile build's agent)
// as muted clips in src/footage.json. Inputs: .cache/mobile/<name>.mp4 -> public/footage/mobile/<name>.mp4.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
const ROOT = new URL("..", import.meta.url).pathname;
const f = JSON.parse(readFileSync(ROOT + "src/footage.json", "utf8"));
for (const n of ["android", "ios"]) {
  const file = `footage/mobile/${n}.mp4`;
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", `${ROOT}.cache/mobile/${n}.mp4`, "-an", "-vf", "fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p", "-c:v", "libx264", "-crf", "15", "-preset", "medium", "-movflags", "+faststart", ROOT + "public/" + file]);
  const [w, h] = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", ROOT + "public/" + file]).toString().trim().split(",").map(Number);
  const d = parseFloat(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", ROOT + "public/" + file]).toString());
  f[`mobile_${n}`] = { file, width: w, height: h, durationFrames: Math.floor(d * 30), marks: {}, source: `.cache/mobile/${n}.mp4, muted` };
  console.log(n, w, h, d);
}
writeFileSync(ROOT + "src/footage.json", JSON.stringify(f, null, 1));
