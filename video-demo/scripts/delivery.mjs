import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const timeline = JSON.parse(fs.readFileSync(path.join(root, "src/timeline.json"), "utf8"));
const out = path.join(root, "out");
fs.mkdirSync(out, {recursive: true});
const stamp = (ms) => {
  const t = Math.round(ms);
  return `${String(Math.floor(t / 3600000)).padStart(2,"0")}:${String(Math.floor(t / 60000) % 60).padStart(2,"0")}:${String(Math.floor(t / 1000) % 60).padStart(2,"0")},${String(t % 1000).padStart(3,"0")}`;
};
const captions = timeline.flatMap(s => s.captions.map(c => ({...c, startMs: c.startMs + s.from / 30 * 1000, endMs: c.endMs + s.from / 30 * 1000})));
fs.writeFileSync(path.join(out,"operra-ai-english.srt"), captions.map((c,i) => `${i+1}\n${stamp(c.startMs)} --> ${stamp(c.endMs)}\n${c.text}\n`).join("\n"));
let previous = "";
const chapters = timeline.filter(s => { const changed = s.chapter !== previous; previous = s.chapter; return changed; });
fs.writeFileSync(path.join(out,"CHAPTERS.md"), "# Operra AI — eight-minute demo\n\nEnglish narration: AssemblyAI. Actual project browser captures with synthetic data, edited in Remotion. Not continuous screen recording.\nSubtitle timing is estimated, not forced-aligned.\n\n" + chapters.map(s => {
  const secs = Math.floor(s.from / 30);
  return `- ${String(Math.floor(secs / 60)).padStart(2,"0")}:${String(secs % 60).padStart(2,"0")} — ${s.chapter}`;
}).join("\n") + "\n");
console.log(`Exported ${captions.length} subtitle cues and ${chapters.length} chapters.`);
