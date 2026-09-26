from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import urlsplit

DEMO_AUTH_SECRET = "operra-local-demo-secret-change-before-deploy"


def require_demo_mode() -> None:
    if os.getenv("OPERRA_MODE", "demo") != "demo":
        raise RuntimeError("Demo data operations are disabled outside OPERRA_MODE=demo")


@dataclass(frozen=True)
class Settings:
    database_path: Path
    web_origin: str
    auth_secret: str
    assemblyai_api_key: str = ""
    assemblyai_chat_model: str = "claude-sonnet-4-6"
    assemblyai_discovery_model: str = "qwen3.5-4b-32k-fast"
    mode: str = "demo"

    @property
    def demo_mode(self) -> bool:
        return self.mode == "demo"

    @classmethod
    def from_env(cls) -> "Settings":
        mode = os.getenv("OPERRA_MODE", "demo")
        if mode not in {"demo", "production"}:
            raise ValueError("OPERRA_MODE must be demo or production")
        secret = os.getenv("OPERRA_AUTH_SECRET", DEMO_AUTH_SECRET).strip()
        origin = os.getenv("OPERRA_WEB_ORIGIN", "http://localhost:3000")
        if mode == "production":
            if len(secret) < 32 or secret in {DEMO_AUTH_SECRET, "replace-with-a-long-random-secret"}:
                raise ValueError("Production requires an explicit OPERRA_AUTH_SECRET of at least 32 characters")
            parsed = urlsplit(origin)
            if (parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password
                    or parsed.path not in {"", "/"} or parsed.query or parsed.fragment):
                raise ValueError("Production requires an HTTPS OPERRA_WEB_ORIGIN without credentials, path or query")
        return cls(
            mode=mode,
            assemblyai_discovery_model=os.getenv("ASSEMBLYAI_DISCOVERY_MODEL", "qwen3.5-4b-32k-fast"),
            assemblyai_chat_model=os.getenv("ASSEMBLYAI_CHAT_MODEL", "claude-sonnet-4-6"),
            assemblyai_api_key=os.getenv("ASSEMBLYAI_API_KEY", "").strip(),
            database_path=Path(os.getenv("OPERRA_DATABASE_PATH", "operra.db")),
            web_origin=origin.rstrip("/"),
            auth_secret=secret,
        )
