from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Settings:
    database_path: Path
    web_origin: str
    auth_secret: str
    assemblyai_api_key: str = ""
    assemblyai_chat_model: str = "claude-sonnet-4-6"
    assemblyai_discovery_model: str = "qwen3.5-4b-32k-fast"

    @classmethod
    def from_env(cls) -> "Settings":
        return cls(
            assemblyai_discovery_model=os.getenv("ASSEMBLYAI_DISCOVERY_MODEL", "qwen3.5-4b-32k-fast"),
            assemblyai_chat_model=os.getenv("ASSEMBLYAI_CHAT_MODEL", "claude-sonnet-4-6"),
            assemblyai_api_key=os.getenv("ASSEMBLYAI_API_KEY", "").strip(),
            database_path=Path(os.getenv("OPERRA_DATABASE_PATH", "operra.db")),
            web_origin=os.getenv("OPERRA_WEB_ORIGIN", "http://localhost:3000"),
            auth_secret=os.getenv(
                "OPERRA_AUTH_SECRET",
                "operra-local-demo-secret-change-before-deploy",
            ),
        )
