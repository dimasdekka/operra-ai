import assert from "node:assert/strict";
import fs from "node:fs";
import crypto from "node:crypto";
const script = JSON.parse(fs.readFileSync("script.json", "utf8"));
const timeline = JSON.parse(fs.readFileSync("src/timeline.json", "utf8"));
assert.equal(timeline.length, 32);
assert.equal(timeline.at(-1).from + timeline.at(-1).duration, 14400);
let words = 0;
for (let i = 0; i < 32; i++) {
  const s = script[i],
    t = timeline[i],
    m = JSON.parse(fs.readFileSync(`public/voice/${s.id}.json`, "utf8"));
  assert.equal(
    m.sha256,
    crypto.createHash("sha256").update(s.text).digest("hex"),
  );
  assert.equal(m.provider, "AssemblyAI Voice Agent API");
  assert.ok(fs.statSync(`public/voice/${s.id}.wav`).size > 1000);
  assert.ok(
    11 + Math.ceil((m.seconds / t.rate) * 30) <= t.duration,
    `Audio cropped: ${s.id}`,
  );
  assert.equal(t.from, i ? timeline[i - 1].from + timeline[i - 1].duration : 0);
  assert.ok(
    t.captions.every(
      (c) => c.endMs > c.startMs && c.endMs <= (t.duration / 30) * 1000,
    ),
  );
  const normalize = (x) => x.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (m.providerTranscript)
    assert.equal(
      normalize(m.providerTranscript),
      normalize(s.text),
      `Provider transcript mismatch: ${s.id}`,
    );
  words += s.text.split(/\s+/).length;
}
const e = JSON.parse(fs.readFileSync("public/workflow-evidence.json", "utf8"));
assert.equal(e.customerOutcome.requests[0].status, "accepted");
assert.equal(
  e.invoiceBefore.invoice.amount_cents,
  e.invoiceAfter.invoice.amount_cents,
);
assert.equal(e.leadAfter.lead.status, "followup_requested");
console.log(
  `PASS: 32 AssemblyAI clips, ${words} spoken words, exact 480s, no audio truncation, workflow evidence verified.`,
);
