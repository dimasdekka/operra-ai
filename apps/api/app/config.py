from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Settings:
    database_path: Path
    web_origin: str
    auth_secret: str

    @classmethod
    def from_env(cls) -> "Settings":
        return cls(
            database_path=Path(os.getenv("OPERRA_DATABASE_PATH", "operra.db")),
            web_origin=os.getenv("OPERRA_WEB_ORIGIN", "http://localhost:3000"),
            auth_secret=os.getenv(
                "OPERRA_AUTH_SECRET",
                "operra-local-demo-secret-change-before-deploy",
            ),
        )
