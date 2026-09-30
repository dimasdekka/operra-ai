import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const script = JSON.parse(
  fs.readFileSync(path.join(root, "script.json"), "utf8"),
);
const manifests = script.map((s) =>
  JSON.parse(
    fs.readFileSync(path.join(root, "public", "voice", s.id + ".json"), "utf8"),
  ),
);
const seconds = manifests.reduce((n, m) => n + m.seconds, 0);
const rate = Math.max(1, seconds / (480 - script.length * 0.7));
if (rate > 1.12)
  throw Error("Narration too long: edit script rather than rush speech");
let offset = 0;
const gap = (480 - seconds / rate) / script.length;
const timeline = script.map((s, i) => {
  const duration =
    i === script.length - 1
      ? 14400 - offset
      : Math.round((manifests[i].seconds / rate + gap) * 30);
  const words = s.text.split(/\s+/),
    captions = [];
  for (let w = 0; w < words.length; w += 7)
    captions.push({
      text: words.slice(w, w + 7).join(" "),
      startMs:
        367 + (((w / words.length) * manifests[i].seconds) / rate) * 1000,
      endMs:
        367 +
        (((Math.min(w + 7, words.length) / words.length) *
          manifests[i].seconds) /
          rate) *
          1000,
      timestampMs: null,
      confidence: null,
    });
  const row = { ...s, from: offset, duration, rate, captions };
  offset += duration;
  return row;
});
if (offset !== 14400) throw Error("Invalid duration");
fs.writeFileSync(
  path.join(root, "src", "timeline.json"),
  JSON.stringify(timeline, null, 2),
);
fs.writeFileSync(
  path.join(root, "public", "timing-report.json"),
  JSON.stringify(
    {
      durationSeconds: 480,
      fps: 30,
      voiceSeconds: seconds,
      playbackRate: rate,
      captionAlignment:
        "Estimated phrase timing from exact script; not word-level forced alignment",
    },
    null,
    2,
  ),
);
console.log(
  `${timeline.length} segments, 480 seconds, narration ${seconds.toFixed(2)}s, rate ${rate.toFixed(3)}`,
);
