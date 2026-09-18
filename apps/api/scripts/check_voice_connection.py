"""Check provider authentication/configuration without microphone or customer data."""
import asyncio
import json
import os
import base64
from pathlib import Path

from dotenv import load_dotenv
from websockets.asyncio.client import connect


async def main():
    load_dotenv(Path(__file__).resolve().parents[1] / ".env")
    key = os.environ.get("ASSEMBLYAI_API_KEY", "")
    if not key:
        print("NOT_CONFIGURED")
        return
    try:
        async with connect(
            "wss://agents.assemblyai.com/v1/ws",
            additional_headers={"Authorization": f"Bearer {key}"},
            open_timeout=15,
        ) as socket:
            await socket.send(json.dumps({
                "type": "session.update",
                "session": {"system_prompt": "Connection health check. Wait for user input.",
                            "greeting": "Operra voice connection is ready.",
                            "input": {"format": {"encoding": "audio/pcm"}},
                            "output": {"format": {"encoding": "audio/pcm"}}},
            }))
            ready = False
            audio_bytes = 0
            async with asyncio.timeout(30):
                async for raw in socket:
                    event = json.loads(raw)
                    if event.get("type") == "session.ready":
                        ready = True
                        print("VOICE_SESSION_READY")
                    if event.get("type") == "reply.audio":
                        pcm = base64.b64decode(event["data"], validate=True)
                        if len(pcm) % 2:
                            raise ValueError("Invalid PCM16")
                        audio_bytes += len(pcm)
                    if event.get("type") == "reply.done" and ready and audio_bytes:
                        print(f"VOICE_AUDIO_RECEIVED: {audio_bytes} PCM16 bytes")
                        await socket.send(json.dumps({"type": "session.end"}))
                    if event.get("type") == "session.ended":
                        print("VOICE_SESSION_ENDED")
                        return
                    if event.get("type") == "session.error":
                        print("PROVIDER_REJECTED_SESSION")
                        await socket.send(json.dumps({"type": "session.end"}))
                        return
    except Exception as error:
        # Never print exception text: upstream diagnostics may contain sensitive data.
        print(f"CONNECTION_FAILED: {type(error).__name__}")


if __name__ == "__main__":
    asyncio.run(main())
