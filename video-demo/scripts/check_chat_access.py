"""Bounded synthetic tool-capability check; never outputs credentials."""
from pathlib import Path
import sys
import httpx
from dotenv import load_dotenv

root = Path(__file__).resolve().parents[2]
load_dotenv(root / "apps/api/.env")
sys.path.insert(0, str(root / "apps/api"))
from app.config import Settings
from app.features.care.chat import TOOLS

for model in sys.argv[1:]:
    response = httpx.post("https://llm-gateway.assemblyai.com/v1/chat/completions", headers={"Authorization": Settings.from_env().assemblyai_api_key}, json={"model": model, "messages": [{"role": "user", "content": "Use get_order to check the synthetic demo order."}], "tools": TOOLS, "max_tokens": 100}, timeout=35)
    body = response.json()
    if response.is_success:
        calls = body.get("choices", [{}])[0].get("message", {}).get("tool_calls", [])
        print(model, response.status_code, "tool calls:", [c.get("function", {}).get("name") for c in calls])
    else:
        errors = str(body.get("metadata", {}).get("errors", []))
        reason = "access denied" if "access" in errors else "tools unsupported" if "support tools" in errors else "request rejected"
        print(model, response.status_code, reason)
