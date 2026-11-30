// Sound effects via ElevenLabs /v1/sound-generation. Skips files that already exist.
//   node scripts/sfx.mjs                 all missing
//   ONLY=stamp,impact node scripts/sfx.mjs   force regenerate some
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT, post, retry } from "./env.mjs";

const SFX = {
  tick: ["Single crisp mechanical tick, like a torque wrench click, close, dry, short", 0.5],
  wrench: ["Torque wrench reaching its set torque: one firm metallic click, close, dry", 0.6],
  whoosh: ["Soft fast airy whoosh, smooth cinematic transition, no music", 1.0],
  swoosh_up: ["Quick rising digital swoosh, bright and clean, UI transition, no music", 0.9],
  click: ["Soft modern UI click, single, clean, short", 0.5],
  pop: ["Soft clean UI pop, single, short, subtle", 0.5],
  wind: ["Sudden rush of air through an opening in an aircraft cabin, decompression whoosh, short, no voices", 2.5],
  riser: ["Tension riser, rising airy synth swell building to a peak, cinematic, no drums", 3],
  impact: ["Deep clean cinematic impact with a warm metallic sub tail, modern, single hit", 2],
  chime: ["Bright clean confirmation chime, two soft ascending notes, modern, short tail", 1.5],
  denied: ["Low firm digital lock buzz, a heavy interlock engaging, single, clean", 1.0],
  stamp: ["Firm rubber ink stamp hit on card stock paper, single, close, dry", 0.6],
  scan: ["Soft electronic scanner sweep, a gentle rising hum, clean, short, sci-fi but subtle", 1.5],
  paper: ["A single sheet of stiff paper slid onto a metal desk, crisp, close", 0.7],
  alarm: ["Short soft two-tone alert beep from a monitoring screen, clean, not harsh", 0.8],
  lock: ["Heavy metal latch locking shut with a solid clunk, close, dry", 0.7],
};

const dir = join(ROOT, "public/audio/sfx");
mkdirSync(dir, { recursive: true });
const only = process.env.ONLY ? process.env.ONLY.split(",") : null;

for (const [name, [text, dur]] of Object.entries(SFX)) {
  const f = join(dir, `${name}.mp3`);
  if (only ? !only.includes(name) : existsSync(f)) { console.log(`${name}: skip`); continue; }
  try {
    const buf = await retry(async () => {
      const res = await post("/sound-generation?output_format=mp3_44100_128", { text, duration_seconds: dur, prompt_influence: 0.5 });
      return Buffer.from(await res.arrayBuffer());
    });
    writeFileSync(f, buf);
    console.log(`${name}: ${(buf.length / 1024).toFixed(0)}kb`);
  } catch (e) { console.error(`${name}: FAILED ${e.message}`); }
}
