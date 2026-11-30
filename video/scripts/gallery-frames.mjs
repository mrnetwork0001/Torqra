// Picks full-resolution source frames for the Devpost gallery: the raw screencast JPEGs (3200x1800,
// as captured) nearest to a capture mark plus an offset, copied to public/stills/gallery/.
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
const ROOT = new URL("..", import.meta.url).pathname;
const marks = JSON.parse(readFileSync(join(ROOT, ".cache/marks.json"), "utf8"));
const OUT = join(ROOT, "public/stills/gallery");
mkdirSync(OUT, { recursive: true });
const pick = (name, clip, at) => {
  const frames = JSON.parse(readFileSync(join(ROOT, ".cache/frames", clip, "frames.json"), "utf8"));
  let best = frames[0];
  for (const fr of frames) if (fr.t <= at) best = fr; // the frame on screen at that moment
  copyFileSync(best.file, join(OUT, `${name}.jpg`));
  console.log(name, clip, (at - frames[0].t).toFixed(2) + "s", best.file.split("/").pop());
};
const m = (k) => marks[k];
pick("hero", "catch", m("catch.decision") + 3.0);
pick("readout", "catch", m("catch.readout") + 2.5);
pick("cortex", "cortex", m("cortex.tools") + 3.0);
pick("report_chain", "report", m("report.chain") + 3.0);
pick("report_evidence", "report", m("report.evidence") + 3.0);
const b0 = JSON.parse(readFileSync(join(ROOT, ".cache/frames/board_live/frames.json"), "utf8"))[0].t;
const sync = JSON.parse(readFileSync(join(ROOT, "data/sync.json"), "utf8"));
pick("board", "board_live", b0 + sync.boardUpdateFrame / 30 + 1.5);
pick("extension", "extension", m("extension.result") + 2.0);
pick("records_top", "records", m("records:start") + 2.5);
pick("phone_today", "phone", m("phone:start") + 2.5);
