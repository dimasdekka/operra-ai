"""Generate only the approved public demo script via AssemblyAI. Never log keys."""
import argparse
import asyncio
import base64
import hashlib
import json
import os
from pathlib import Path
import wave

from dotenv import load_dotenv
from websockets.asyncio.client import connect

ROOT = Path(__file__).resolve().parents[1]

async def narrate(item, key):
    target = ROOT / "public" / "voice" / f"{item['id']}.wav"
    manifest_path = target.with_suffix(".json")
    digest = hashlib.sha256(item["text"].encode()).hexdigest()
    if target.exists() and manifest_path.exists():
        manifest = json.loads(manifest_path.read_text())
        if manifest.get("sha256") == digest:
            print(f"Cached {item['id']}: {manifest['seconds']:.2f}s", flush=True)
            return
    pcm = bytearray()
    transcript = ""
    async with asyncio.timeout(70):
        async with connect("wss://agents.assemblyai.com/v1/ws",
            additional_headers={"Authorization": f"Bearer {key}"},
            open_timeout=15, max_size=2**22) as socket:
            await socket.send(json.dumps({"type":"session.update","session":{
                "system_prompt":"Narration recording. Read the supplied greeting. Wait silently afterwards.",
                "greeting":item["text"],
                "input":{"format":{"encoding":"audio/pcm"}},
                "output":{"format":{"encoding":"audio/pcm"}}
            }}))
            async for raw in socket:
                event = json.loads(raw)
                kind = event.get("type")
                if kind == "reply.audio":
                    pcm.extend(base64.b64decode(event["data"], validate=True))
                elif kind == "transcript.agent":
                    transcript = event.get("text", "")
                elif kind == "session.error":
                    raise RuntimeError("Provider rejected narration session")
                elif kind == "reply.done":
                    await socket.send(json.dumps({"type":"session.end"}))
                    if not pcm or event.get("status") == "interrupted":
                        raise RuntimeError("Narration audio missing or interrupted")
                    break
    if len(pcm) % 2:
        raise RuntimeError("Malformed PCM16")
    target.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(target), "wb") as output:
        output.setnchannels(1)
        output.setsampwidth(2)
        output.setframerate(24000)
        output.writeframes(pcm)
    manifest = {"provider":"AssemblyAI Voice Agent API", "sha256":digest,
        "seconds":len(pcm)/48000, "text":item["text"], "providerTranscript":transcript}
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"Generated {item['id']}: {manifest['seconds']:.2f}s", flush=True)

async def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--only")
    args = parser.parse_args()
    load_dotenv(ROOT.parent / "apps" / "api" / ".env")
    key = os.environ.get("ASSEMBLYAI_API_KEY", "").strip()
    if not key:
        raise RuntimeError("ASSEMBLYAI_API_KEY is not configured on the server")
    items = json.loads((ROOT / "script.json").read_text(encoding="utf-8"))
    for item in items:
        if not args.only or item["id"] in args.only.split(","):
            for attempt in range(3):
                try:
                    await narrate(item, key)
                    break
                except Exception:
                    if attempt == 2:
                        raise
                    print(f"Retrying segment {item['id']} after interrupted provider connection", flush=True)
                    await asyncio.sleep(2)

if __name__ == "__main__":
    try:
        asyncio.run(main())
    except Exception as error:
        # Provider exceptions may include credential-bearing diagnostic context.
        print(f"Narration failed: {type(error).__name__}. Check configuration/connectivity; secrets withheld.", flush=True)
        raise SystemExit(1) from None
