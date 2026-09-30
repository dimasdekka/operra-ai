"""Signal-level QA only; this does not claim subjective listening review."""
import array
import json
import math
from pathlib import Path
import wave

root = Path(__file__).resolve().parents[1]
rows = []
for filename in sorted((root / "public" / "voice").glob("*.wav")):
    with wave.open(str(filename), "rb") as audio:
        assert audio.getsampwidth() == 2
        samples = array.array("h", audio.readframes(audio.getnframes()))
    peak = max(abs(v) for v in samples)
    rms = math.sqrt(sum(v * v for v in samples) / len(samples))
    clipped = sum(abs(v) >= 32767 for v in samples)
    assert rms > 0, f"Silent narration: {filename.name}"
    rows.append({"clip": filename.name, "peakDbfs": round(20 * math.log10(peak / 32768), 2), "rmsDbfs": round(20 * math.log10(rms / 32768), 2), "clippedSamples": clipped})
report = {"scope": "PCM signal checks, not perceptual listening or ASR alignment", "clips": rows}
(root / "out" / "audio-qa.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
print(f"{len(rows)} non-silent clips; clipped samples: {sum(r['clippedSamples'] for r in rows)}; peak range: {min(r['peakDbfs'] for r in rows)} to {max(r['peakDbfs'] for r in rows)} dBFS")
