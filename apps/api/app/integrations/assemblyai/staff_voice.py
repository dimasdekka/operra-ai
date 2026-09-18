"""Shared employee-owned voice transport; business policies stay in each feature."""
import asyncio
import base64
import json
import secrets
import time

from fastapi import WebSocket, WebSocketDisconnect
from app.api.dependencies import AUTH_COOKIE
from app.config import Settings
from app.features.care.voice import ToolTurnBuffer

async def run_staff_voice(websocket: WebSocket, session_id: str, *, session_lookup, configuration, connector):
    settings = Settings.from_env()
    if websocket.headers.get("origin") != settings.web_origin:
        await websocket.close(code=1008)
        return
    await websocket.accept()
    session = None
    acquired = False
    active = websocket.app.state.voice_sessions
    try:
        user = websocket.app.state.container.auth.verify_token(websocket.cookies.get(AUTH_COOKIE, ""))
        session = session_lookup(websocket.app, session_id, user)
        hello = await asyncio.wait_for(websocket.receive_json(), 10)
        if not secrets.compare_digest(str(hello.get("token", "")), session.token):
            raise PermissionError("Invalid session token")
        if session.used or session.active or len(active) >= 3:
            raise ValueError("Session is already used or voice capacity is full")
        session.active = session.used = True
        active.add(session_id)
        acquired = True
        async with asyncio.timeout(min(600, session.expires - time.monotonic())), connector(
            "wss://agents.assemblyai.com/v1/ws", additional_headers={"Authorization": f"Bearer {settings.assemblyai_api_key}"},
            open_timeout=15, max_size=2**20,
        ) as upstream:
            await upstream.send(json.dumps(configuration(user.company_name)))
            ready = False
            turns = ToolTurnBuffer()

            async def browser_events():
                while True:
                    raw = await websocket.receive_text()
                    if len(raw) > 65536:
                        raise ValueError("Frame too large")
                    event = json.loads(raw)
                    if event.get("type") == "session.end":
                        await upstream.send(json.dumps({"type": "session.end"}))
                        await asyncio.sleep(3)
                        return
                    if not ready or event.get("type") != "input.audio":
                        raise ValueError("Only audio is accepted after readiness")
                    pcm = base64.b64decode(event.get("audio", ""), validate=True)
                    if not pcm or len(pcm) % 2:
                        raise ValueError("Invalid PCM")
                    await upstream.send(json.dumps({"type": "input.audio", "audio": event["audio"]}))

            async def provider_events():
                nonlocal ready
                async for raw in upstream:
                    event = json.loads(raw)
                    kind = event.get("type")
                    turns.observe(event)
                    if kind == "input.speech.started" or (kind == "reply.done" and event.get("status") == "interrupted"):
                        # A new caller turn may retract the previous agreement.
                        # Require a fresh proposal before staff can approve it.
                        session.bridge.pending = None
                    if kind == "session.ready":
                        ready = True
                        await websocket.send_json({"type": kind})
                    elif kind == "tool.call":
                        try:
                            args = event.get("arguments", {})
                            if isinstance(args, str):
                                args = json.loads(args)
                            if not isinstance(args, dict):
                                raise ValueError("Invalid arguments")
                            result = session.bridge.execute(event["call_id"], event["name"], args)
                        except (ValueError, LookupError, RuntimeError):
                            result = {"status": "failed", "error": "The request could not be completed. Check the details or ask Finance to review."}
                        turns.pending.append({"type": "tool.result", "call_id": event["call_id"], "result": json.dumps(result), "is_error": result.get("status") == "failed"})
                    elif kind in {"session.error", "error"}:
                        raise RuntimeError("Provider error")
                    elif kind in {"session.ended", "reply.audio", "reply.started", "reply.done", "input.speech.started", "transcript.user", "transcript.agent", "transcript.user.delta"}:
                        await websocket.send_json(event)
                    for result in turns.drain():
                        await upstream.send(json.dumps(result))
                    if kind == "session.ended":
                        return
                raise RuntimeError("Provider disconnected without ending the session")

            tasks = [asyncio.create_task(browser_events()), asyncio.create_task(provider_events())]
            try:
                done, _ = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
                for task in done:
                    task.result()
            finally:
                for task in tasks:
                    task.cancel()
                await asyncio.gather(*tasks, return_exceptions=True)
                try:
                    await upstream.send(json.dumps({"type": "session.end"}))
                except Exception:
                    pass
    except WebSocketDisconnect:
        if acquired:
            session.bridge.pending = None
    except Exception:
        if acquired:
            session.bridge.pending = None
        try:
            await websocket.send_json({"type": "session.error", "message": "Voice could not continue. End this call and start a new session."})
        except RuntimeError:
            pass
    finally:
        if acquired:
            session.active = False
            active.discard(session_id)
        try:
            await websocket.close()
        except RuntimeError:
            pass

